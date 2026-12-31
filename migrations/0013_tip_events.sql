-- Zero-PII ledger for one-time voluntary tipping (応援チップ).
-- Card details, payer name, email, and free-text messages are NEVER stored in D1.

CREATE TABLE IF NOT EXISTS tip_events (
  stripe_session_id TEXT PRIMARY KEY,
  guest_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
  amount_jpy INTEGER NOT NULL CHECK (amount_jpy > 0),
  role_id TEXT CHECK (role_id IS NULL OR role_id IN (
    'running-coach', 'whyly-tutor', 'automation-engineer', 'life-counselor'
  )),
  cheer_tag TEXT NOT NULL CHECK (cheer_tag IN (
    'none', 'helpful_menu', 'keep_going', 'thank_you'
  )),
  status TEXT NOT NULL CHECK (status IN ('completed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tip_events_created
  ON tip_events (created_at DESC);
