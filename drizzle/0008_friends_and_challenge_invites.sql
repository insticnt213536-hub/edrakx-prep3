CREATE TABLE friendships (id INTEGER PRIMARY KEY AUTOINCREMENT, requester_id INTEGER NOT NULL, addressee_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE challenge_invites (id INTEGER PRIMARY KEY AUTOINCREMENT, challenge_id INTEGER NOT NULL, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
