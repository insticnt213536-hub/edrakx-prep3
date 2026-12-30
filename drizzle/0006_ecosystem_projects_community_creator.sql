CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'برمجة', description TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'قيد التنفيذ', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE project_likes (project_id INTEGER NOT NULL, student_id INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE community_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, category TEXT NOT NULL DEFAULT 'عام', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE community_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL, student_id INTEGER NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE creator_submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'عام', body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
