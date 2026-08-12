import { invokeLLM } from "./_core/llm";

export type ReviewEvidenceCheck = {
  businessMatch: boolean;
  businessName: string;
  reviewTextVisible: boolean;
  starRatingVisible: boolean;
  reviewerIdentityVisible: boolean;
  looksLikeGoogleReview: boolean;
  obviousManipulation: boolean;
  confidence: number;
  reason: string;
};

export type EvidenceValidation = ReviewEvidenceCheck & {
  verdict: "likely_valid" | "needs_review" | "rejected";
};

export function deriveEvidenceVerdict(check: ReviewEvidenceCheck): EvidenceValidation["verdict"] {
  const hardFailure = !check.businessMatch || !check.looksLikeGoogleReview || check.obviousManipulation;
  const requiredEvidence = check.reviewTextVisible && check.starRatingVisible && check.reviewerIdentityVisible;
  if (hardFailure) return "rejected";
  return requiredEvidence && check.confidence >= 75 ? "likely_valid" : "needs_review";
}

const evidenceSchema = {
  name: "review_evidence_check",
  strict: true,
  schema: {
    type: "object",
    properties: {
      businessMatch: { type: "boolean" },
      businessName: { type: "string" },
      reviewTextVisible: { type: "boolean" },
      starRatingVisible: { type: "boolean" },
      reviewerIdentityVisible: { type: "boolean" },
      looksLikeGoogleReview: { type: "boolean" },
      obviousManipulation: { type: "boolean" },
      confidence: { type: "integer", minimum: 0, maximum: 100 },
      reason: { type: "string" },
    },
    required: [
      "businessMatch",
      "businessName",
      "reviewTextVisible",
      "starRatingVisible",
      "reviewerIdentityVisible",
      "looksLikeGoogleReview",
      "obviousManipulation",
      "confidence",
      "reason",
    ],
    additionalProperties: false,
  },
} as const;

/**
 * Performs a conservative, evidence-only screen. It never grants a final
 * decision; an owner must approve every record that passes this screen.
 */
export async function validateReviewEvidence(signedEvidenceUrl: string): Promise<EvidenceValidation> {
  const response = await invokeLLM({
    model: "gemini-3-flash-preview",
    messages: [
      {
        role: "system",
        content:
          "You are a strict image-evidence reviewer. Analyze only what is visibly present. The expected business is Hammock Hostels in Jaipur, India. Do not infer missing information. Treat screenshots of another business, a non-Google review interface, an obvious collage/edit, or a screenshot without the requested review elements as invalid. Return JSON only.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Check this submitted screenshot against the expected business and required visible review fields." },
          { type: "image_url", image_url: { url: signedEvidenceUrl, detail: "high" } },
        ],
      },
    ],
    response_format: { type: "json_schema", json_schema: evidenceSchema },
    max_tokens: 650,
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw || typeof raw !== "string") {
    throw new Error("The evidence validator did not return a usable result.");
  }

  const check = JSON.parse(raw) as ReviewEvidenceCheck;
  const verdict = deriveEvidenceVerdict(check);

  return { ...check, confidence: Math.max(0, Math.min(100, Math.round(check.confidence))), verdict };
}
