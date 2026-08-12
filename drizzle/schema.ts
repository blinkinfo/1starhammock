import { index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/** Core identity record maintained by Manus OAuth. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const reviewStatusValues = ["pending", "approved", "rejected"] as const;
export const validationVerdictValues = ["pending", "likely_valid", "needs_review", "rejected"] as const;

/**
 * A private evidence record. The original Google profile URL is never persisted;
 * only its SHA-256 digest is kept to enforce one claim per profile.
 */
export const reviewClaims = mysqlTable(
  "reviewClaims",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    reviewerName: varchar("reviewerName", { length: 200 }).notNull(),
    googleProfileHash: varchar("googleProfileHash", { length: 64 }).notNull(),
    reviewFingerprint: varchar("reviewFingerprint", { length: 64 }).notNull(),
    reviewTextHash: varchar("reviewTextHash", { length: 64 }).notNull(),
    reviewText: text("reviewText").notNull(),
    starRating: int("starRating").notNull(),
    evidenceStorageKey: varchar("evidenceStorageKey", { length: 512 }).notNull(),
    evidenceMimeType: varchar("evidenceMimeType", { length: 50 }).notNull(),
    evidenceHash: varchar("evidenceHash", { length: 64 }).notNull(),
    status: mysqlEnum("status", reviewStatusValues).default("pending").notNull(),
    validationVerdict: mysqlEnum("validationVerdict", validationVerdictValues).default("pending").notNull(),
    validationScore: int("validationScore"),
    validationSummary: text("validationSummary"),
    decisionNotes: text("decisionNotes"),
    reviewedByUserId: int("reviewedByUserId"),
    reviewedAt: timestamp("reviewedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    profileHashUnique: uniqueIndex("reviewClaims_profileHash_unique").on(table.googleProfileHash),
    reviewFingerprintUnique: uniqueIndex("reviewClaims_fingerprint_unique").on(table.reviewFingerprint),
    userCreatedIndex: index("reviewClaims_user_created_idx").on(table.userId, table.createdAt),
    statusCreatedIndex: index("reviewClaims_status_created_idx").on(table.status, table.createdAt),
  }),
);

export type ReviewClaim = typeof reviewClaims.$inferSelect;
export type InsertReviewClaim = typeof reviewClaims.$inferInsert;

/** Immutable activity log supporting human review and accountability. */
export const reviewClaimEvents = mysqlTable(
  "reviewClaimEvents",
  {
    id: int("id").autoincrement().primaryKey(),
    claimId: int("claimId").notNull(),
    actorUserId: int("actorUserId"),
    eventType: varchar("eventType", { length: 50 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => ({
    claimCreatedIndex: index("reviewClaimEvents_claim_created_idx").on(table.claimId, table.createdAt),
  }),
);

export type ReviewClaimEvent = typeof reviewClaimEvents.$inferSelect;
