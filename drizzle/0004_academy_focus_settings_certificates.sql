CREATE TABLE academy_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  course_key TEXT NOT NULL,
  lesson_key TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX academy_progress_unique ON academy_progress (student_id, course_key, lesson_key);
--> statement-breakpoint
CREATE TABLE academy_certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  course_key TEXT NOT NULL,
  course_title TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX academy_certificates_unique ON academy_certificates (student_id, course_key);
--> statement-breakpoint
CREATE TABLE focus_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  goal TEXT NOT NULL DEFAULT '',
  minutes INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE student_settings (
  student_id INTEGER PRIMARY KEY,
  font_scale INTEGER NOT NULL DEFAULT 100,
  lang TEXT NOT NULL DEFAULT 'ar',
  term INTEGER NOT NULL DEFAULT 1,
  notif_study INTEGER NOT NULL DEFAULT 1,
  notif_exam INTEGER NOT NULL DEFAULT 1,
  notif_weekly INTEGER NOT NULL DEFAULT 1,
  notif_content INTEGER NOT NULL DEFAULT 1
);
