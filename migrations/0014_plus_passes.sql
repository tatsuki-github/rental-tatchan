-- Zero-PII ledger for one-time 30-day Plus pass purchases (買い切り・自動更新なし).
-- Card details, payer name, and billing email remain exclusively inside Stripe.

CREATE TABLE IF NOT EXISTS plus_passes (
  stripe_session_id TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  amount_jpy INTEGER NOT NULL CHECK (amount_jpy > 0),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_plus_passes_guest_expires
  ON plus_passes (guest_id, expires_at DESC);
