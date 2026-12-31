import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

export const students = sqliteTable("students", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passHash: text("pass_hash").notNull(),
  salt: text("salt").notNull(),
  recoveryHash: text("recovery_hash").notNull(),
  avatar: text("avatar").notNull().default("bird"),
  email: text("email").notNull().default(""),
  googleSub: text("google_sub").notNull().default(""),
  googlePicture: text("google_picture").notNull().default(""),
  avatarBlobKey: text("avatar_blob_key").notNull().default(""),
  plan: text("plan").notNull().default("FREE"),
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

export const challenges = sqliteTable("challenges", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  creatorId: integer("creator_id").notNull(),
  subject: text("subject").notNull(),
  modelIndex: integer("model_index").notNull(),
  bonusAwarded: integer("bonus_awarded").notNull().default(0),
  maxPlayers: integer("max_players").notNull().default(2),
  timeLimitMinutes: integer("time_limit_minutes").notNull().default(0),
  createdAt: ts("created_at"),
});

export const challengeParticipants = sqliteTable("challenge_participants", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  challengeId: integer("challenge_id").notNull(),
  studentId: integer("student_id").notNull(),
  total: integer("total").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  scorePct: integer("score_pct").notNull().default(0),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  joinedAt: ts("joined_at"),
});

export const academyProgress = sqliteTable("academy_progress", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  courseKey: text("course_key").notNull(),
  lessonKey: text("lesson_key").notNull(),
  createdAt: ts("created_at"),
});

export const academyCertificates = sqliteTable("academy_certificates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  courseKey: text("course_key").notNull(),
  courseTitle: text("course_title").notNull(),
  code: text("code").notNull(),
  createdAt: ts("created_at"),
});

export const focusSessions = sqliteTable("focus_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  goal: text("goal").notNull().default(""),
  minutes: integer("minutes").notNull().default(0),
  plannedMinutes: integer("planned_minutes").notNull().default(0),
  startedAtMs: integer("started_at_ms").notNull().default(0),
  logged: integer("logged").notNull().default(1),
  createdAt: ts("created_at"),
});

/* دفتر النقاط: كل منح XP بيتسجل هنا مرة واحدة بس لكل مصدر ومرجع،
   فالتكرار أو الطلبات المتوازية ما تقدرش تمنح النقاط مرتين. */
export const xpLedger = sqliteTable("xp_ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  source: text("source").notNull(),
  ref: text("ref").notNull(),
  points: integer("points").notNull(),
  createdAt: ts("created_at"),
}, (t) => [uniqueIndex("xp_ledger_unique").on(t.studentId, t.source, t.ref)]);

/* امتحان AI مولّد: الأسئلة وإجاباتها الصحيحة محفوظة على السيرفر،
   والتسليم بيتصحح منها مش من أرقام جاية من العميل. */
export const aiExams = sqliteTable("ai_exams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  subject: text("subject").notNull().default(""),
  topic: text("topic").notNull().default(""),
  questions: text("questions").notNull(),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  createdAt: ts("created_at"),
});

export const studentSettings = sqliteTable("student_settings", {
  studentId: integer("student_id").primaryKey(),
  fontScale: integer("font_scale").notNull().default(100),
  lang: text("lang").notNull().default("ar"),
  term: integer("term").notNull().default(1),
  notifStudy: integer("notif_study").notNull().default(1),
  notifExam: integer("notif_exam").notNull().default(1),
  notifWeekly: integer("notif_weekly").notNull().default(1),
  notifContent: integer("notif_content").notNull().default(1),
});

export const cheatPenalties = sqliteTable("cheat_penalties", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  kind: text("kind").notNull(),
  detail: text("detail").notNull().default(""),
  context: text("context").notNull().default(""),
  points: integer("points").notNull().default(0),
  createdAt: ts("created_at"),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull().default("برمجة"),
  description: text("description").notNull().default(""),
  link: text("link").notNull().default(""),
  status: text("status").notNull().default("قيد التنفيذ"),
  createdAt: ts("created_at"),
});

export const projectLikes = sqliteTable("project_likes", {
  projectId: integer("project_id").notNull(),
  studentId: integer("student_id").notNull(),
});

export const communityPosts = sqliteTable("community_posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  category: text("category").notNull().default("عام"),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  createdAt: ts("created_at"),
});

export const communityAnswers = sqliteTable("community_answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  postId: integer("post_id").notNull(),
  studentId: integer("student_id").notNull(),
  body: text("body").notNull(),
  createdAt: ts("created_at"),
});

export const creatorSubmissions = sqliteTable("creator_submissions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull().default("عام"),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: ts("created_at"),
});

export const friendships = sqliteTable("friendships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requesterId: integer("requester_id").notNull(),
  addresseeId: integer("addressee_id").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: ts("created_at"),
});

export const challengeInvites = sqliteTable("challenge_invites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  challengeId: integer("challenge_id").notNull(),
  fromId: integer("from_id").notNull(),
  toId: integer("to_id").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: ts("created_at"),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

/* باسورد لوحة تحكم الإدارة: صف واحد بس (id=1)، والباسورد نفسه مش بيتحفظ —
   ملح + بصمة PBKDF2 بس، مع عدّاد محاولات غلط وقفل مؤقت بعد تكرارها. */
export const adminCredentials = sqliteTable("admin_credentials", {
  id: integer("id").primaryKey(),
  salt: text("salt").notNull(),
  passHash: text("pass_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: integer("locked_until").notNull().default(0),
  updatedAt: ts("updated_at"),
});

/* جلسة إدارة مفتوحة بالباسورد: بيتحفظ هاش الرمز بس، مش الرمز نفسه. */
export const adminSessions = sqliteTable("admin_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  expiresAt: integer("expires_at").notNull(),
  createdAt: ts("created_at"),
});


export const teacherPrefs = sqliteTable("teacher_prefs", {
  studentId: integer("student_id").primaryKey(),
  teacherName: text("teacher_name").notNull().default("MAARIFA ONE"),
  specialist: text("specialist").notNull().default("auto"),
  dialect: text("dialect").notNull().default("مصري"),
  explainStyle: text("explain_style").notNull().default("خطوة بخطوة بأمثلة"),
  speed: text("speed").notNull().default("متوسطة"),
  difficulty: text("difficulty").notNull().default("حسب مستواي"),
  personality: text("personality").notNull().default("مشجع وصبور"),
  visual: text("visual").notNull().default("أمثلة وجداول عند الحاجة"),
  voiceRate: integer("voice_rate").notNull().default(100),
});

export const aiCourses = sqliteTable("ai_courses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  studentId: integer("student_id").notNull(),
  title: text("title").notNull(),
  subject: text("subject").notNull().default(""),
  level: text("level").notNull().default(""),
  goal: text("goal").notNull().default(""),
  body: text("body").notNull(),
  createdAt: ts("created_at"),
});
