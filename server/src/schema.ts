import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

export const students = sqliteTable("students", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passHash: text("pass_hash").notNull(),
  salt: text("salt").notNull(),
  recoveryHash: text("recovery_hash").notNull(),
  avatar: text("avatar").notNull().default("🦉"),
  academicYear: text("academic_year").notNull().default("2026/2027"),
  xp: integer("xp").notNull().default(0),
  streak: integer("streak").notNull().default(0),
  lastActiveDate: text("last_active_date").notNull().default(""),
  leaderboardOptIn: integer("leaderboard_opt_in").notNull().default(0),
  createdAt: ts("created_at"),
});

export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  studentId: integer("student_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  kind: text("kind").notNull(),
  subject: text("subject").notNull().default(""),
  ref: text("ref").notNull().default(""),
  title: text("title").notNull().default(""),
  total: integer("total").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  scorePct: integer("score_pct").notNull().default(0),
  xpEarned: integer("xp_earned").notNull().default(0),
  createdAt: ts("created_at"),
});

export const mistakes = sqliteTable("mistakes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  subject: text("subject").notNull().default(""),
  ref: text("ref").notNull().default(""),
  question: text("question").notNull(),
  correctAnswer: text("correct_answer").notNull().default(""),
  myAnswer: text("my_answer").notNull().default(""),
  resolved: integer("resolved").notNull().default(0),
  createdAt: ts("created_at"),
});

export const lessonProgress = sqliteTable("lesson_progress", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  lessonKey: text("lesson_key").notNull(),
  status: text("status").notNull().default("done"),
  updatedAt: ts("updated_at"),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  title: text("title").notNull(),
  subject: text("subject").notNull().default(""),
  date: text("date").notNull(),
  done: integer("done").notNull().default(0),
  createdAt: ts("created_at"),
});

export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  subject: text("subject").notNull().default(""),
  createdAt: ts("created_at"),
});

export const bookmarks = sqliteTable("bookmarks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  kind: text("kind").notNull(),
  ref: text("ref").notNull(),
  title: text("title").notNull(),
  createdAt: ts("created_at"),
});

export const flashcards = sqliteTable("flashcards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  front: text("front").notNull(),
  back: text("back").notNull(),
  subject: text("subject").notNull().default(""),
  box: integer("box").notNull().default(1),
  dueDate: text("due_date").notNull(),
  createdAt: ts("created_at"),
});

export const aiMessages = sqliteTable("ai_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  role: text("role").notNull(),
  mode: text("mode").notNull().default("teacher"),
  body: text("body").notNull(),
  createdAt: ts("created_at"),
});

export const aiUsage = sqliteTable("ai_usage", {
  studentId: integer("student_id").notNull(),
  date: text("date").notNull(),
  count: integer("count").notNull().default(0),
});

export const files = sqliteTable("files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  name: text("name").notNull(),
  blobKey: text("blob_key").notNull(),
  mime: text("mime").notNull().default(""),
  size: integer("size").notNull().default(0),
  createdAt: ts("created_at"),
});

export const announcements = sqliteTable("announcements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  createdAt: ts("created_at"),
});

export const customLessons = sqliteTable("custom_lessons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subject: text("subject").notNull(),
  term: integer("term").notNull().default(1),
  unit: text("unit").notNull().default(""),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  createdAt: ts("created_at"),
});
