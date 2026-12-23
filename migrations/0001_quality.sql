CREATE TABLE IF NOT EXISTS quality_candidates (
  hash TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  protocol TEXT NOT NULL,
  source TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  security TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'candidate',
  next_check_at INTEGER NOT NULL DEFAULT 0,
  claim_until INTEGER NOT NULL DEFAULT 0,
  last_checked_at INTEGER NOT NULL DEFAULT 0,
  last_success_at INTEGER NOT NULL DEFAULT 0,
  singbox_state TEXT NOT NULL DEFAULT 'unknown',
  xray_state TEXT NOT NULL DEFAULT 'unknown',
  singbox_passes INTEGER NOT NULL DEFAULT 0,
  xray_passes INTEGER NOT NULL DEFAULT 0,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  total_checks INTEGER NOT NULL DEFAULT 0,
  last_latency_ms INTEGER,
  last_reason TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS quality_due_idx ON quality_candidates(status, next_check_at, claim_until, created_at);
CREATE INDEX IF NOT EXISTS quality_active_idx ON quality_candidates(status, last_success_at DESC);
