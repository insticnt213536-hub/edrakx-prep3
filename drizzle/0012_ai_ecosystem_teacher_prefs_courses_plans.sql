ALTER TABLE students ADD COLUMN plan TEXT NOT NULL DEFAULT 'FREE';
--> statement-breakpoint
CREATE TABLE teacher_prefs (
  student_id INTEGER PRIMARY KEY,
  teacher_name TEXT NOT NULL DEFAULT 'MAARIFA ONE',
  specialist TEXT NOT NULL DEFAULT 'auto',
  dialect TEXT NOT NULL DEFAULT 'مصري',
  explain_style TEXT NOT NULL DEFAULT 'خطوة بخطوة بأمثلة',
  speed TEXT NOT NULL DEFAULT 'متوسطة',
  difficulty TEXT NOT NULL DEFAULT 'حسب مستواي',
  personality TEXT NOT NULL DEFAULT 'مشجع وصبور',
  visual TEXT NOT NULL DEFAULT 'أمثلة وجداول عند الحاجة',
  voice_rate INTEGER NOT NULL DEFAULT 100
);
--> statement-breakpoint
CREATE TABLE ai_courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
