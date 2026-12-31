import {
  DIRECT_TICKET_TTL_DAYS,
  type DirectTicketAdminDto,
  type DirectTicketPublicDto,
  type DirectTicketReplyStyle,
  type DirectTicketStatus,
  type DirectTicketTopic,
} from "../shared/direct-ticket.ts";
import type { D1DatabaseLike } from "./billing-repository.ts";

interface DirectTicketRow {
  readonly id: string;
  readonly ticket_code_hash?: string;
  readonly stripe_session_id?: string | null;
  readonly guest_id?: string | null;
  readonly topic: DirectTicketTopic;
  readonly reply_style: DirectTicketReplyStyle;
  readonly question_text: string;
  readonly reply_text: string | null;
  readonly status: DirectTicketStatus;
  readonly created_at: string;
  readonly paid_at: string | null;
  readonly replied_at: string | null;
  readonly expires_at: string;
}

function toPublicDto(row: DirectTicketRow): DirectTicketPublicDto {
  return {
    id: row.id,
    topic: row.topic,
    replyStyle: row.reply_style,
    questionText: row.question_text,
    replyText: row.reply_text,
    status: row.status,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    repliedAt: row.replied_at,
    expiresAt: row.expires_at,
  };
}

function toAdminDto(row: DirectTicketRow): DirectTicketAdminDto {
  return {
    ...toPublicDto(row),
    guestBound: Boolean(row.guest_id),
  };
}

export async function createPendingDirectTicket(
  db: D1DatabaseLike,
  params: {
    readonly id: string;
    readonly ticketCodeHash: string;
    readonly guestId: string | null;
    readonly topic: DirectTicketTopic;
    readonly replyStyle: DirectTicketReplyStyle;
    readonly questionText: string;
    readonly now?: Date;
  },
): Promise<{ readonly id: string; readonly expiresAt: string }> {
  const now = params.now ?? new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(
    now.getTime() + DIRECT_TICKET_TTL_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  await db
    .prepare(
      `INSERT INTO direct_tickets (
        id, ticket_code_hash, stripe_session_id, guest_id, topic, reply_style,
        question_text, reply_text, status, created_at, paid_at, replied_at, expires_at
      ) VALUES (?1, ?2, NULL, ?3, ?4, ?5, ?6, NULL, 'pending_payment', ?7, NULL, NULL, ?8)`,
    )
    .bind(
      params.id,
      params.ticketCodeHash,
      params.guestId,
      params.topic,
      params.replyStyle,
      params.questionText,
      createdAt,
      expiresAt,
    )
    .run();

  return { id: params.id, expiresAt };
}

export async function attachStripeSessionToTicket(
  db: D1DatabaseLike,
  ticketId: string,
  stripeSessionId: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE direct_tickets
       SET stripe_session_id = ?1
       WHERE id = ?2 AND status = 'pending_payment'`,
    )
    .bind(stripeSessionId, ticketId)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function markDirectTicketPaid(
  db: D1DatabaseLike,
  params: {
    readonly ticketId: string;
    readonly stripeSessionId: string;
    readonly paidAtIso?: string;
  },
): Promise<boolean> {
  const paidAt = params.paidAtIso ?? new Date().toISOString();
  const result = await db
    .prepare(
      `UPDATE direct_tickets
       SET status = 'open',
           stripe_session_id = COALESCE(stripe_session_id, ?1),
           paid_at = ?2
       WHERE id = ?3 AND status = 'pending_payment'`,
    )
    .bind(params.stripeSessionId, paidAt, params.ticketId)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function listTicketsForGuest(
  db: D1DatabaseLike,
  guestId: string,
  limit = 20,
): Promise<readonly DirectTicketPublicDto[]> {
  const stmt = db
    .prepare(
      `SELECT id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at
       FROM direct_tickets
       WHERE guest_id = ?1 AND status != 'pending_payment'
       ORDER BY created_at DESC
       LIMIT ?2`,
    )
    .bind(guestId, Math.max(1, Math.min(50, limit)));
  if (typeof stmt.all !== "function") {
    return [];
  }
  const result = await stmt.all<DirectTicketRow>();
  return (result.results ?? []).map(toPublicDto);
}

export async function findTicketByCodeHash(
  db: D1DatabaseLike,
  ticketCodeHash: string,
): Promise<DirectTicketPublicDto | null> {
  const row = await db
    .prepare(
      `SELECT id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at
       FROM direct_tickets
       WHERE ticket_code_hash = ?1`,
    )
    .bind(ticketCodeHash)
    .first<DirectTicketRow>();
  return row ? toPublicDto(row) : null;
}

export async function listTicketsForAdmin(
  db: D1DatabaseLike,
  limit = 100,
): Promise<readonly DirectTicketAdminDto[]> {
  const stmt = db
    .prepare(
      `SELECT id, guest_id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at
       FROM direct_tickets
       WHERE status != 'pending_payment'
       ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'replied' THEN 1 WHEN 'closed' THEN 2 WHEN 'refunded' THEN 3 ELSE 4 END ASC, created_at DESC
       LIMIT ?1`,
    )
    .bind(Math.max(1, Math.min(200, limit)));
  if (typeof stmt.all !== "function") {
    return [];
  }
  const result = await stmt.all<DirectTicketRow>();
  return (result.results ?? []).map(toAdminDto);
}

export async function saveAdminReplyToTicket(
  db: D1DatabaseLike,
  params: {
    readonly ticketId: string;
    readonly replyText: string;
    readonly repliedAtIso?: string;
  },
): Promise<DirectTicketAdminDto | null> {
  const repliedAt = params.repliedAtIso ?? new Date().toISOString();
  const updateResult = await db
    .prepare(
      `UPDATE direct_tickets
       SET reply_text = ?1,
           status = 'replied',
           replied_at = ?2
       WHERE id = ?3 AND status IN ('open', 'replied')`,
    )
    .bind(params.replyText, repliedAt, params.ticketId)
    .run();
  if ((updateResult.meta?.changes ?? 0) === 0) {
    return null;
  }
  const updated = await db
    .prepare(
      `SELECT id, guest_id, topic, reply_style, question_text, reply_text, status, created_at, paid_at, replied_at, expires_at
       FROM direct_tickets
       WHERE id = ?1`,
    )
    .bind(params.ticketId)
    .first<DirectTicketRow>();
  return updated ? toAdminDto(updated) : null;
}

export async function cleanupExpiredDirectTickets(
  db: D1DatabaseLike,
  nowMs: number = Date.now(),
): Promise<number> {
  const nowIso = new Date(nowMs).toISOString();
  const result = await db
    .prepare("DELETE FROM direct_tickets WHERE expires_at < ?1")
    .bind(nowIso)
    .run();
  return result.meta?.changes ?? 0;
}
