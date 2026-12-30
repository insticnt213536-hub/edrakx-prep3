CREATE TABLE challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  creator_id INTEGER NOT NULL,
  subject TEXT NOT NULL,
  model_index INTEGER NOT NULL,
  bonus_awarded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE challenge_participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenge_id INTEGER NOT NULL,
  student_id INTEGER NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  score_pct INTEGER NOT NULL DEFAULT 0,
  finished_at INTEGER,
  joined_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX challenge_participants_unique
  ON challenge_participants (challenge_id, student_id);
