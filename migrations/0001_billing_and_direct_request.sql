-- Zero-PII initial schema for billing, device sync, daily AI quotas, and direct request idempotency.
-- Card details, billing email/address remain exclusively inside Stripe.
-- Requester name, email, and message bodies are NEVER stored in D1.

CREATE TABLE IF NOT EXISTS guests (
  id TEXT PRIMARY KEY,
  anonymous_token_hash TEXT UNIQUE,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'plus')),
  created_at TEXT NOT NULL,
  last_active_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS guest_device_tokens (
  token_hash TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  last_active_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guest_device_tokens_guest
  ON guest_device_tokens (guest_id);

CREATE TABLE IF NOT EXISTS guest_sync_codes (
  guest_id TEXT PRIMARY KEY REFERENCES guests(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS stripe_customers (
  guest_id TEXT PRIMARY KEY REFERENCES guests(id) ON DELETE CASCADE,
  stripe_customer_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stripe_subscriptions (
  stripe_subscription_id TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  stripe_customer_id TEXT NOT NULL,
  price_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN (
    'active', 'trialing', 'past_due', 'canceled', 'unpaid',
    'incomplete', 'incomplete_expired', 'paused'
  )),
  current_period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
  tos_accepted_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stripe_subscriptions_guest
  ON stripe_subscriptions (guest_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_counters (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_usage_counters_expires
  ON usage_counters (expires_at);

CREATE TABLE IF NOT EXISTS direct_requests (
  id TEXT PRIMARY KEY,
  idempotency_key_hash TEXT NOT NULL UNIQUE,
  guest_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
  role_id TEXT CHECK (role_id IS NULL OR role_id IN (
    'running-coach', 'whyly-tutor', 'automation-engineer', 'life-counselor'
  )),
  request_kind TEXT NOT NULL CHECK (request_kind IN (
    'coaching', 'tutoring', 'automation', 'life_talk', 'general', 'legal_disclosure'
  )),
  status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_direct_requests_created
  ON direct_requests (created_at DESC);
