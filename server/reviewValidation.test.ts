import { describe, expect, it } from "vitest";
import { deriveEvidenceVerdict, type ReviewEvidenceCheck } from "./reviewValidation";

const completeEvidence: ReviewEvidenceCheck = {
  businessMatch: true,
  businessName: "Hammock Hostels Jaipur",
  reviewTextVisible: true,
  starRatingVisible: true,
  reviewerIdentityVisible: true,
  looksLikeGoogleReview: true,
  obviousManipulation: false,
  confidence: 92,
  reason: "The expected review elements are visible.",
};

describe("deriveEvidenceVerdict", () => {
  it("accepts a complete, high-confidence evidence screen for human review", () => {
    expect(deriveEvidenceVerdict(completeEvidence)).toBe("likely_valid");
  });

  it("requires human review when a required visible field is missing", () => {
    expect(deriveEvidenceVerdict({ ...completeEvidence, reviewerIdentityVisible: false })).toBe("needs_review");
  });

  it("rejects an unrelated business regardless of other visible fields", () => {
    expect(deriveEvidenceVerdict({ ...completeEvidence, businessMatch: false })).toBe("rejected");
  });

  it("rejects an obviously manipulated screenshot", () => {
    expect(deriveEvidenceVerdict({ ...completeEvidence, obviousManipulation: true })).toBe("rejected");
  });
});

