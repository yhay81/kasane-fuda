CREATE TABLE trade_cards (
  id TEXT PRIMARY KEY NOT NULL,
  owner_token_hash TEXT NOT NULL,
  creator_session_id TEXT NOT NULL,
  collection_name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  give_items_json TEXT NOT NULL,
  want_items_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'closed', 'hidden')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX trade_cards_creator_day_idx
  ON trade_cards (creator_session_id, created_at);

CREATE INDEX trade_cards_expiry_idx
  ON trade_cards (status, expires_at);

CREATE TABLE reports (
  card_id TEXT NOT NULL,
  reporter_session_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('contact', 'unsafe', 'spam')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (card_id, reporter_session_id),
  FOREIGN KEY (card_id) REFERENCES trade_cards (id) ON DELETE CASCADE
);

CREATE INDEX reports_created_idx ON reports (created_at);

CREATE TABLE product_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  name TEXT NOT NULL,
  card_id TEXT NOT NULL DEFAULT '',
  occurred_on TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX product_events_day_idx
  ON product_events (occurred_on, name);

CREATE INDEX product_events_session_idx
  ON product_events (session_id, created_at);
