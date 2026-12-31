-- Forward-only migration: in-app paid direct consultation tickets (1-on-1 Q&A, ¥100 one-time).
-- Zero email/name/card PII is stored. Rows are physically deleted after 30 days by the daily cron.

CREATE TABLE IF NOT EXISTS direct_tickets (
  id TEXT PRIMARY KEY,
  ticket_code_hash TEXT NOT NULL UNIQUE,
  stripe_session_id TEXT UNIQUE,
  guest_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
  topic TEXT NOT NULL CHECK (topic IN ('running', 'study', 'automation', 'other')),
  reply_style TEXT NOT NULL CHECK (reply_style IN ('quick_conclusion', 'step_by_step', 'gentle_thoughts')),
  question_text TEXT NOT NULL,
  reply_text TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending_payment', 'open', 'replied', 'closed', 'refunded')),
  created_at TEXT NOT NULL,
  paid_at TEXT,
  replied_at TEXT,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_direct_tickets_guest_created
  ON direct_tickets (guest_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_direct_tickets_status_created
  ON direct_tickets (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_direct_tickets_expires
  ON direct_tickets (expires_at);
