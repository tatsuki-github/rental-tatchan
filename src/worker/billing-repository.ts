import {
  PLUS_PASS_DAYS,
  type PlanTier,
  type SubscriptionStatus,
  mapStripeStatusToPlanTier,
  normalizeStripeSubscriptionStatus,
} from "../shared/billing.ts";
import type { DirectRequestKind } from "../shared/direct-request.ts";
import type { ShiftRoleId } from "../shared/shifts.ts";
import {
  type TipAmountJpy,
  type TipCheerTag,
  isValidTipAmountJpy,
} from "../shared/tipping.ts";

export interface D1RunMetaLike {
  readonly changes?: number;
}

export interface D1RunResultLike {
  readonly meta?: D1RunMetaLike;
}

export interface D1PreparedStatementLike {
  bind(...values: readonly unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all?<T = Record<string, unknown>>(): Promise<{
    readonly results?: readonly T[];
  }>;
  run(): Promise<D1RunResultLike>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch?(
    statements: readonly D1PreparedStatementLike[],
  ): Promise<readonly D1RunResultLike[]>;
}

export interface StoredSubscriptionSummary {
  readonly planTier: PlanTier;
  readonly status: SubscriptionStatus;
  readonly currentPeriodEnd: string | null;
  readonly passExpiresAt?: string | null;
  readonly cancelAtPeriodEnd: boolean;
}

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getUtcNextDayIso(now = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return next.toISOString();
}

export async function findGuestIdByTokenHash(
  db: D1DatabaseLike,
  tokenHash: string,
): Promise<string | null> {
  const direct = await db
    .prepare("SELECT id FROM guests WHERE anonymous_token_hash = ?1")
    .bind(tokenHash)
    .first<{ id: string }>();
  if (direct?.id) {
    return direct.id;
  }
  const device = await db
    .prepare("SELECT guest_id FROM guest_device_tokens WHERE token_hash = ?1")
    .bind(tokenHash)
    .first<{ guest_id: string }>();
  return device?.guest_id ?? null;
}

export async function createGuestWithTokenHash(
  db: D1DatabaseLike,
  guestId: string,
  tokenHash: string,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO guests (id, anonymous_token_hash, plan_tier, created_at, last_active_at)
       VALUES (?1, ?2, 'free', ?3, ?3)`,
    )
    .bind(guestId, tokenHash, nowIso)
    .run();
}

export async function touchGuestLastActive(
  db: D1DatabaseLike,
  guestId: string,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare("UPDATE guests SET last_active_at = ?1 WHERE id = ?2")
    .bind(nowIso, guestId)
    .run();
}

export async function saveGuestSyncCodeHash(
  db: D1DatabaseLike,
  guestId: string,
  codeHash: string,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO guest_sync_codes (guest_id, code_hash, created_at, last_used_at)
       VALUES (?1, ?2, ?3, NULL)
       ON CONFLICT(guest_id) DO UPDATE SET code_hash = excluded.code_hash, created_at = excluded.created_at, last_used_at = NULL`,
    )
    .bind(guestId, codeHash, nowIso)
    .run();
}

export async function findGuestIdBySyncCodeHash(
  db: D1DatabaseLike,
  codeHash: string,
): Promise<string | null> {
  const row = await db
    .prepare("SELECT guest_id FROM guest_sync_codes WHERE code_hash = ?1")
    .bind(codeHash)
    .first<{ guest_id: string }>();
  return row?.guest_id ?? null;
}

export async function attachDeviceTokenToGuest(
  db: D1DatabaseLike,
  guestId: string,
  tokenHash: string,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO guest_device_tokens (token_hash, guest_id, created_at, last_active_at)
       VALUES (?1, ?2, ?3, ?3)`,
    )
    .bind(tokenHash, guestId, nowIso)
    .run();
  await db
    .prepare(
      "UPDATE guest_sync_codes SET last_used_at = ?1 WHERE guest_id = ?2",
    )
    .bind(nowIso, guestId)
    .run();
}

export async function getActivePlusPassExpiry(
  db: D1DatabaseLike,
  guestId: string,
  nowIso = new Date().toISOString(),
): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT expires_at
       FROM plus_passes
       WHERE guest_id = ?1 AND expires_at > ?2
       ORDER BY expires_at DESC
       LIMIT 1`,
    )
    .bind(guestId, nowIso)
    .first<{ expires_at: string }>();
  return row?.expires_at ?? null;
}

export async function getGuestPlanTier(
  db: D1DatabaseLike,
  guestId: string,
  nowIso = new Date().toISOString(),
): Promise<PlanTier> {
  const [subRow, passExpiresAt] = await Promise.all([
    db
      .prepare(
        "SELECT 1 AS found FROM stripe_subscriptions WHERE guest_id = ?1 AND status IN ('active', 'trialing') LIMIT 1",
      )
      .bind(guestId)
      .first<{ found: number }>(),
    getActivePlusPassExpiry(db, guestId, nowIso).catch(() => null),
  ]);
  if (subRow !== null || passExpiresAt !== null) {
    return "plus";
  }
  return "free";
}

export async function getStripeCustomerIdByGuestId(
  db: D1DatabaseLike,
  guestId: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      "SELECT stripe_customer_id FROM stripe_customers WHERE guest_id = ?1",
    )
    .bind(guestId)
    .first<{ stripe_customer_id: string }>();
  return row?.stripe_customer_id ?? null;
}

export async function getGuestIdByStripeCustomerId(
  db: D1DatabaseLike,
  stripeCustomerId: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      "SELECT guest_id FROM stripe_customers WHERE stripe_customer_id = ?1",
    )
    .bind(stripeCustomerId)
    .first<{ guest_id: string }>();
  return row?.guest_id ?? null;
}

export async function saveStripeCustomer(
  db: D1DatabaseLike,
  guestId: string,
  stripeCustomerId: string,
  nowIso = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO stripe_customers (guest_id, stripe_customer_id, created_at)
       VALUES (?1, ?2, ?3)`,
    )
    .bind(guestId, stripeCustomerId, nowIso)
    .run();
}

export async function getStoredSubscriptionSummary(
  db: D1DatabaseLike,
  guestId: string,
  nowIso = new Date().toISOString(),
): Promise<StoredSubscriptionSummary> {
  const [subRow, passExpiresAt] = await Promise.all([
    db
      .prepare(
        `SELECT status, current_period_end, cancel_at_period_end
         FROM stripe_subscriptions
         WHERE guest_id = ?1
         ORDER BY CASE status
           WHEN 'active' THEN 0
           WHEN 'trialing' THEN 1
           WHEN 'past_due' THEN 2
           WHEN 'unpaid' THEN 3
           WHEN 'paused' THEN 4
           WHEN 'canceled' THEN 5
           WHEN 'incomplete' THEN 6
           ELSE 7
         END ASC, updated_at DESC
         LIMIT 1`,
      )
      .bind(guestId)
      .first<{
        status: string;
        current_period_end: string | null;
        cancel_at_period_end: number;
      }>(),
    getActivePlusPassExpiry(db, guestId, nowIso).catch(() => null),
  ]);

  const hasActiveSub =
    subRow !== null &&
    (subRow.status === "active" || subRow.status === "trialing");
  const planTier: PlanTier =
    hasActiveSub || passExpiresAt !== null ? "plus" : "free";
  if (!subRow) {
    return {
      planTier,
      status: "none",
      currentPeriodEnd: null,
      ...(passExpiresAt !== null ? { passExpiresAt } : {}),
      cancelAtPeriodEnd: false,
    };
  }

  return {
    planTier,
    status: normalizeStripeSubscriptionStatus(subRow.status),
    currentPeriodEnd: subRow.current_period_end,
    ...(passExpiresAt !== null ? { passExpiresAt } : {}),
    cancelAtPeriodEnd: subRow.cancel_at_period_end === 1,
  };
}

export async function hasActionableSubscription(
  db: D1DatabaseLike,
  guestId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT 1 AS found
       FROM stripe_subscriptions
       WHERE guest_id = ?1
         AND status IN ('active', 'trialing', 'past_due', 'unpaid', 'paused')
       LIMIT 1`,
    )
    .bind(guestId)
    .first<{ found: number }>();
  return row !== null;
}

export async function hasBillingCustomerOrSubscription(
  db: D1DatabaseLike,
  guestId: string,
): Promise<boolean> {
  const customer = await getStripeCustomerIdByGuestId(db, guestId);
  if (customer) {
    return true;
  }
  const sub = await db
    .prepare(
      "SELECT 1 AS found FROM stripe_subscriptions WHERE guest_id = ?1 LIMIT 1",
    )
    .bind(guestId)
    .first<{ found: number }>();
  return sub !== null;
}

export async function claimStripeWebhookEvent(
  db: D1DatabaseLike,
  eventId: string,
  eventType: string,
  nowIso = new Date().toISOString(),
): Promise<boolean> {
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO stripe_webhook_events (event_id, event_type, processed_at)
       VALUES (?1, ?2, ?3)`,
    )
    .bind(eventId, eventType, nowIso)
    .run();
  return (res.meta?.changes ?? 0) === 1;
}

export async function releaseStripeWebhookEvent(
  db: D1DatabaseLike,
  eventId: string,
): Promise<void> {
  await db
    .prepare("DELETE FROM stripe_webhook_events WHERE event_id = ?1")
    .bind(eventId)
    .run();
}

export async function upsertSubscriptionAndSyncPlanTier(
  db: D1DatabaseLike,
  params: {
    readonly stripeSubscriptionId: string;
    readonly guestId: string;
    readonly stripeCustomerId: string;
    readonly priceId: string;
    readonly status: Exclude<SubscriptionStatus, "none">;
    readonly currentPeriodEnd: string | null;
    readonly cancelAtPeriodEnd: boolean;
    readonly tosAcceptedAt?: string | null;
  },
  nowIso = new Date().toISOString(),
): Promise<PlanTier> {
  const planTier = mapStripeStatusToPlanTier(params.status);

  const existing = await db
    .prepare(
      "SELECT tos_accepted_at FROM stripe_subscriptions WHERE stripe_subscription_id = ?1",
    )
    .bind(params.stripeSubscriptionId)
    .first<{ tos_accepted_at: string | null }>();

  const tosAcceptedAt =
    params.tosAcceptedAt ?? existing?.tos_accepted_at ?? null;

  const customerStmt = db
    .prepare(
      `INSERT OR IGNORE INTO stripe_customers (guest_id, stripe_customer_id, created_at)
       VALUES (?1, ?2, ?3)`,
    )
    .bind(params.guestId, params.stripeCustomerId, nowIso);

  const subStmt = db
    .prepare(
      `INSERT INTO stripe_subscriptions (
         stripe_subscription_id, guest_id, stripe_customer_id, price_id,
         status, current_period_end, cancel_at_period_end, tos_accepted_at, updated_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT(stripe_subscription_id) DO UPDATE SET
         price_id = excluded.price_id,
         status = excluded.status,
         current_period_end = excluded.current_period_end,
         cancel_at_period_end = excluded.cancel_at_period_end,
         tos_accepted_at = COALESCE(excluded.tos_accepted_at, stripe_subscriptions.tos_accepted_at),
         updated_at = excluded.updated_at`,
    )
    .bind(
      params.stripeSubscriptionId,
      params.guestId,
      params.stripeCustomerId,
      params.priceId,
      params.status,
      params.currentPeriodEnd,
      params.cancelAtPeriodEnd ? 1 : 0,
      tosAcceptedAt,
      nowIso,
    );

  const guestStmt = db
    .prepare(
      `UPDATE guests
       SET plan_tier = CASE
         WHEN EXISTS (
           SELECT 1 FROM stripe_subscriptions
           WHERE guest_id = ?1 AND status IN ('active', 'trialing')
         ) THEN 'plus'
         ELSE 'free'
       END,
       last_active_at = ?2
       WHERE id = ?1`,
    )
    .bind(params.guestId, nowIso);

  if (typeof db.batch === "function") {
    await db.batch([customerStmt, subStmt, guestStmt]);
  } else {
    await customerStmt.run();
    await subStmt.run();
    await guestStmt.run();
  }

  return getGuestPlanTier(db, params.guestId).catch(() => planTier);
}

export async function releaseDailyUsage(
  db: D1DatabaseLike,
  bucketKey: string,
): Promise<void> {
  await db
    .prepare(
      "UPDATE usage_counters SET count = MAX(0, count - 1) WHERE bucket_key = ?1",
    )
    .bind(bucketKey)
    .run();
}

export async function getDailyUsageCount(
  db: D1DatabaseLike,
  bucketKey: string,
): Promise<number> {
  const row = await db
    .prepare("SELECT count FROM usage_counters WHERE bucket_key = ?1")
    .bind(bucketKey)
    .first<{ count: number }>();
  return typeof row?.count === "number" && Number.isFinite(row.count)
    ? row.count
    : 0;
}

/**
 * Atomic conditional increment: returns allowed=true only when count was strictly below maxPerDay.
 */
export async function consumeDailyUsage(
  db: D1DatabaseLike,
  bucketKey: string,
  maxPerDay: number,
  expiresAtIso: string,
): Promise<{ readonly allowed: boolean; readonly count: number }> {
  if (maxPerDay <= 0) {
    return { allowed: false, count: await getDailyUsageCount(db, bucketKey) };
  }
  const inserted = await db
    .prepare(
      `INSERT INTO usage_counters (bucket_key, count, expires_at)
       VALUES (?1, 1, ?2)
       ON CONFLICT(bucket_key) DO UPDATE SET count = count + 1
       WHERE usage_counters.count < ?3`,
    )
    .bind(bucketKey, expiresAtIso, maxPerDay)
    .run();

  const current = await getDailyUsageCount(db, bucketKey);
  if ((inserted.meta?.changes ?? 0) === 1) {
    return { allowed: true, count: current };
  }
  return { allowed: false, count: current };
}

export async function claimDirectRequest(
  db: D1DatabaseLike,
  params: {
    readonly id: string;
    readonly idempotencyKeyHash: string;
    readonly guestId: string | null;
    readonly roleId: ShiftRoleId | null;
    readonly requestKind: DirectRequestKind;
    readonly createdAt?: string;
  },
): Promise<{
  readonly claimed: boolean;
  readonly existingId?: string;
  readonly existingStatus?: string;
}> {
  const createdAt = params.createdAt ?? new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO direct_requests (
         id, idempotency_key_hash, guest_id, role_id, request_kind, status, created_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, 'pending', ?6)`,
    )
    .bind(
      params.id,
      params.idempotencyKeyHash,
      params.guestId,
      params.roleId,
      params.requestKind,
      createdAt,
    )
    .run();

  if ((res.meta?.changes ?? 0) === 1) {
    return { claimed: true };
  }

  const existing = await db
    .prepare(
      "SELECT id, status FROM direct_requests WHERE idempotency_key_hash = ?1",
    )
    .bind(params.idempotencyKeyHash)
    .first<{ id: string; status: string }>();
  return {
    claimed: false,
    ...(existing
      ? { existingId: existing.id, existingStatus: existing.status }
      : {}),
  };
}

export async function updateDirectRequestStatus(
  db: D1DatabaseLike,
  id: string,
  status: "sent" | "failed",
): Promise<void> {
  await db
    .prepare("UPDATE direct_requests SET status = ?1 WHERE id = ?2")
    .bind(status, id)
    .run();
}

export async function deletePendingDirectRequest(
  db: D1DatabaseLike,
  id: string,
): Promise<void> {
  await db
    .prepare("DELETE FROM direct_requests WHERE id = ?1 AND status = 'pending'")
    .bind(id)
    .run();
}

export interface StoredTipEvent {
  readonly stripeSessionId: string;
  readonly guestId: string | null;
  readonly amountJpy: TipAmountJpy;
  readonly roleId: ShiftRoleId | null;
  readonly cheerTag: TipCheerTag;
  readonly status: "completed";
  readonly createdAt: string;
}

export async function recordPlusPassAndSyncPlanTier(
  db: D1DatabaseLike,
  params: {
    readonly stripeSessionId: string;
    readonly guestId: string;
    readonly amountJpy: number;
    readonly createdAt?: string;
    readonly durationDays?: number;
  },
): Promise<{ readonly inserted: boolean; readonly expiresAt: string }> {
  const createdAt = params.createdAt ?? new Date().toISOString();
  const nowMs = Date.parse(createdAt);
  const existingExpiry = await getActivePlusPassExpiry(
    db,
    params.guestId,
    createdAt,
  );
  const existingMs = existingExpiry ? Date.parse(existingExpiry) : 0;
  const baseMs =
    Number.isFinite(existingMs) && existingMs > nowMs ? existingMs : nowMs;
  const days = params.durationDays ?? PLUS_PASS_DAYS;
  const expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

  const insertStmt = db
    .prepare(
      `INSERT OR IGNORE INTO plus_passes (
         stripe_session_id, guest_id, amount_jpy, expires_at, created_at
       ) VALUES (?1, ?2, ?3, ?4, ?5)`,
    )
    .bind(
      params.stripeSessionId,
      params.guestId,
      params.amountJpy,
      expiresAt,
      createdAt,
    );
  const guestStmt = db
    .prepare(
      "UPDATE guests SET plan_tier = 'plus', last_active_at = ?2 WHERE id = ?1",
    )
    .bind(params.guestId, createdAt);

  if (typeof db.batch === "function") {
    const [insertRes] = await db.batch([insertStmt, guestStmt]);
    return { inserted: (insertRes?.meta?.changes ?? 0) === 1, expiresAt };
  }
  const insertRes = await insertStmt.run();
  await guestStmt.run();
  return { inserted: (insertRes.meta?.changes ?? 0) === 1, expiresAt };
}

export async function recordCompletedTipEvent(
  db: D1DatabaseLike,
  params: {
    readonly stripeSessionId: string;
    readonly guestId: string | null;
    readonly amountJpy: TipAmountJpy;
    readonly roleId: ShiftRoleId | null;
    readonly cheerTag: TipCheerTag;
    readonly createdAt?: string;
  },
): Promise<boolean> {
  const createdAt = params.createdAt ?? new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO tip_events (
         stripe_session_id, guest_id, amount_jpy, role_id, cheer_tag, status, created_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, 'completed', ?6)`,
    )
    .bind(
      params.stripeSessionId,
      params.guestId,
      params.amountJpy,
      params.roleId,
      params.cheerTag,
      createdAt,
    )
    .run();
  return (res.meta?.changes ?? 0) === 1;
}

export async function findTipEventBySessionId(
  db: D1DatabaseLike,
  stripeSessionId: string,
): Promise<StoredTipEvent | null> {
  const row = await db
    .prepare(
      `SELECT stripe_session_id, guest_id, amount_jpy, role_id, cheer_tag, status, created_at
       FROM tip_events
       WHERE stripe_session_id = ?1`,
    )
    .bind(stripeSessionId)
    .first<{
      stripe_session_id: string;
      guest_id: string | null;
      amount_jpy: number;
      role_id: ShiftRoleId | null;
      cheer_tag: TipCheerTag;
      status: "completed";
      created_at: string;
    }>();
  if (!row || !isValidTipAmountJpy(row.amount_jpy)) {
    return null;
  }
  return {
    stripeSessionId: row.stripe_session_id,
    guestId: row.guest_id,
    amountJpy: row.amount_jpy,
    roleId: row.role_id,
    cheerTag: row.cheer_tag,
    status: row.status,
    createdAt: row.created_at,
  };
}

export interface OperationalCleanupResult {
  readonly usageCounters: number;
  readonly webhookEvents: number;
  readonly directRequests: number;
}

const DEFAULT_AUDIT_RETENTION_DAYS = 90;

/**
 * Deletes expired daily usage buckets and prunes old idempotency/webhook metadata rows
 * while retaining 90 days for Stripe replay safety and operational trend counts.
 */
export async function cleanupExpiredOperationalRows(
  db: D1DatabaseLike,
  nowMs: number = Date.now(),
  retentionDays: number = DEFAULT_AUDIT_RETENTION_DAYS,
): Promise<OperationalCleanupResult> {
  const nowIso = new Date(nowMs).toISOString();
  const cutoffIso = new Date(
    nowMs - Math.max(1, retentionDays) * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [usageRes, webhookRes, requestRes] = await Promise.all([
    db
      .prepare("DELETE FROM usage_counters WHERE expires_at < ?1")
      .bind(nowIso)
      .run(),
    db
      .prepare("DELETE FROM stripe_webhook_events WHERE processed_at < ?1")
      .bind(cutoffIso)
      .run(),
    db
      .prepare("DELETE FROM direct_requests WHERE created_at < ?1")
      .bind(cutoffIso)
      .run(),
  ]);

  return {
    usageCounters: usageRes.meta?.changes ?? 0,
    webhookEvents: webhookRes.meta?.changes ?? 0,
    directRequests: requestRes.meta?.changes ?? 0,
  };
}
