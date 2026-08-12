import { TRPCError } from "@trpc/server";
import { createHash } from "crypto";
import { z } from "zod";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import {
  addClaimEvent,
  createReviewClaim,
  findDuplicateClaim,
  getAdminClaims,
  getClaimsForUser,
  getPublicClaimStats,
  updateClaimDecision,
  updateClaimValidation,
} from "../db";
import { storageGetSignedUrl, storagePut } from "../storage";
import { validateReviewEvidence } from "../reviewValidation";

const MAX_EVIDENCE_BYTES = 6 * 1024 * 1024;
const supportedImageTypes = ["image/png", "image/jpeg", "image/webp"] as const;

const submitInput = z.object({
  reviewerName: z.string().trim().min(1, "Enter the name shown on your review.").max(200),
  googleProfileUrl: z
    .string()
    .trim()
    .url("Enter a valid Google profile URL.")
    .refine((value) => {
      const hostname = new URL(value).hostname.toLowerCase();
      return hostname === "google.com" || hostname.endsWith(".google.com") || hostname === "g.page" || hostname === "maps.app.goo.gl";
    }, "Use a Google profile URL."),
  reviewText: z.string().trim().min(3, "Add the review text exactly as posted.").max(4000),
  starRating: z.number().int().min(1).max(5),
  screenshotDataUrl: z.string().min(32),
});

const decisionInput = z.object({
  claimId: z.number().int().positive(),
  status: z.enum(["approved", "rejected"]),
  notes: z.string().trim().max(2000).optional(),
});

function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function parseEvidenceDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([a-zA-Z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "Upload a PNG, JPEG, or WebP screenshot." });
  const mimeType = match[1] as (typeof supportedImageTypes)[number];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_EVIDENCE_BYTES) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Use a screenshot smaller than 6 MB." });
  }

  const png = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpeg = buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const webp = buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP";
  if ((mimeType === "image/png" && !png) || (mimeType === "image/jpeg" && !jpeg) || (mimeType === "image/webp" && !webp)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "The uploaded file does not match its image type." });
  }
  return { buffer, mimeType };
}

function claimForUser(claim: Awaited<ReturnType<typeof getClaimsForUser>>[number]) {
  return {
    id: claim.id,
    reviewerName: claim.reviewerName,
    reviewText: claim.reviewText,
    starRating: claim.starRating,
    status: claim.status,
    validationVerdict: claim.validationVerdict,
    validationScore: claim.validationScore,
    validationSummary: claim.validationSummary,
    decisionNotes: claim.decisionNotes,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };
}

export const reviewRouter = router({
  stats: publicProcedure.query(async () => getPublicClaimStats()),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const claims = await getClaimsForUser(ctx.user.id);
    return claims.map(claimForUser);
  }),

  submit: protectedProcedure.input(submitInput).mutation(async ({ ctx, input }) => {
    const profileHash = sha256(input.googleProfileUrl.trim().toLowerCase());
    const reviewTextHash = sha256(normalizeText(input.reviewText));
    const reviewFingerprint = sha256(`${profileHash}:${reviewTextHash}:${input.starRating}`);
    const duplicate = await findDuplicateClaim(profileHash, reviewFingerprint);
    if (duplicate) {
      throw new TRPCError({ code: "CONFLICT", message: "This profile or review has already been submitted." });
    }

    const { buffer, mimeType } = parseEvidenceDataUrl(input.screenshotDataUrl);
    const extension = mimeType === "image/png" ? "png" : mimeType === "image/jpeg" ? "jpg" : "webp";
    const evidence = await storagePut(`review-evidence/${ctx.user.id}/${crypto.randomUUID()}.${extension}`, buffer, mimeType);
    const evidenceHash = sha256(buffer);

    let claim;
    try {
      claim = await createReviewClaim({
        userId: ctx.user.id,
        reviewerName: input.reviewerName,
        googleProfileHash: profileHash,
        reviewFingerprint,
        reviewTextHash,
        reviewText: input.reviewText,
        starRating: input.starRating,
        evidenceStorageKey: evidence.key,
        evidenceMimeType: mimeType,
        evidenceHash,
        status: "pending",
        validationVerdict: "pending",
      });
    } catch (error) {
      const isDuplicate = String(error).toLowerCase().includes("duplicate");
      if (isDuplicate) throw new TRPCError({ code: "CONFLICT", message: "This profile or review has already been submitted." });
      throw error;
    }

    await addClaimEvent({ claimId: claim.id, actorUserId: ctx.user.id, eventType: "submitted", notes: "Evidence submitted for private verification." });

    try {
      const signedUrl = await storageGetSignedUrl(evidence.key);
      const validation = await validateReviewEvidence(signedUrl);
      const autoStatus = validation.verdict === "rejected" ? "rejected" : "pending";
      await updateClaimValidation({
        claimId: claim.id,
        validationVerdict: validation.verdict,
        validationScore: validation.confidence,
        validationSummary: validation.reason,
        status: autoStatus,
      });
      await addClaimEvent({
        claimId: claim.id,
        actorUserId: null,
        eventType: "evidence_screened",
        notes: `Automated screen: ${validation.verdict}. ${validation.reason}`,
      });
      return { id: claim.id, status: autoStatus, validationVerdict: validation.verdict };
    } catch (error) {
      await updateClaimValidation({
        claimId: claim.id,
        validationVerdict: "needs_review",
        validationScore: null,
        validationSummary: "Automated screening was unavailable. An owner will review the evidence.",
        status: "pending",
      });
      await addClaimEvent({ claimId: claim.id, actorUserId: null, eventType: "evidence_screening_unavailable", notes: String(error).slice(0, 500) });
      return { id: claim.id, status: "pending" as const, validationVerdict: "needs_review" as const };
    }
  }),

  adminList: adminProcedure.query(async () => {
    const claims = await getAdminClaims();
    return Promise.all(
      claims.map(async (claim) => ({
        id: claim.id,
        userId: claim.userId,
        reviewerName: claim.reviewerName,
        reviewText: claim.reviewText,
        starRating: claim.starRating,
        status: claim.status,
        validationVerdict: claim.validationVerdict,
        validationScore: claim.validationScore,
        validationSummary: claim.validationSummary,
        decisionNotes: claim.decisionNotes,
        createdAt: claim.createdAt,
        screenshotUrl: await storageGetSignedUrl(claim.evidenceStorageKey),
      })),
    );
  }),

  decide: adminProcedure.input(decisionInput).mutation(async ({ ctx, input }) => {
    const existing = await getAdminClaims();
    if (!existing.some((claim) => claim.id === input.claimId)) {
      throw new TRPCError({ code: "NOT_FOUND", message: "The requested record no longer exists." });
    }
    await updateClaimDecision({ claimId: input.claimId, status: input.status, notes: input.notes ?? null, reviewerId: ctx.user.id });
    await addClaimEvent({ claimId: input.claimId, actorUserId: ctx.user.id, eventType: `owner_${input.status}`, notes: input.notes ?? null });
    return { success: true } as const;
  }),
});
