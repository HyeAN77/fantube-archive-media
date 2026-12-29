CREATE TABLE IF NOT EXISTS quiz_rankings (
  nickname_key TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
