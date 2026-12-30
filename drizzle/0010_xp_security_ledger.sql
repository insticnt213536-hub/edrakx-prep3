CREATE TABLE xp_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  points INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (student_id, source, ref)
);
--> statement-breakpoint
CREATE TABLE ai_exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  questions TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  submitted_at INTEGER
);
--> statement-breakpoint
ALTER TABLE focus_sessions ADD COLUMN planned_minutes INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE focus_sessions ADD COLUMN started_at_ms INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE focus_sessions ADD COLUMN logged INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'lesson', lesson_key, 10, CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM lesson_progress;
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'academy', course_key || ':' || lesson_key, 15,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM academy_progress;
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'certificate', course_key, 100,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM academy_certificates;
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'daily', ref, xp_earned,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM attempts WHERE kind = 'daily';
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'task', 'task:' || id, 5,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM tasks WHERE done = 1;
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'model',
    'model:' || subject || ':' || ref || ':mcq:' || correct, 0,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM attempts WHERE kind IN ('model', 'challenge');
--> statement-breakpoint
INSERT OR IGNORE INTO xp_ledger (student_id, source, ref, points, created_at)
  SELECT student_id, 'model',
    'model:' || subject || ':' || ref || ':bonus', 20,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM attempts WHERE kind IN ('model', 'challenge');
