ALTER TABLE students ADD COLUMN email TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE students ADD COLUMN google_sub TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE students ADD COLUMN google_picture TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '');
