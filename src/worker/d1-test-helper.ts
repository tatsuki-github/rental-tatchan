import type {
  D1DatabaseLike,
  D1PreparedStatementLike,
} from "./billing-repository.ts";

interface GuestRow {
  readonly id: string;
  readonly anonymous_token_hash: string | null;
  plan_tier: "free" | "plus";
  readonly created_at: string;
  last_active_at: string;
}

interface DeviceTokenRow {
  readonly token_hash: string;
  readonly guest_id: string;
  readonly created_at: string;
  last_active_at: string;
}

interface SyncCodeRow {
  readonly guest_id: string;
  code_hash: string;
  created_at: string;
  last_used_at: string | null;
}

interface StripeCustomerRow {
  readonly guest_id: string;
  readonly stripe_customer_id: string;
  readonly created_at: string;
}

interface StripeSubscriptionRow {
  readonly stripe_subscription_id: string;
  readonly guest_id: string;
  readonly stripe_customer_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: number;
  tos_accepted_at: string | null;
  updated_at: string;
}

interface WebhookEventRow {
  readonly event_id: string;
  readonly event_type: string;
  readonly processed_at: string;
}

interface UsageCounterRow {
  readonly bucket_key: string;
  count: number;
  readonly expires_at: string;
}

interface DirectRequestRow {
  readonly id: string;
  readonly idempotency_key_hash: string;
  readonly guest_id: string | null;
  readonly role_id: string | null;
  readonly request_kind: string;
  status: "pending" | "sent" | "failed";
  readonly created_at: string;
}

interface TipEventRow {
  readonly stripe_session_id: string;
  readonly guest_id: string | null;
  readonly amount_jpy: number;
  readonly role_id: string | null;
  readonly cheer_tag: string;
  readonly status: "completed";
  readonly created_at: string;
}

interface PlusPassRow {
  readonly stripe_session_id: string;
  readonly guest_id: string;
  readonly amount_jpy: number;
  readonly expires_at: string;
  readonly created_at: string;
}

interface DirectTicketRow {
  readonly id: string;
  readonly ticket_code_hash: string;
  stripe_session_id: string | null;
  readonly guest_id: string | null;
  readonly topic: string;
  readonly reply_style: string;
  readonly question_text: string;
  reply_text: string | null;
  status: "pending_payment" | "open" | "replied" | "closed" | "refunded";
  readonly created_at: string;
  paid_at: string | null;
  replied_at: string | null;
  readonly expires_at: string;
}

interface StateSnapshot {
  guests: Map<string, GuestRow>;
  deviceTokens: Map<string, DeviceTokenRow>;
  syncCodes: Map<string, SyncCodeRow>;
  stripeCustomers: Map<string, StripeCustomerRow>;
  stripeSubscriptions: Map<string, StripeSubscriptionRow>;
  webhookEvents: Map<string, WebhookEventRow>;
  usageCounters: Map<string, UsageCounterRow>;
  directRequests: Map<string, DirectRequestRow>;
  tipEvents: Map<string, TipEventRow>;
  plusPasses: Map<string, PlusPassRow>;
  directTickets: Map<string, DirectTicketRow>;
}

const ACTIONABLE_STATUSES = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
]);

const ENTITLED_STATUSES = new Set(["active", "trialing"]);

const SUBSCRIPTION_STATUS_PRIORITY: Readonly<Record<string, number>> = {
  active: 0,
  trialing: 1,
  past_due: 2,
  unpaid: 3,
  paused: 4,
  canceled: 5,
  incomplete: 6,
};

function normalizeSql(query: string): string {
  return query.replace(/\s+/g, " ").trim();
}

function cloneMap<V>(source: Map<string, V>): Map<string, V> {
  const copy = new Map<string, V>();
  for (const [k, v] of source.entries()) {
    copy.set(k, { ...v });
  }
  return copy;
}

function cloneState(state: StateSnapshot): StateSnapshot {
  return {
    guests: cloneMap(state.guests),
    deviceTokens: cloneMap(state.deviceTokens),
    syncCodes: cloneMap(state.syncCodes),
    stripeCustomers: cloneMap(state.stripeCustomers),
    stripeSubscriptions: cloneMap(state.stripeSubscriptions),
    webhookEvents: cloneMap(state.webhookEvents),
    usageCounters: cloneMap(state.usageCounters),
    directRequests: cloneMap(state.directRequests),
    tipEvents: cloneMap(state.tipEvents),
    plusPasses: cloneMap(state.plusPasses),
    directTickets: cloneMap(state.directTickets),
  };
}

const DIRECT_TICKET_STATUS_PRIORITY: Readonly<Record<string, number>> = {
  open: 0,
  replied: 1,
  closed: 2,
  refunded: 3,
};

/**
 * Pure TypeScript, zero-dependency in-memory D1 test double (Node 22/24 compatible).
 * Matches the SQL statements in billing-repository.ts and throws loudly on unknown SQL.
 */
export function createSqliteD1Adapter(): D1DatabaseLike {
  let state: StateSnapshot = {
    guests: new Map(),
    deviceTokens: new Map(),
    syncCodes: new Map(),
    stripeCustomers: new Map(),
    stripeSubscriptions: new Map(),
    webhookEvents: new Map(),
    usageCounters: new Map(),
    directRequests: new Map(),
    tipEvents: new Map(),
    plusPasses: new Map(),
    directTickets: new Map(),
  };

  const executeFirst = <T>(
    rawQuery: string,
    values: readonly unknown[],
  ): T | null => {
    const sql = normalizeSql(rawQuery);

    if (sql === "SELECT id FROM guests WHERE anonymous_token_hash = ?1") {
      const tokenHash = String(values[0]);
      for (const row of state.guests.values()) {
        if (row.anonymous_token_hash === tokenHash) {
          return { id: row.id } as T;
        }
      }
      return null;
    }

    if (
      sql === "SELECT guest_id FROM guest_device_tokens WHERE token_hash = ?1"
    ) {
      const row = state.deviceTokens.get(String(values[0]));
      return row ? ({ guest_id: row.guest_id } as T) : null;
    }

    if (sql === "SELECT guest_id FROM guest_sync_codes WHERE code_hash = ?1") {
      const codeHash = String(values[0]);
      for (const row of state.syncCodes.values()) {
        if (row.code_hash === codeHash) {
          return { guest_id: row.guest_id } as T;
        }
      }
      return null;
    }

    if (sql === "SELECT plan_tier FROM guests WHERE id = ?1") {
      const row = state.guests.get(String(values[0]));
      return row ? ({ plan_tier: row.plan_tier } as T) : null;
    }

    if (
      sql ===
      "SELECT stripe_customer_id FROM stripe_customers WHERE guest_id = ?1"
    ) {
      const row = state.stripeCustomers.get(String(values[0]));
      return row ? ({ stripe_customer_id: row.stripe_customer_id } as T) : null;
    }

    if (
      sql ===
      "SELECT guest_id FROM stripe_customers WHERE stripe_customer_id = ?1"
    ) {
      const customerId = String(values[0]);
      for (const row of state.stripeCustomers.values()) {
        if (row.stripe_customer_id === customerId) {
          return { guest_id: row.guest_id } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT status, current_period_end, cancel_at_period_end FROM stripe_subscriptions WHERE guest_id = ?1 ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'trialing' THEN 1 WHEN 'past_due' THEN 2 WHEN 'unpaid' THEN 3 WHEN 'paused' THEN 4 WHEN 'canceled' THEN 5 WHEN 'incomplete' THEN 6 ELSE 7 END ASC, updated_at DESC LIMIT 1"
    ) {
      const guestId = String(values[0]);
      const rows = Array.from(state.stripeSubscriptions.values()).filter(
        (row) => row.guest_id === guestId,
      );
      if (rows.length === 0) {
        return null;
      }
      rows.sort((a, b) => {
        const pa = SUBSCRIPTION_STATUS_PRIORITY[a.status] ?? 7;
        const pb = SUBSCRIPTION_STATUS_PRIORITY[b.status] ?? 7;
        if (pa !== pb) {
          return pa - pb;
        }
        return b.updated_at.localeCompare(a.updated_at);
      });
      const top = rows[0];
      return top
        ? ({
            status: top.status,
            current_period_end: top.current_period_end,
            cancel_at_period_end: top.cancel_at_period_end,
          } as T)
        : null;
    }

    if (
      sql ===
      "SELECT 1 AS found FROM stripe_subscriptions WHERE guest_id = ?1 AND status IN ('active', 'trialing', 'past_due', 'unpaid', 'paused') LIMIT 1"
    ) {
      const guestId = String(values[0]);
      for (const row of state.stripeSubscriptions.values()) {
        if (row.guest_id === guestId && ACTIONABLE_STATUSES.has(row.status)) {
          return { found: 1 } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT 1 AS found FROM stripe_subscriptions WHERE guest_id = ?1 LIMIT 1"
    ) {
      const guestId = String(values[0]);
      for (const row of state.stripeSubscriptions.values()) {
        if (row.guest_id === guestId) {
          return { found: 1 } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT tos_accepted_at FROM stripe_subscriptions WHERE stripe_subscription_id = ?1"
    ) {
      const row = state.stripeSubscriptions.get(String(values[0]));
      return row ? ({ tos_accepted_at: row.tos_accepted_at } as T) : null;
    }

    if (sql === "SELECT count FROM usage_counters WHERE bucket_key = ?1") {
      const row = state.usageCounters.get(String(values[0]));
      return row ? ({ count: row.count } as T) : null;
    }

    if (
      sql ===
      "SELECT id, status FROM direct_requests WHERE idempotency_key_hash = ?1"
    ) {
      const hash = String(values[0]);
      for (const row of state.directRequests.values()) {
        if (row.idempotency_key_hash === hash) {
          return { id: row.id, status: row.status } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT stripe_session_id, guest_id, amount_jpy, role_id, cheer_tag, status, created_at FROM tip_events WHERE stripe_session_id = ?1"
    ) {
      const row = state.tipEvents.get(String(values[0]));
      return row ? ({ ...row } as T) : null;
    }

    if (
      sql ===
      "SELECT expires_at FROM plus_passes WHERE guest_id = ?1 AND expires_at > ?2 ORDER BY expires_at DESC LIMIT 1"
    ) {
      const guestId = String(values[0]);
      const nowIso = String(values[1]);
      const active = Array.from(state.plusPasses.values())
        .filter((row) => row.guest_id === guestId && row.expires_at > nowIso)
        .sort((a, b) => b.expires_at.localeCompare(a.expires_at));
      return active[0] ? ({ expires_at: active[0].expires_at } as T) : null;
    }

    if (
      sql ===
      "SELECT 1 AS found FROM stripe_subscriptions WHERE guest_id = ?1 AND status IN ('active', 'trialing') LIMIT 1"
    ) {
      const guestId = String(values[0]);
      for (const row of state.stripeSubscriptions.values()) {
        if (row.guest_id === guestId && ENTITLED_STATUSES.has(row.status)) {
          return { found: 1 } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at FROM direct_tickets WHERE ticket_code_hash = ?1"
    ) {
      const codeHash = String(values[0]);
      for (const row of state.directTickets.values()) {
        if (row.ticket_code_hash === codeHash) {
          return { ...row } as T;
        }
      }
      return null;
    }

    if (
      sql ===
      "SELECT id, guest_id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at FROM direct_tickets WHERE id = ?1"
    ) {
      const row = state.directTickets.get(String(values[0]));
      return row ? ({ ...row } as T) : null;
    }

    throw new Error(`Unsupported D1 test double first() SQL: ${sql}`);
  };

  const executeAll = <T>(
    rawQuery: string,
    values: readonly unknown[],
  ): { readonly results: readonly T[] } => {
    const sql = normalizeSql(rawQuery);

    if (
      sql ===
      "SELECT id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at FROM direct_tickets WHERE guest_id = ?1 AND status != 'pending_payment' ORDER BY created_at DESC LIMIT ?2"
    ) {
      const guestId = String(values[0]);
      const limit = Number(values[1]);
      const rows = Array.from(state.directTickets.values())
        .filter(
          (row) => row.guest_id === guestId && row.status !== "pending_payment",
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, limit)
        .map((row) => ({ ...row }) as T);
      return { results: rows };
    }

    if (
      sql ===
      "SELECT id, guest_id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at FROM direct_tickets WHERE status != 'pending_payment' ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'replied' THEN 1 WHEN 'closed' THEN 2 WHEN 'refunded' THEN 3 ELSE 4 END ASC, created_at DESC LIMIT ?1"
    ) {
      const limit = Number(values[0]);
      const rows = Array.from(state.directTickets.values())
        .filter((row) => row.status !== "pending_payment")
        .sort((a, b) => {
          const pa = DIRECT_TICKET_STATUS_PRIORITY[a.status] ?? 4;
          const pb = DIRECT_TICKET_STATUS_PRIORITY[b.status] ?? 4;
          if (pa !== pb) {
            return pa - pb;
          }
          return b.created_at.localeCompare(a.created_at);
        })
        .slice(0, limit)
        .map((row) => ({ ...row }) as T);
      return { results: rows };
    }

    throw new Error(`Unsupported D1 test double all() SQL: ${sql}`);
  };

  const executeRun = (
    rawQuery: string,
    values: readonly unknown[],
  ): { readonly meta: { readonly changes: number } } => {
    const sql = normalizeSql(rawQuery);

    if (
      sql ===
      "INSERT INTO guests (id, anonymous_token_hash, plan_tier, created_at, last_active_at) VALUES (?1, ?2, 'free', ?3, ?3)"
    ) {
      const id = String(values[0]);
      const tokenHash = values[1] === null ? null : String(values[1]);
      const nowIso = String(values[2]);
      if (state.guests.has(id)) {
        throw new Error(`UNIQUE constraint failed: guests.id (${id})`);
      }
      if (tokenHash !== null) {
        for (const row of state.guests.values()) {
          if (row.anonymous_token_hash === tokenHash) {
            throw new Error("UNIQUE constraint failed: anonymous_token_hash");
          }
        }
      }
      state.guests.set(id, {
        id,
        anonymous_token_hash: tokenHash,
        plan_tier: "free",
        created_at: nowIso,
        last_active_at: nowIso,
      });
      return { meta: { changes: 1 } };
    }

    if (sql === "UPDATE guests SET last_active_at = ?1 WHERE id = ?2") {
      const row = state.guests.get(String(values[1]));
      if (!row) {
        return { meta: { changes: 0 } };
      }
      row.last_active_at = String(values[0]);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT INTO guest_sync_codes (guest_id, code_hash, created_at, last_used_at) VALUES (?1, ?2, ?3, NULL) ON CONFLICT(guest_id) DO UPDATE SET code_hash = excluded.code_hash, created_at = excluded.created_at, last_used_at = NULL"
    ) {
      const guestId = String(values[0]);
      const codeHash = String(values[1]);
      const createdAt = String(values[2]);
      if (!state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      for (const row of state.syncCodes.values()) {
        if (row.guest_id !== guestId && row.code_hash === codeHash) {
          throw new Error(
            "UNIQUE constraint failed: guest_sync_codes.code_hash",
          );
        }
      }
      state.syncCodes.set(guestId, {
        guest_id: guestId,
        code_hash: codeHash,
        created_at: createdAt,
        last_used_at: null,
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT OR REPLACE INTO guest_device_tokens (token_hash, guest_id, created_at, last_active_at) VALUES (?1, ?2, ?3, ?3)"
    ) {
      const tokenHash = String(values[0]);
      const guestId = String(values[1]);
      const nowIso = String(values[2]);
      if (!state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      state.deviceTokens.set(tokenHash, {
        token_hash: tokenHash,
        guest_id: guestId,
        created_at: nowIso,
        last_active_at: nowIso,
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE guest_sync_codes SET last_used_at = ?1 WHERE guest_id = ?2"
    ) {
      const row = state.syncCodes.get(String(values[1]));
      if (!row) {
        return { meta: { changes: 0 } };
      }
      row.last_used_at = String(values[0]);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT OR IGNORE INTO stripe_customers (guest_id, stripe_customer_id, created_at) VALUES (?1, ?2, ?3)"
    ) {
      const guestId = String(values[0]);
      const customerId = String(values[1]);
      const createdAt = String(values[2]);
      if (!state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      if (state.stripeCustomers.has(guestId)) {
        return { meta: { changes: 0 } };
      }
      for (const row of state.stripeCustomers.values()) {
        if (row.stripe_customer_id === customerId) {
          return { meta: { changes: 0 } };
        }
      }
      state.stripeCustomers.set(guestId, {
        guest_id: guestId,
        stripe_customer_id: customerId,
        created_at: createdAt,
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT OR IGNORE INTO stripe_webhook_events (event_id, event_type, processed_at) VALUES (?1, ?2, ?3)"
    ) {
      const eventId = String(values[0]);
      if (state.webhookEvents.has(eventId)) {
        return { meta: { changes: 0 } };
      }
      state.webhookEvents.set(eventId, {
        event_id: eventId,
        event_type: String(values[1]),
        processed_at: String(values[2]),
      });
      return { meta: { changes: 1 } };
    }

    if (sql === "DELETE FROM stripe_webhook_events WHERE event_id = ?1") {
      const deleted = state.webhookEvents.delete(String(values[0]));
      return { meta: { changes: deleted ? 1 : 0 } };
    }

    if (
      sql ===
      "INSERT INTO stripe_subscriptions ( stripe_subscription_id, guest_id, stripe_customer_id, price_id, status, current_period_end, cancel_at_period_end, tos_accepted_at, updated_at ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(stripe_subscription_id) DO UPDATE SET price_id = excluded.price_id, status = excluded.status, current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end, tos_accepted_at = COALESCE(excluded.tos_accepted_at, stripe_subscriptions.tos_accepted_at), updated_at = excluded.updated_at"
    ) {
      const subId = String(values[0]);
      const guestId = String(values[1]);
      if (!state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      const existing = state.stripeSubscriptions.get(subId);
      const nextTos = values[7] === null ? null : String(values[7]);
      state.stripeSubscriptions.set(subId, {
        stripe_subscription_id: subId,
        guest_id: guestId,
        stripe_customer_id: String(values[2]),
        price_id: String(values[3]),
        status: String(values[4]),
        current_period_end: values[5] === null ? null : String(values[5]),
        cancel_at_period_end: Number(values[6]),
        tos_accepted_at: nextTos ?? existing?.tos_accepted_at ?? null,
        updated_at: String(values[8]),
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE guests SET plan_tier = CASE WHEN EXISTS ( SELECT 1 FROM stripe_subscriptions WHERE guest_id = ?1 AND status IN ('active', 'trialing') ) THEN 'plus' ELSE 'free' END, last_active_at = ?2 WHERE id = ?1"
    ) {
      const guestId = String(values[0]);
      const guest = state.guests.get(guestId);
      if (!guest) {
        return { meta: { changes: 0 } };
      }
      let entitled = false;
      for (const sub of state.stripeSubscriptions.values()) {
        if (sub.guest_id === guestId && ENTITLED_STATUSES.has(sub.status)) {
          entitled = true;
          break;
        }
      }
      guest.plan_tier = entitled ? "plus" : "free";
      guest.last_active_at = String(values[1]);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE usage_counters SET count = MAX(0, count - 1) WHERE bucket_key = ?1"
    ) {
      const row = state.usageCounters.get(String(values[0]));
      if (!row) {
        return { meta: { changes: 0 } };
      }
      row.count = Math.max(0, row.count - 1);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT INTO usage_counters (bucket_key, count, expires_at) VALUES (?1, 1, ?2) ON CONFLICT(bucket_key) DO UPDATE SET count = count + 1 WHERE usage_counters.count < ?3"
    ) {
      const bucketKey = String(values[0]);
      const expiresAt = String(values[1]);
      const maxPerDay = Number(values[2]);
      const existing = state.usageCounters.get(bucketKey);
      if (!existing) {
        state.usageCounters.set(bucketKey, {
          bucket_key: bucketKey,
          count: 1,
          expires_at: expiresAt,
        });
        return { meta: { changes: 1 } };
      }
      if (existing.count < maxPerDay) {
        existing.count += 1;
        return { meta: { changes: 1 } };
      }
      return { meta: { changes: 0 } };
    }

    if (
      sql ===
      "INSERT OR IGNORE INTO direct_requests ( id, idempotency_key_hash, guest_id, role_id, request_kind, status, created_at ) VALUES (?1, ?2, ?3, ?4, ?5, 'pending', ?6)"
    ) {
      const id = String(values[0]);
      const keyHash = String(values[1]);
      if (state.directRequests.has(id)) {
        return { meta: { changes: 0 } };
      }
      for (const row of state.directRequests.values()) {
        if (row.idempotency_key_hash === keyHash) {
          return { meta: { changes: 0 } };
        }
      }
      state.directRequests.set(id, {
        id,
        idempotency_key_hash: keyHash,
        guest_id: values[2] === null ? null : String(values[2]),
        role_id: values[3] === null ? null : String(values[3]),
        request_kind: String(values[4]),
        status: "pending",
        created_at: String(values[5]),
      });
      return { meta: { changes: 1 } };
    }

    if (sql === "UPDATE direct_requests SET status = ?1 WHERE id = ?2") {
      const row = state.directRequests.get(String(values[1]));
      if (!row) {
        return { meta: { changes: 0 } };
      }
      row.status = String(values[0]) as "sent" | "failed";
      return { meta: { changes: 1 } };
    }

    if (
      sql === "DELETE FROM direct_requests WHERE id = ?1 AND status = 'pending'"
    ) {
      const id = String(values[0]);
      const row = state.directRequests.get(id);
      if (!row || row.status !== "pending") {
        return { meta: { changes: 0 } };
      }
      state.directRequests.delete(id);
      return { meta: { changes: 1 } };
    }

    if (sql === "DELETE FROM usage_counters WHERE expires_at < ?1") {
      const cutoff = String(values[0]);
      let changes = 0;
      for (const [key, row] of state.usageCounters.entries()) {
        if (row.expires_at < cutoff) {
          state.usageCounters.delete(key);
          changes += 1;
        }
      }
      return { meta: { changes } };
    }

    if (sql === "DELETE FROM stripe_webhook_events WHERE processed_at < ?1") {
      const cutoff = String(values[0]);
      let changes = 0;
      for (const [key, row] of state.webhookEvents.entries()) {
        if (row.processed_at < cutoff) {
          state.webhookEvents.delete(key);
          changes += 1;
        }
      }
      return { meta: { changes } };
    }

    if (
      sql ===
      "INSERT OR IGNORE INTO tip_events ( stripe_session_id, guest_id, amount_jpy, role_id, cheer_tag, status, created_at ) VALUES (?1, ?2, ?3, ?4, ?5, 'completed', ?6)"
    ) {
      const sessionId = String(values[0]);
      if (state.tipEvents.has(sessionId)) {
        return { meta: { changes: 0 } };
      }
      state.tipEvents.set(sessionId, {
        stripe_session_id: sessionId,
        guest_id: values[1] === null ? null : String(values[1]),
        amount_jpy: Number(values[2]),
        role_id: values[3] === null ? null : String(values[3]),
        cheer_tag: String(values[4]),
        status: "completed",
        created_at: String(values[5]),
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "INSERT OR IGNORE INTO plus_passes ( stripe_session_id, guest_id, amount_jpy, expires_at, created_at ) VALUES (?1, ?2, ?3, ?4, ?5)"
    ) {
      const sessionId = String(values[0]);
      const guestId = String(values[1]);
      if (!state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      if (state.plusPasses.has(sessionId)) {
        return { meta: { changes: 0 } };
      }
      state.plusPasses.set(sessionId, {
        stripe_session_id: sessionId,
        guest_id: guestId,
        amount_jpy: Number(values[2]),
        expires_at: String(values[3]),
        created_at: String(values[4]),
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE guests SET plan_tier = 'plus', last_active_at = ?2 WHERE id = ?1"
    ) {
      const guest = state.guests.get(String(values[0]));
      if (!guest) {
        return { meta: { changes: 0 } };
      }
      guest.plan_tier = "plus";
      guest.last_active_at = String(values[1]);
      return { meta: { changes: 1 } };
    }

    if (sql === "DELETE FROM direct_requests WHERE created_at < ?1") {
      const cutoff = String(values[0]);
      let changes = 0;
      for (const [key, row] of state.directRequests.entries()) {
        if (row.created_at < cutoff) {
          state.directRequests.delete(key);
          changes += 1;
        }
      }
      return { meta: { changes } };
    }

    if (
      sql ===
      "INSERT INTO direct_tickets ( id, ticket_code_hash, stripe_session_id, guest_id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at ) VALUES (?1, ?2, NULL, ?3, ?4, ?5, ?6, NULL, 'pending_payment', ?7, NULL, NULL, ?8)"
    ) {
      const id = String(values[0]);
      const codeHash = String(values[1]);
      const guestId = values[2] === null ? null : String(values[2]);
      if (guestId !== null && !state.guests.has(guestId)) {
        throw new Error(`FOREIGN KEY constraint failed: guests(${guestId})`);
      }
      if (state.directTickets.has(id)) {
        throw new Error(`UNIQUE constraint failed: direct_tickets.id (${id})`);
      }
      for (const existing of state.directTickets.values()) {
        if (existing.ticket_code_hash === codeHash) {
          throw new Error(
            "UNIQUE constraint failed: direct_tickets.ticket_code_hash",
          );
        }
      }
      state.directTickets.set(id, {
        id,
        ticket_code_hash: codeHash,
        stripe_session_id: null,
        guest_id: guestId,
        topic: String(values[3]),
        reply_style: String(values[4]),
        question_text: String(values[5]),
        reply_text: null,
        status: "pending_payment",
        created_at: String(values[6]),
        paid_at: null,
        replied_at: null,
        expires_at: String(values[7]),
      });
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE direct_tickets SET stripe_session_id = ?1 WHERE id = ?2 AND status = 'pending_payment'"
    ) {
      const row = state.directTickets.get(String(values[1]));
      if (!row || row.status !== "pending_payment") {
        return { meta: { changes: 0 } };
      }
      row.stripe_session_id = String(values[0]);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE direct_tickets SET status = 'open', stripe_session_id = COALESCE(stripe_session_id, ?1), paid_at = ?2 WHERE id = ?3 AND status = 'pending_payment'"
    ) {
      const row = state.directTickets.get(String(values[2]));
      if (!row || row.status !== "pending_payment") {
        return { meta: { changes: 0 } };
      }
      row.status = "open";
      row.stripe_session_id = row.stripe_session_id ?? String(values[0]);
      row.paid_at = String(values[1]);
      return { meta: { changes: 1 } };
    }

    if (
      sql ===
      "UPDATE direct_tickets SET reply_text = ?1, status = 'replied', replied_at = ?2 WHERE id = ?3 AND status IN ('open', 'replied')"
    ) {
      const row = state.directTickets.get(String(values[2]));
      if (!row || (row.status !== "open" && row.status !== "replied")) {
        return { meta: { changes: 0 } };
      }
      row.reply_text = String(values[0]);
      row.status = "replied";
      row.replied_at = String(values[1]);
      return { meta: { changes: 1 } };
    }

    if (sql === "DELETE FROM direct_tickets WHERE expires_at < ?1") {
      const cutoff = String(values[0]);
      let changes = 0;
      for (const [key, row] of state.directTickets.entries()) {
        if (row.expires_at < cutoff) {
          state.directTickets.delete(key);
          changes += 1;
        }
      }
      return { meta: { changes } };
    }

    throw new Error(`Unsupported D1 test double run() SQL: ${sql}`);
  };

  const makeStatement = (
    query: string,
    boundValues: readonly unknown[] = [],
  ): D1PreparedStatementLike => ({
    bind(...values: readonly unknown[]) {
      return makeStatement(query, values);
    },
    async first<T>() {
      return executeFirst<T>(query, boundValues);
    },
    async all<T>() {
      return executeAll<T>(query, boundValues);
    },
    async run() {
      return executeRun(query, boundValues);
    },
  });

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch(statements) {
      const snapshot = cloneState(state);
      try {
        const results = [];
        for (const stmt of statements) {
          results.push(await stmt.run());
        }
        return results;
      } catch (err) {
        state = snapshot;
        throw err;
      }
    },
  };
}
