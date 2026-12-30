ALTER TABLE challenges ADD COLUMN max_players INTEGER NOT NULL DEFAULT 2;
--> statement-breakpoint
ALTER TABLE challenges ADD COLUMN time_limit_minutes INTEGER NOT NULL DEFAULT 0;
