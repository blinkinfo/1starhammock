import { desc, eq, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertReviewClaim, InsertUser, reviewClaimEvents, reviewClaims, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); } catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId, lastSignedIn: user.lastSignedIn ?? new Date() };
  const updateSet: Record<string, unknown> = { lastSignedIn: values.lastSignedIn };
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  }
  values.role = user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user");
  updateSet.role = values.role;
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function findDuplicateClaim(profileHash: string, fingerprint: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const records = await db.select({ id: reviewClaims.id }).from(reviewClaims).where(or(eq(reviewClaims.googleProfileHash, profileHash), eq(reviewClaims.reviewFingerprint, fingerprint))).limit(1);
  return records[0];
}

export async function createReviewClaim(values: InsertReviewClaim) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(reviewClaims).values(values);
  const created = await db.select().from(reviewClaims).where(eq(reviewClaims.reviewFingerprint, values.reviewFingerprint)).limit(1);
  if (!created[0]) throw new Error("Claim creation could not be confirmed");
  return created[0];
}

export async function addClaimEvent(values: { claimId: number; actorUserId: number | null; eventType: string; notes: string | null }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(reviewClaimEvents).values(values);
}

export async function updateClaimValidation(values: { claimId: number; validationVerdict: "likely_valid" | "needs_review" | "rejected"; validationScore: number | null; validationSummary: string; status: "pending" | "rejected" }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(reviewClaims).set(values).where(eq(reviewClaims.id, values.claimId));
}

export async function updateClaimDecision(values: { claimId: number; status: "approved" | "rejected"; notes: string | null; reviewerId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(reviewClaims).set({ status: values.status, decisionNotes: values.notes, reviewedByUserId: values.reviewerId, reviewedAt: new Date() }).where(eq(reviewClaims.id, values.claimId));
}

export async function getClaimsForUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select().from(reviewClaims).where(eq(reviewClaims.userId, userId)).orderBy(desc(reviewClaims.createdAt));
}

export async function getAdminClaims() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select().from(reviewClaims).orderBy(desc(reviewClaims.createdAt));
}

export async function getPublicClaimStats() {
  const db = await getDb();
  if (!db) return { totalSubmissions: 0, verifiedSubmissions: 0 };
  const rows = await db.select({
    totalSubmissions: sql<number>`count(*)`,
    verifiedSubmissions: sql<number>`sum(case when ${reviewClaims.status} = 'approved' then 1 else 0 end)`,
  }).from(reviewClaims);
  return { totalSubmissions: Number(rows[0]?.totalSubmissions ?? 0), verifiedSubmissions: Number(rows[0]?.verifiedSubmissions ?? 0) };
}
