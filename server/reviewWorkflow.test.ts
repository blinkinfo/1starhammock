import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  addClaimEvent: vi.fn(),
  createReviewClaim: vi.fn(),
  findDuplicateClaim: vi.fn(),
  getAdminClaims: vi.fn(),
  getClaimsForUser: vi.fn(),
  getPublicClaimStats: vi.fn(),
  updateClaimDecision: vi.fn(),
  updateClaimValidation: vi.fn(),
}));

vi.mock("./db", () => dbMocks);
vi.mock("./storage", () => ({ storageGetSignedUrl: vi.fn(), storagePut: vi.fn() }));
vi.mock("./reviewValidation", () => ({ validateReviewEvidence: vi.fn() }));

import { reviewRouter } from "./routers/reviews";

function createContext(role: "user" | "admin"): TrpcContext {
  return {
    user: {
      id: role === "admin" ? 1 : 2,
      openId: `${role}-test-account`,
      name: "Test account",
      email: null,
      loginMethod: "manus",
      role,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const validInput = {
  reviewerName: "Test account",
  googleProfileUrl: "https://www.google.com/maps/contrib/123",
  reviewText: "abc",
  starRating: 1,
  screenshotDataUrl: "data:image/png;base64,iVBORw0KGgo=",
};

describe("review submission workflow", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects a profile URL outside Google before processing a submission", async () => {
    const caller = reviewRouter.createCaller(createContext("user"));
    await expect(caller.submit({ ...validInput, googleProfileUrl: "https://example.com/profile" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.findDuplicateClaim).not.toHaveBeenCalled();
  });

  it("rejects a second claim with a matching profile or review fingerprint", async () => {
    dbMocks.findDuplicateClaim.mockResolvedValue({ id: 99 });
    const caller = reviewRouter.createCaller(createContext("user"));
    await expect(caller.submit(validInput)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(dbMocks.createReviewClaim).not.toHaveBeenCalled();
  });

  it("blocks standard users from the owner-only review queue", async () => {
    const caller = reviewRouter.createCaller(createContext("user"));
    await expect(caller.adminList()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.getAdminClaims).not.toHaveBeenCalled();
  });

  it("records an owner rejection with the owner identity and supplied note", async () => {
    dbMocks.getAdminClaims.mockResolvedValue([{ id: 42 }]);
    dbMocks.updateClaimDecision.mockResolvedValue(undefined);
    dbMocks.addClaimEvent.mockResolvedValue(undefined);
    const caller = reviewRouter.createCaller(createContext("admin"));

    await expect(caller.decide({ claimId: 42, status: "rejected", notes: "Evidence does not meet the required checks." })).resolves.toEqual({ success: true });

    expect(dbMocks.updateClaimDecision).toHaveBeenCalledWith({
      claimId: 42,
      status: "rejected",
      notes: "Evidence does not meet the required checks.",
      reviewerId: 1,
    });
    expect(dbMocks.addClaimEvent).toHaveBeenCalledWith({
      claimId: 42,
      actorUserId: 1,
      eventType: "owner_rejected",
      notes: "Evidence does not meet the required checks.",
    });
  });
});
