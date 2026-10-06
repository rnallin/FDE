CREATE TABLE IF NOT EXISTS tickets (
  ticket_id TEXT PRIMARY KEY,
  channel TEXT,
  subject TEXT,
  body TEXT,
  category TEXT,
  priority TEXT,
  requires_approval INTEGER,
  confidence REAL,
  approval_status TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
