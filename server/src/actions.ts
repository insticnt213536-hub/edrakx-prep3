import { defineAction, z, type ActionsModule, type Ctx } from "./sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { CURRICULUM, EXAM_SCHEDULE, FORMULAS } from "./curriculum";
import modelsDataRaw from "./models-data.json";

/* ---------- النماذج الاسترشادية الرسمية (بيانات طريق النجاح الموثقة) ---------- */
type ModelItem =
  | { type: "section"; title: string }
  | { type: "question"; num: string; text: string; options: string[] | null; correct: number; answer: string; needsImage: boolean };

interface ModelsData {
  subjects: { id: string; name: string; count: number; ready: number; dir: string }[];
  models: Record<string, unknown[][][]>;
}
const MODELS = modelsDataRaw as ModelsData;

function normalizeModel(subject: string, index: number): ModelItem[] {
  const list = MODELS.models[subject] ?? [];
  const raw = list[index] ?? [];
  const out: ModelItem[] = [];
  for (const it of raw) {
    if (!Array.isArray(it)) continue;
    if (it[0] === "s") out.push({ type: "section", title: String(it[1] ?? "") });
    else if (it[0] === "q") {
      out.push({
        type: "question",
        num: String(it[1] ?? ""),
        text: String(it[2] ?? ""),
        options: Array.isArray(it[3]) ? (it[3] as unknown[]).map(String) : null,
        correct: typeof it[4] === "number" ? it[4] : -1,
        answer: String(it[5] ?? ""),
        needsImage: it[6] === 1,
      });
    }
  }
  return out;
}

const SUBJECT_META: Record<string, { icon: string; color: string; added: boolean }> = {
  arabic: { icon: "📖", color: "#2563eb", added: true },
  english: { icon: "🔤", color: "#0891b2", added: true },
  math: { icon: "📐", color: "#7c3aed", added: true },
  mathen: { icon: "📐", color: "#7c3aed", added: true },
  science: { icon: "🔬", color: "#059669", added: true },
  scienceen: { icon: "🔬", color: "#059669", added: true },
  social: { icon: "🌍", color: "#d97706", added: true },
  religion: { icon: "🕌", color: "#16a34a", added: false },
  tech: { icon: "💻", color: "#0ea5e9", added: false },
  ict: { icon: "💻", color: "#0ea5e9", added: false },
  art: { icon: "🎨", color: "#db2777", added: false },
};

function subjectStats() {
  return MODELS.subjects.map((s) => {
    const models = MODELS.models[s.id] ?? [];
    let questions = 0, mcq = 0;
    for (const m of models) for (const it of m) {
      if (Array.isArray(it) && it[0] === "q") { questions++; if (Array.isArray(it[3])) mcq++; }
    }
    const meta = SUBJECT_META[s.id] ?? { icon: "📚", color: "#2563eb", added: true };
    return { id: s.id, name: s.name, dir: s.dir, models: models.length, questions, mcq, written: questions - mcq, ...meta };
  });
}

/* ---------- أدوات ---------- */
const todayCairo = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const rand = (n = 24) =>
  [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");

type Student = typeof schema.students.$inferSelect;

async function authStudent(ctx: Ctx, token: string | undefined): Promise<Student> {
  if (!token) throw new Error("سجّل دخولك الأول عشان تكمل.");
  const db = ctx.db<typeof schema>();
  const [sess] = await db.select().from(schema.sessions).where(eq(schema.sessions.token, token));
  if (!sess || sess.expiresAt < Date.now()) throw new Error("انتهت الجلسة، سجّل دخولك تاني.");
  const [student] = await db.select().from(schema.students).where(eq(schema.students.id, sess.studentId));
  if (!student) throw new Error("الحساب مش موجود.");
  return student;
}

async function touchStreak(ctx: Ctx, student: Student): Promise<Student> {
  const today = todayCairo();
  if (student.lastActiveDate === today) return student;
  const yesterday = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" })
    .format(new Date(Date.now() - 86400000));
  const streak = student.lastActiveDate === yesterday ? student.streak + 1 : 1;
  const db = ctx.db<typeof schema>();
  await db.update(schema.students)
    .set({ streak, lastActiveDate: today })
    .where(eq(schema.students.id, student.id));
  return { ...student, streak, lastActiveDate: today };
}

async function addXp(ctx: Ctx, studentId: number, xp: number) {
  if (xp <= 0) return;
  const db = ctx.db<typeof schema>();
  const [s] = await db.select().from(schema.students).where(eq(schema.students.id, studentId));
  if (s) await db.update(schema.students).set({ xp: s.xp + xp }).where(eq(schema.students.id, studentId));
}

const levelOf = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1;

function publicStudent(s: Student) {
  return {
    id: s.id, username: s.username, displayName: s.displayName, avatar: s.avatar,
    academicYear: s.academicYear, xp: s.xp, level: levelOf(s.xp), streak: s.streak,
    leaderboardOptIn: s.leaderboardOptIn === 1,
  };
}

const AI_DAILY_LIMIT = 40;
async function checkAiLimit(ctx: Ctx, studentId: number) {
  const db = ctx.db<typeof schema>();
  const today = todayCairo();
  const [row] = await db.select().from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.studentId, studentId), eq(schema.aiUsage.date, today)));
  const count = row?.count ?? 0;
  if (count >= AI_DAILY_LIMIT)
    throw new Error(`وصلت لحد استخدام Edrak AI النهاردة (${AI_DAILY_LIMIT} مرة). ارجع بكرة، أو كمّل حل النماذج.`);
  if (row) await db.update(schema.aiUsage).set({ count: count + 1 })
    .where(and(eq(schema.aiUsage.studentId, studentId), eq(schema.aiUsage.date, today)));
  else await db.insert(schema.aiUsage).values({ studentId, date: today, count: 1 });
  return AI_DAILY_LIMIT - count - 1;
}

const tokenArg = z.string().max(200).optional();
const studentSchema = z.object({
  id: z.number(), username: z.string(), displayName: z.string(), avatar: z.string(),
  academicYear: z.string(), xp: z.number(), level: z.number(), streak: z.number(),
  leaderboardOptIn: z.boolean(),
});

/* تحدي اليوم: سؤال اختيار من متعدد حقيقي من النماذج الرسمية، يتغير كل يوم */
function dailyChallenge() {
  const basics = ["arabic", "english", "math", "science", "social"];
  const day = Math.floor(Date.now() / 86400000);
  const subject = basics[day % basics.length] ?? "science";
  const models = MODELS.models[subject] ?? [];
  const mcqs: { model: number; item: ModelItem }[] = [];
  models.forEach((_, mi) => {
    for (const it of normalizeModel(subject, mi))
      if (it.type === "question" && it.options && it.correct >= 0 && !it.needsImage)
        mcqs.push({ model: mi, item: it });
  });
  const pick = mcqs[(day * 7) % Math.max(mcqs.length, 1)];
  const subjectName = MODELS.subjects.find((s) => s.id === subject)?.name ?? subject;
  if (!pick || pick.item.type !== "question") return null;
  return {
    date: todayCairo(), subject, subjectName, modelIndex: pick.model,
    num: pick.item.num, text: pick.item.text, options: pick.item.options ?? [],
    correct: pick.item.correct, answer: pick.item.answer,
  };
}

const searchResultSchema = z.object({
  content: z.object({
    results: z.array(z.object({
      title: z.string(),
      url: z.string().nullable().optional(),
      source: z.string().nullable().optional(),
      snippet: z.string().nullable().optional(),
    })).default([]),
  }).nullable().optional(),
});
function parseSearch(res: unknown, snippetLen: number) {
  const parsed = searchResultSchema.safeParse(res);
  const results = parsed.success ? (parsed.data.content?.results ?? []) : [];
  return results.filter((r) => r.url).slice(0, 10).map((r) => ({
    title: r.title, url: r.url ?? "", source: r.source ?? "",
    snippet: (r.snippet ?? "").slice(0, snippetLen),
  }));
}

export const Actions = {
  /* ---------- البداية ولوحة الطالب ---------- */
  getBootstrap: defineAction({
    description: "بيانات بداية المنصة: المواد والنماذج الرسمية وعدّاداتها الحقيقية، جدول الامتحانات، الإعلانات، وتحدي اليوم، وبيانات الطالب إن كان مسجلًا.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      subjects: z.array(z.object({
        id: z.string(), name: z.string(), dir: z.string(), models: z.number(),
        questions: z.number(), mcq: z.number(), written: z.number(),
        icon: z.string(), color: z.string(), added: z.boolean(),
      })),
      totals: z.object({ models: z.number(), questions: z.number() }),
      examSchedule: z.array(z.object({ date: z.string(), label: z.string() })),
      announcements: z.array(z.object({ id: z.number(), title: z.string(), body: z.string() })),
      daily: z.object({
        date: z.string(), subject: z.string(), subjectName: z.string(), modelIndex: z.number(),
        num: z.string(), text: z.string(), options: z.array(z.string()), done: z.boolean(),
      }).nullable(),
      student: studentSchema.nullable(),
      isOwner: z.boolean(),
      dashboard: z.object({
        attemptsCount: z.number(), modelsSolved: z.number(), lessonsDone: z.number(),
        lessonsTotal: z.number(), mistakesOpen: z.number(), todayTasks: z.number(),
        todayTasksDone: z.number(), recentAttempts: z.array(z.object({
          id: z.number(), title: z.string(), subject: z.string(), scorePct: z.number(),
          correct: z.number(), total: z.number(), createdAt: z.string(),
        })),
        badges: z.array(z.object({ id: z.string(), title: z.string(), icon: z.string(), earned: z.boolean(), hint: z.string() })),
        subjectProgress: z.array(z.object({ subject: z.string(), name: z.string(), attempts: z.number(), avgScore: z.number() })),
      }).nullable(),
      leaderboard: z.array(z.object({ displayName: z.string(), avatar: z.string(), xp: z.number(), level: z.number() })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const subjects = subjectStats();
      const announcements = await db.select().from(schema.announcements)
        .orderBy(desc(schema.announcements.id)).limit(5);
      const daily = dailyChallenge();
      let student: Student | null = null;
      if (args.token) {
        try { student = await touchStreak(ctx, await authStudent(ctx, args.token)); } catch { student = null; }
      }
      let dashboard = null;
      let dailyDone = false;
      if (student) {
        const attempts = await db.select().from(schema.attempts)
          .where(eq(schema.attempts.studentId, student.id)).orderBy(desc(schema.attempts.id));
        const progress = await db.select().from(schema.lessonProgress)
          .where(eq(schema.lessonProgress.studentId, student.id));
        const mistakes = await db.select().from(schema.mistakes)
          .where(and(eq(schema.mistakes.studentId, student.id), eq(schema.mistakes.resolved, 0)));
        const todayTasks = await db.select().from(schema.tasks)
          .where(and(eq(schema.tasks.studentId, student.id), eq(schema.tasks.date, todayCairo())));
        dailyDone = attempts.some((a) => a.kind === "daily" && a.ref === todayCairo());
        const lessonsTotal = CURRICULUM.reduce(
          (n, s) => n + s.term1.reduce((m, u) => m + u.lessons.length, 0), 0);
        const modelsSolved = new Set(
          attempts.filter((a) => a.kind === "model").map((a) => `${a.subject}:${a.ref}`)).size;
        const bySubject = new Map<string, { n: number; sum: number }>();
        for (const a of attempts) {
          if (!a.subject) continue;
          const cur = bySubject.get(a.subject) ?? { n: 0, sum: 0 };
          cur.n++; cur.sum += a.scorePct; bySubject.set(a.subject, cur);
        }
        const nameOf = (id: string) =>
          subjects.find((s) => s.id === id)?.name ??
          CURRICULUM.find((s) => s.id === id)?.name ?? id;
        dashboard = {
          attemptsCount: attempts.length,
          modelsSolved,
          lessonsDone: progress.length,
          lessonsTotal,
          mistakesOpen: mistakes.length,
          todayTasks: todayTasks.length,
          todayTasksDone: todayTasks.filter((t) => t.done === 1).length,
          recentAttempts: attempts.slice(0, 5).map((a) => ({
            id: a.id, title: a.title, subject: nameOf(a.subject), scorePct: a.scorePct,
            correct: a.correct, total: a.total, createdAt: a.createdAt.toISOString(),
          })),
          badges: [
            { id: "first", title: "أول خطوة", icon: "🌱", earned: attempts.length >= 1, hint: "حل أول نموذج أو امتحان" },
            { id: "models10", title: "صياد النماذج", icon: "🎯", earned: modelsSolved >= 10, hint: "حل 10 نماذج استرشادية" },
            { id: "models50", title: "بطل النماذج", icon: "🏆", earned: modelsSolved >= 50, hint: "حل 50 نموذجًا استرشاديًا" },
            { id: "streak7", title: "أسبوع نار", icon: "🔥", earned: student.streak >= 7, hint: "7 أيام مذاكرة ورا بعض" },
            { id: "lessons20", title: "مذاكر جد", icon: "📚", earned: progress.length >= 20, hint: "خلّص 20 درسًا من المنهج" },
            { id: "xp1000", title: "ألف نقطة", icon: "⭐", earned: student.xp >= 1000, hint: "اجمع 1000 نقطة XP" },
          ],
          subjectProgress: [...bySubject.entries()].map(([subject, v]) => ({
            subject, name: nameOf(subject), attempts: v.n,
            avgScore: Math.round(v.sum / v.n),
          })).sort((a, b) => b.attempts - a.attempts),
        };
      }
      const leaders = await db.select().from(schema.students)
        .where(eq(schema.students.leaderboardOptIn, 1))
        .orderBy(desc(schema.students.xp)).limit(10);
      return {
        subjects,
        totals: {
          models: subjects.reduce((n, s) => n + s.models, 0),
          questions: subjects.reduce((n, s) => n + s.questions, 0),
        },
        examSchedule: EXAM_SCHEDULE,
        announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body })),
        daily: daily ? {
          date: daily.date, subject: daily.subject, subjectName: daily.subjectName,
          modelIndex: daily.modelIndex, num: daily.num, text: daily.text,
          options: daily.options, done: dailyDone,
        } : null,
        student: student ? publicStudent(student) : null,
        isOwner: ctx.viewer?.isOwner === true,
        dashboard,
        leaderboard: leaders.map((s) => ({
          displayName: s.displayName, avatar: s.avatar, xp: s.xp, level: levelOf(s.xp),
        })),
      };
    },
  }),

  /* ---------- الحسابات ---------- */
  register: defineAction({
    description: "إنشاء حساب طالب جديد باسم مستخدم وكلمة سر، ويعيد رمز الاسترداد مرة واحدة.",
    request: z.object({
      displayName: z.string().trim().min(2).max(60),
      username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.-]+$/, "اسم المستخدم بالإنجليزي وأرقام بس"),
      password: z.string().min(6).max(100),
      avatar: z.string().max(8).default("🦉"),
    }),
    response: z.object({ token: z.string(), recoveryCode: z.string(), student: studentSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.students)
        .where(eq(schema.students.username, args.username.toLowerCase()));
      if (existing) throw new Error("اسم المستخدم ده مستخدم، جرّب اسم تاني.");
      const salt = rand(12);
      const recoveryCode = rand(5).toUpperCase();
      const [student] = await db.insert(schema.students).values({
        username: args.username.toLowerCase(),
        displayName: args.displayName,
        passHash: await sha(salt + args.password),
        salt,
        recoveryHash: await sha(salt + recoveryCode),
        avatar: args.avatar,
        streak: 1,
        lastActiveDate: todayCairo(),
      }).returning();
      if (!student) throw new Error("حصلت مشكلة في إنشاء الحساب.");
      const token = rand(32);
      await db.insert(schema.sessions).values({
        token, studentId: student.id, expiresAt: Date.now() + 90 * 86400000,
      });
      ctx.invalidateQueries();
      return { token, recoveryCode, student: publicStudent(student) };
    },
  }),

  login: defineAction({
    description: "تسجيل دخول الطالب باسم المستخدم وكلمة السر.",
    request: z.object({ username: z.string().trim().min(1).max(30), password: z.string().min(1).max(100) }),
    response: z.object({ token: z.string(), student: studentSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [student] = await db.select().from(schema.students)
        .where(eq(schema.students.username, args.username.toLowerCase()));
      if (!student || (await sha(student.salt + args.password)) !== student.passHash)
        throw new Error("اسم المستخدم أو كلمة السر غلط.");
      const token = rand(32);
      await db.insert(schema.sessions).values({
        token, studentId: student.id, expiresAt: Date.now() + 90 * 86400000,
      });
      const fresh = await touchStreak(ctx, student);
      ctx.invalidateQueries();
      return { token, student: publicStudent(fresh) };
    },
  }),

  logout: defineAction({
    description: "تسجيل خروج الطالب وإنهاء الجلسة.",
    request: z.object({ token: tokenArg }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (args.token)
        await ctx.db<typeof schema>().delete(schema.sessions)
          .where(eq(schema.sessions.token, args.token));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resetPassword: defineAction({
    description: "استرداد كلمة السر برمز الاسترداد اللي ظهر وقت إنشاء الحساب.",
    request: z.object({
      username: z.string().trim().min(1).max(30),
      recoveryCode: z.string().trim().min(4).max(30),
      newPassword: z.string().min(6).max(100),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [student] = await db.select().from(schema.students)
        .where(eq(schema.students.username, args.username.toLowerCase()));
      if (!student || (await sha(student.salt + args.recoveryCode.toUpperCase())) !== student.recoveryHash)
        throw new Error("اسم المستخدم أو رمز الاسترداد غلط.");
      await db.update(schema.students)
        .set({ passHash: await sha(student.salt + args.newPassword) })
        .where(eq(schema.students.id, student.id));
      return { ok: true };
    },
  }),

  updateProfile: defineAction({
    description: "تعديل اسم الطالب والأفاتار والسنة الدراسية وخيار الظهور في لوحة الصدارة.",
    request: z.object({
      token: tokenArg,
      displayName: z.string().trim().min(2).max(60),
      avatar: z.string().max(8),
      academicYear: z.string().max(20),
      leaderboardOptIn: z.boolean(),
    }),
    response: z.object({ student: studentSchema }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [updated] = await db.update(schema.students).set({
        displayName: args.displayName, avatar: args.avatar,
        academicYear: args.academicYear,
        leaderboardOptIn: args.leaderboardOptIn ? 1 : 0,
      }).where(eq(schema.students.id, student.id)).returning();
      ctx.invalidateQueries();
      return { student: publicStudent(updated ?? student) };
    },
  }),

  /* ---------- النماذج والامتحانات ---------- */
  getModel: defineAction({
    description: "جلب نموذج استرشادي رسمي كامل بأسئلته وحلولها من بيانات المنصة.",
    request: z.object({ subject: z.string().max(30), index: z.number().int().min(0).max(30) }),
    response: z.object({
      subject: z.string(), subjectName: z.string(), index: z.number(), dir: z.string(),
      items: z.array(z.union([
        z.object({ type: z.literal("section"), title: z.string() }),
        z.object({
          type: z.literal("question"), num: z.string(), text: z.string(),
          options: z.array(z.string()).nullable(), correct: z.number(),
          answer: z.string(), needsImage: z.boolean(),
        }),
      ])),
    }),
    async handler(_ctx, args) {
      const meta = MODELS.subjects.find((s) => s.id === args.subject);
      if (!meta) throw new Error("المادة مش موجودة.");
      const items = normalizeModel(args.subject, args.index);
      if (!items.length) throw new Error("النموذج مش موجود.");
      return { subject: args.subject, subjectName: meta.name, index: args.index, dir: meta.dir, items };
    },
  }),

  submitAttempt: defineAction({
    description: "حفظ محاولة حل نموذج أو امتحان تدريبي مع التصحيح على الخادم وتسجيل الأخطاء في دفتر الأخطاء ومنح XP.",
    request: z.object({
      token: tokenArg,
      kind: z.enum(["model", "ai_exam", "lesson_quiz"]),
      subject: z.string().max(30),
      ref: z.string().max(60),
      title: z.string().max(160),
      answers: z.array(z.object({
        num: z.string().max(20),
        chosen: z.number().int().min(-1).max(10).default(-1),
        selfGrade: z.enum(["correct", "partial", "wrong", ""]).default(""),
      })).max(120),
      clientTotal: z.number().int().min(0).max(200).default(0),
      clientCorrect: z.number().int().min(0).max(200).default(0),
      mistakes: z.array(z.object({
        question: z.string().max(2000), correctAnswer: z.string().max(2000),
        myAnswer: z.string().max(500),
      })).max(80).default([]),
    }),
    response: z.object({
      total: z.number(), correct: z.number(), scorePct: z.number(), xpEarned: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      let total = args.clientTotal, correct = args.clientCorrect;
      if (args.kind === "model") {
        const items = normalizeModel(args.subject, Number(args.ref) || 0)
          .filter((i) => i.type === "question");
        total = 0; correct = 0;
        const byNum = new Map(args.answers.map((a) => [a.num, a]));
        for (const q of items) {
          if (q.type !== "question") continue;
          const a = byNum.get(q.num);
          if (!a) continue;
          if (q.options && q.correct >= 0) {
            total++; if (a.chosen === q.correct) correct++;
          } else if (a.selfGrade) {
            total++; if (a.selfGrade === "correct") correct++;
            else if (a.selfGrade === "partial") correct += 0.5;
          }
        }
        correct = Math.round(correct);
      }
      const scorePct = total > 0 ? Math.round((correct / total) * 100) : 0;
      const xpEarned = correct * 2 + (total > 0 ? 20 : 0);
      const db = ctx.db<typeof schema>();
      await db.insert(schema.attempts).values({
        studentId: student.id, kind: args.kind, subject: args.subject, ref: args.ref,
        title: args.title, total, correct, scorePct, xpEarned,
      });
      for (const m of args.mistakes.slice(0, 40)) {
        await db.insert(schema.mistakes).values({
          studentId: student.id, subject: args.subject, ref: args.ref,
          question: m.question, correctAnswer: m.correctAnswer, myAnswer: m.myAnswer,
        });
      }
      await addXp(ctx, student.id, xpEarned);
      ctx.invalidateQueries();
      return { total, correct, scorePct, xpEarned };
    },
  }),

  answerDaily: defineAction({
    description: "تصحيح تحدي اليوم (سؤال حقيقي من النماذج الرسمية) ومنح XP مرة واحدة في اليوم.",
    request: z.object({ token: tokenArg, chosen: z.number().int().min(0).max(10) }),
    response: z.object({ correct: z.boolean(), correctIndex: z.number(), answer: z.string(), xpEarned: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const daily = dailyChallenge();
      if (!daily) throw new Error("مفيش تحدي النهاردة.");
      const db = ctx.db<typeof schema>();
      const prev = await db.select().from(schema.attempts).where(and(
        eq(schema.attempts.studentId, student.id),
        eq(schema.attempts.kind, "daily"),
        eq(schema.attempts.ref, todayCairo())));
      const isCorrect = args.chosen === daily.correct;
      let xpEarned = 0;
      if (!prev.length) {
        xpEarned = isCorrect ? 15 : 3;
        await db.insert(schema.attempts).values({
          studentId: student.id, kind: "daily", subject: daily.subject, ref: todayCairo(),
          title: `تحدي اليوم — ${daily.subjectName}`, total: 1,
          correct: isCorrect ? 1 : 0, scorePct: isCorrect ? 100 : 0, xpEarned,
        });
        await addXp(ctx, student.id, xpEarned);
      }
      ctx.invalidateQueries();
      return { correct: isCorrect, correctIndex: daily.correct, answer: daily.answer, xpEarned };
    },
  }),

  getAttempts: defineAction({
    description: "سجل محاولات الطالب في النماذج والامتحانات.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      attempts: z.array(z.object({
        id: z.number(), kind: z.string(), subject: z.string(), ref: z.string(),
        title: z.string(), total: z.number(), correct: z.number(),
        scorePct: z.number(), xpEarned: z.number(), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id))
        .orderBy(desc(schema.attempts.id)).limit(100);
      return { attempts: rows.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })) };
    },
  }),

  /* ---------- المنهج ---------- */
  getCurriculum: defineAction({
    description: "هيكل منهج الترم الأول (مواد ووحدات ودروس) مع تقدم الطالب والدروس المضافة من الإدارة والقوانين.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      subjects: z.array(z.object({
        id: z.string(), name: z.string(), icon: z.string(), color: z.string(),
        added: z.boolean(), source: z.string(),
        units: z.array(z.object({
          title: z.string(),
          lessons: z.array(z.object({
            key: z.string(), title: z.string(), focus: z.string(), done: z.boolean(),
          })),
        })),
      })),
      customLessons: z.array(z.object({
        id: z.number(), subject: z.string(), term: z.number(), unit: z.string(),
        title: z.string(), body: z.string(),
      })),
      formulas: z.array(z.object({
        subject: z.string(),
        items: z.array(z.object({ name: z.string(), formula: z.string() })),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let doneKeys = new Set<string>();
      if (args.token) {
        try {
          const student = await authStudent(ctx, args.token);
          const rows = await db.select().from(schema.lessonProgress)
            .where(eq(schema.lessonProgress.studentId, student.id));
          doneKeys = new Set(rows.map((r) => r.lessonKey));
        } catch { /* زائر */ }
      }
      const custom = await db.select().from(schema.customLessons)
        .orderBy(asc(schema.customLessons.id));
      return {
        subjects: CURRICULUM.map((s) => ({
          id: s.id, name: s.name, icon: s.icon, color: s.color, added: s.added, source: s.source,
          units: s.term1.map((u) => ({
            title: u.title,
            lessons: u.lessons.map((l) => ({
              key: l.key, title: l.title, focus: l.focus ?? "", done: doneKeys.has(l.key),
            })),
          })),
        })),
        customLessons: custom.map((c) => ({
          id: c.id, subject: c.subject, term: c.term, unit: c.unit, title: c.title, body: c.body,
        })),
        formulas: FORMULAS.map((f) => ({
          subject: f.subject,
          items: f.items.map((i) => ({ name: i.name, formula: i.formula })),
        })),
      };
    },
  }),

  toggleLesson: defineAction({
    description: "تعليم درس كمكتمل أو إلغاء إكماله مع منح XP أول مرة.",
    request: z.object({ token: tokenArg, lessonKey: z.string().max(80), done: z.boolean() }),
    response: z.object({ ok: z.boolean(), xpEarned: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      let xpEarned = 0;
      if (args.done) {
        const [existing] = await db.select().from(schema.lessonProgress).where(and(
          eq(schema.lessonProgress.studentId, student.id),
          eq(schema.lessonProgress.lessonKey, args.lessonKey)));
        if (!existing) {
          await db.insert(schema.lessonProgress)
            .values({ studentId: student.id, lessonKey: args.lessonKey });
          xpEarned = 10;
          await addXp(ctx, student.id, xpEarned);
        }
      } else {
        await db.delete(schema.lessonProgress).where(and(
          eq(schema.lessonProgress.studentId, student.id),
          eq(schema.lessonProgress.lessonKey, args.lessonKey)));
      }
      ctx.invalidateQueries();
      return { ok: true, xpEarned };
    },
  }),

  /* ---------- المخطط والمهام ---------- */
  listTasks: defineAction({
    description: "مهام مذاكرة الطالب مرتبة بالتاريخ.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      tasks: z.array(z.object({
        id: z.number(), title: z.string(), subject: z.string(),
        date: z.string(), done: z.boolean(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.tasks)
        .where(eq(schema.tasks.studentId, student.id))
        .orderBy(asc(schema.tasks.date), asc(schema.tasks.id)).limit(300);
      return { tasks: rows.map((t) => ({ ...t, done: t.done === 1 })) };
    },
  }),

  addTask: defineAction({
    description: "إضافة مهمة مذاكرة أو مراجعة في تاريخ معين.",
    request: z.object({
      token: tokenArg, title: z.string().trim().min(1).max(200),
      subject: z.string().max(60).default(""), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const [row] = await ctx.db<typeof schema>().insert(schema.tasks).values({
        studentId: student.id, title: args.title, subject: args.subject, date: args.date,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  toggleTask: defineAction({
    description: "إكمال مهمة أو إعادة فتحها، مع XP عند الإكمال.",
    request: z.object({ token: tokenArg, id: z.number().int(), done: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [task] = await db.select().from(schema.tasks).where(and(
        eq(schema.tasks.id, args.id), eq(schema.tasks.studentId, student.id)));
      if (!task) throw new Error("المهمة مش موجودة.");
      await db.update(schema.tasks).set({ done: args.done ? 1 : 0 })
        .where(eq(schema.tasks.id, args.id));
      if (args.done && task.done === 0) await addXp(ctx, student.id, 5);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteTask: defineAction({
    description: "حذف مهمة مذاكرة.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.tasks).where(and(
        eq(schema.tasks.id, args.id), eq(schema.tasks.studentId, student.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------- دفتر الأخطاء والملاحظات والمحفوظات والبطاقات ---------- */
  listMistakes: defineAction({
    description: "دفتر أخطاء الطالب من محاولاته الفعلية.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      mistakes: z.array(z.object({
        id: z.number(), subject: z.string(), question: z.string(),
        correctAnswer: z.string(), myAnswer: z.string(), resolved: z.boolean(),
        createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.mistakes)
        .where(eq(schema.mistakes.studentId, student.id))
        .orderBy(desc(schema.mistakes.id)).limit(200);
      return { mistakes: rows.map((m) => ({ ...m, resolved: m.resolved === 1, createdAt: m.createdAt.toISOString() })) };
    },
  }),

  resolveMistake: defineAction({
    description: "تعليم خطأ في دفتر الأخطاء كتمت مراجعته وفهمه أو إعادة فتحه.",
    request: z.object({ token: tokenArg, id: z.number().int(), resolved: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().update(schema.mistakes)
        .set({ resolved: args.resolved ? 1 : 0 }).where(and(
          eq(schema.mistakes.id, args.id), eq(schema.mistakes.studentId, student.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listNotes: defineAction({
    description: "ملاحظات الطالب الشخصية.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      notes: z.array(z.object({
        id: z.number(), title: z.string(), body: z.string(), subject: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.notes)
        .where(eq(schema.notes.studentId, student.id)).orderBy(desc(schema.notes.id));
      return { notes: rows.map((n) => ({ id: n.id, title: n.title, body: n.body, subject: n.subject })) };
    },
  }),

  saveNote: defineAction({
    description: "حفظ أو تعديل ملاحظة شخصية.",
    request: z.object({
      token: tokenArg, id: z.number().int().optional(),
      title: z.string().trim().min(1).max(160), body: z.string().max(8000).default(""),
      subject: z.string().max(60).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db.update(schema.notes)
          .set({ title: args.title, body: args.body, subject: args.subject })
          .where(and(eq(schema.notes.id, args.id), eq(schema.notes.studentId, student.id)));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [row] = await db.insert(schema.notes).values({
        studentId: student.id, title: args.title, body: args.body, subject: args.subject,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteNote: defineAction({
    description: "حذف ملاحظة شخصية.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.notes).where(and(
        eq(schema.notes.id, args.id), eq(schema.notes.studentId, student.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  toggleBookmark: defineAction({
    description: "حفظ درس أو نموذج في المحفوظات أو إزالته منها.",
    request: z.object({
      token: tokenArg, kind: z.string().max(30), ref: z.string().max(120),
      title: z.string().max(200),
    }),
    response: z.object({ saved: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.bookmarks).where(and(
        eq(schema.bookmarks.studentId, student.id),
        eq(schema.bookmarks.kind, args.kind),
        eq(schema.bookmarks.ref, args.ref)));
      if (existing) {
        await db.delete(schema.bookmarks).where(eq(schema.bookmarks.id, existing.id));
        ctx.invalidateQueries();
        return { saved: false };
      }
      await db.insert(schema.bookmarks).values({
        studentId: student.id, kind: args.kind, ref: args.ref, title: args.title,
      });
      ctx.invalidateQueries();
      return { saved: true };
    },
  }),

  listBookmarks: defineAction({
    description: "الدروس والنماذج المحفوظة عند الطالب.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      bookmarks: z.array(z.object({
        id: z.number(), kind: z.string(), ref: z.string(), title: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.bookmarks)
        .where(eq(schema.bookmarks.studentId, student.id)).orderBy(desc(schema.bookmarks.id));
      return { bookmarks: rows.map((b) => ({ id: b.id, kind: b.kind, ref: b.ref, title: b.title })) };
    },
  }),

  listFlashcards: defineAction({
    description: "بطاقات المراجعة الخاصة بالطالب مع مواعيد تكرارها المتباعد.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      cards: z.array(z.object({
        id: z.number(), front: z.string(), back: z.string(), subject: z.string(),
        box: z.number(), dueDate: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.flashcards)
        .where(eq(schema.flashcards.studentId, student.id))
        .orderBy(asc(schema.flashcards.dueDate), asc(schema.flashcards.id)).limit(300);
      return { cards: rows.map((c) => ({
        id: c.id, front: c.front, back: c.back, subject: c.subject, box: c.box, dueDate: c.dueDate,
      })) };
    },
  }),

  addFlashcards: defineAction({
    description: "إضافة بطاقات مراجعة يدويًا أو من توليد Edrak AI.",
    request: z.object({
      token: tokenArg, subject: z.string().max(60).default(""),
      cards: z.array(z.object({
        front: z.string().trim().min(1).max(500), back: z.string().trim().min(1).max(1500),
      })).min(1).max(40),
    }),
    response: z.object({ added: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      for (const c of args.cards)
        await db.insert(schema.flashcards).values({
          studentId: student.id, front: c.front, back: c.back,
          subject: args.subject, dueDate: todayCairo(),
        });
      ctx.invalidateQueries();
      return { added: args.cards.length };
    },
  }),

  reviewFlashcard: defineAction({
    description: "مراجعة بطاقة: عرفتها تنقلها لصندوق أبعد، نسيتها ترجعها للبداية (تكرار متباعد).",
    request: z.object({ token: tokenArg, id: z.number().int(), knew: z.boolean() }),
    response: z.object({ ok: z.boolean(), box: z.number(), dueDate: z.string() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [card] = await db.select().from(schema.flashcards).where(and(
        eq(schema.flashcards.id, args.id), eq(schema.flashcards.studentId, student.id)));
      if (!card) throw new Error("البطاقة مش موجودة.");
      const box = args.knew ? Math.min(card.box + 1, 5) : 1;
      const days = [0, 1, 3, 7, 14, 30][box] ?? 1;
      const due = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" })
        .format(new Date(Date.now() + days * 86400000));
      await db.update(schema.flashcards).set({ box, dueDate: due })
        .where(eq(schema.flashcards.id, args.id));
      if (args.knew) await addXp(ctx, student.id, 1);
      ctx.invalidateQueries();
      return { ok: true, box, dueDate: due };
    },
  }),

  deleteFlashcard: defineAction({
    description: "حذف بطاقة مراجعة.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.flashcards).where(and(
        eq(schema.flashcards.id, args.id), eq(schema.flashcards.studentId, student.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------- المكتبة: ملفات الطالب ---------- */
  listFiles: defineAction({
    description: "ملفات الطالب المرفوعة في المكتبة مع روابط عرضها.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      files: z.array(z.object({
        id: z.number(), name: z.string(), mime: z.string(), size: z.number(), url: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.files)
        .where(eq(schema.files.studentId, student.id)).orderBy(desc(schema.files.id));
      const files = [];
      for (const f of rows)
        files.push({ id: f.id, name: f.name, mime: f.mime, size: f.size, url: await ctx.blobs.getUrl(f.blobKey) });
      return { files };
    },
  }),

  uploadFile: defineAction({
    description: "رفع ملف (PDF أو صورة) لمكتبة الطالب الشخصية.",
    request: z.object({
      token: tokenArg, name: z.string().trim().min(1).max(200),
      mime: z.string().max(100), dataBase64: z.string().max(14_000_000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const bytes = Uint8Array.from(atob(args.dataBase64), (c) => c.charCodeAt(0));
      if (bytes.length > 10 * 1024 * 1024) throw new Error("الملف أكبر من 10 ميجا.");
      const key = `library/${student.id}/${rand(8)}-${args.name.replace(/[^\w.\- ]/g, "_")}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mime || "application/octet-stream" });
      const [row] = await ctx.db<typeof schema>().insert(schema.files).values({
        studentId: student.id, name: args.name, blobKey: key, mime: args.mime, size: bytes.length,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteFile: defineAction({
    description: "حذف ملف من مكتبة الطالب.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [file] = await db.select().from(schema.files).where(and(
        eq(schema.files.id, args.id), eq(schema.files.studentId, student.id)));
      if (file) {
        await ctx.blobs.delete(file.blobKey).catch(() => undefined);
        await db.delete(schema.files).where(eq(schema.files.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------- Edrak AI ---------- */
  aiChat: defineAction({
    description: "Edrak AI: مدرس يشرح، حلّال مسائل خطوة بخطوة (نص أو صورة)، شرح مبسط، أو مراجعة — بالعربية المصرية أو الفصحى.",
    request: z.object({
      token: tokenArg,
      mode: z.enum(["teacher", "solver", "explain", "revision", "teachback"]),
      message: z.string().trim().min(1).max(4000),
      subject: z.string().max(80).default(""),
      style: z.enum(["masri", "fusha"]).default("masri"),
      image: z.object({ dataBase64: z.string().max(8_000_000), mimeType: z.string().max(50) }).optional(),
    }),
    response: z.object({ reply: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const modeGuide: Record<string, string> = {
        teacher: "اشرح الدرس أو الفكرة من الصفر خطوة بخطوة، بأمثلة من الحياة، وبعد الشرح اسأل سؤال فهم واحد قصير.",
        solver: "حل المسألة خطوة بخطوة واشرح ليه كل خطوة لازمة، وفي الآخر اكتب الإجابة النهائية بوضوح. لو في طريقة حل تانية مختصرة اذكرها باختصار.",
        explain: "اشرح الفكرة بطريقة مختلفة تمامًا وبمثال بسيط جدًا كأنك بتكلم صاحبك، من غير مصطلحات معقدة.",
        revision: "اعمل ملخص مراجعة سريع: أهم النقاط، القوانين أو القواعد، وأكتر غلطات شائعة، في نقاط قصيرة.",
        teachback: "الطالب هيشرح لك الفكرة بكلامه. قيّم شرحه: إيه الصح، إيه الناقص أو الغلط، وصححه بلطف، واسأله سؤال متابعة واحد.",
      };
      const system = [
        "أنت Edrak AI، مدرس ذكي لطلاب الصف الثالث الإعدادي في مصر، منهج 2026/2027.",
        args.style === "masri" ? "اتكلم بالعربية المصرية البسيطة." : "تحدث بالعربية الفصحى المبسطة.",
        modeGuide[args.mode] ?? "",
        args.subject ? `المادة: ${args.subject}.` : "",
        "لا تخترع مراجع أو أرقام صفحات أو إعلانات رسمية. لو مش متأكد من معلومة قول إنك مش متأكد واقترح يراجع كتاب المدرسة.",
        "خليك مشجع ومختصر على قد السؤال، واستخدم عناوين ونقاط عند الحاجة.",
      ].join("\n");
      const images = args.image && (args.image.mimeType === "image/jpeg" || args.image.mimeType === "image/png")
        ? [{ dataBase64: args.image.dataBase64, mimeType: args.image.mimeType as "image/jpeg" | "image/png" }]
        : undefined;
      if (args.image && !images) throw new Error("الصورة لازم تكون JPG أو PNG.");
      const reply = await ctx.inference.complete(args.message, {
        schema: z.string(), system, images, timeout_secs: 120,
      });
      const db = ctx.db<typeof schema>();
      await db.insert(schema.aiMessages).values([
        { studentId: student.id, role: "user", mode: args.mode, body: args.message.slice(0, 4000) },
        { studentId: student.id, role: "ai", mode: args.mode, body: reply.slice(0, 12000) },
      ]);
      ctx.invalidateQueries();
      return { reply, remaining };
    },
  }),

  aiHistory: defineAction({
    description: "آخر محادثات الطالب مع Edrak AI.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      messages: z.array(z.object({ id: z.number(), role: z.string(), mode: z.string(), body: z.string() })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.aiMessages)
        .where(eq(schema.aiMessages.studentId, student.id))
        .orderBy(desc(schema.aiMessages.id)).limit(40);
      return { messages: rows.reverse().map((m) => ({ id: m.id, role: m.role, mode: m.mode, body: m.body })) };
    },
  }),

  aiExam: defineAction({
    description: "توليد امتحان تدريبي بالذكاء الاصطناعي (موسوم كتدريبي وليس رسميًا) في مادة أو درس معين.",
    request: z.object({
      token: tokenArg, subject: z.string().trim().min(1).max(80),
      topic: z.string().trim().max(200).default(""),
      count: z.number().int().min(3).max(25).default(10),
      difficulty: z.enum(["سهل", "متوسط", "صعب"]).default("متوسط"),
    }),
    response: z.object({
      questions: z.array(z.object({
        text: z.string(), options: z.array(z.string()), correct: z.number(), explanation: z.string(),
      })),
      remaining: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `اعمل امتحان تدريبي اختيار من متعدد لطالب ثالثة إعدادي مصري، مادة ${args.subject}` +
        (args.topic ? `، موضوع: ${args.topic}` : "، من منهج الترم الأول 2026/2027") +
        `، عدد الأسئلة ${args.count}، المستوى ${args.difficulty}. كل سؤال 4 اختيارات، اختيار واحد صح، وشرح قصير ليه الإجابة صح. الأسئلة بنفس أسلوب امتحانات الشهادة الإعدادية وبالمصرية أو الفصحى حسب المادة (الإنجليزية بالإنجليزية).`,
        {
          schema: z.object({
            questions: z.array(z.object({
              text: z.string(), options: z.array(z.string()).length(4),
              correct: z.number().int().min(0).max(3), explanation: z.string(),
            })),
          }),
          timeout_secs: 180,
        });
      return { questions: result.questions.slice(0, args.count), remaining };
    },
  }),

  aiFlashcards: defineAction({
    description: "توليد بطاقات مراجعة بالذكاء الاصطناعي لموضوع معين وحفظها عند الطالب.",
    request: z.object({
      token: tokenArg, subject: z.string().trim().min(1).max(80),
      topic: z.string().trim().min(1).max(200), count: z.number().int().min(3).max(20).default(10),
    }),
    response: z.object({ added: z.number(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `اعمل ${args.count} بطاقة مراجعة (سؤال قصير في الوش وإجابة مركزة في الضهر) لطالب ثالثة إعدادي، مادة ${args.subject}، موضوع: ${args.topic}. ركز على التعريفات والقوانين والتواريخ والمقارنات اللي بتيجي في الامتحان.`,
        {
          schema: z.object({
            cards: z.array(z.object({ front: z.string(), back: z.string() })),
          }),
          timeout_secs: 180,
        });
      const db = ctx.db<typeof schema>();
      for (const c of result.cards.slice(0, args.count))
        await db.insert(schema.flashcards).values({
          studentId: student.id, front: c.front, back: c.back,
          subject: args.subject, dueDate: todayCairo(),
        });
      ctx.invalidateQueries();
      return { added: Math.min(result.cards.length, args.count), remaining };
    },
  }),

  aiWeakness: defineAction({
    description: "تحليل نقاط ضعف الطالب من دفتر أخطائه ومحاولاته الفعلية مع خطة علاجية.",
    request: z.object({ token: tokenArg }),
    response: z.object({ report: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const db = ctx.db<typeof schema>();
      const mistakes = await db.select().from(schema.mistakes)
        .where(and(eq(schema.mistakes.studentId, student.id), eq(schema.mistakes.resolved, 0)))
        .orderBy(desc(schema.mistakes.id)).limit(40);
      const attempts = await db.select().from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id))
        .orderBy(desc(schema.attempts.id)).limit(20);
      if (!mistakes.length && !attempts.length)
        return { report: "لسه مفيش بيانات كفاية للتحليل. حل نموذجًا استرشاديًا أو امتحانًا تدريبيًا الأول، وبعدها هراجع أخطاءك وأقولك تركز على إيه.", remaining };
      const data = [
        "محاولات الطالب الأخيرة:",
        ...attempts.map((a) => `- ${a.title}: ${a.correct}/${a.total} (${a.scorePct}%)`),
        "أخطاء مسجلة في دفتر الأخطاء:",
        ...mistakes.map((m) => `- [${m.subject}] ${m.question.slice(0, 220)} | الصح: ${m.correctAnswer.slice(0, 160)}`),
      ].join("\n");
      const report = await ctx.inference.complete(
        `حلل بيانات الطالب دي واكتب تقريرًا بالمصرية: 1) أكتر مواد/موضوعات بيغلط فيها، 2) نمط الأخطاء المتكررة، 3) خطة علاجية عملية في أسبوع (دروس يراجعها ونماذج يحلها)، 4) كلمة تشجيع. اعتمد بس على البيانات دي ومتخترعش نتائج مش موجودة.\n\n${data}`,
        { schema: z.string(), timeout_secs: 180 });
      return { report, remaining };
    },
  }),

  aiPlan: defineAction({
    description: "بناء خطة مذاكرة شخصية بالذكاء الاصطناعي وإضافتها كمهام في مخطط الطالب.",
    request: z.object({
      token: tokenArg, hoursPerDay: z.number().min(1).max(12).default(3),
      days: z.number().int().min(3).max(21).default(7),
      focus: z.string().trim().max(200).default(""),
    }),
    response: z.object({ added: z.number(), summary: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const db = ctx.db<typeof schema>();
      const progress = await db.select().from(schema.lessonProgress)
        .where(eq(schema.lessonProgress.studentId, student.id));
      const doneKeys = new Set(progress.map((p) => p.lessonKey));
      const remainingLessons = CURRICULUM.flatMap((s) =>
        s.term1.flatMap((u) => u.lessons
          .filter((l) => !doneKeys.has(l.key))
          .map((l) => `${s.name}: ${l.title}`)));
      const result = await ctx.inference.complete(
        `اعمل خطة مذاكرة لطالب ثالثة إعدادي، ${args.days} أيام بداية من النهاردة ${todayCairo()}، ` +
        `${args.hoursPerDay} ساعات مذاكرة في اليوم، وامتحانات الترم الأول بتبدأ 14 يناير 2027.` +
        (args.focus ? ` تركيز خاص: ${args.focus}.` : "") +
        ` الدروس اللي لسه مخلصهاش: ${remainingLessons.slice(0, 60).join("؛ ") || "خلص دروس المنهج، ركز على النماذج والمراجعة"}.` +
        ` كل يوم مهمتين أو تلاتة بالكتير، وفيهم مراجعة وحل نماذج استرشادية، ويوم راحة خفيف. التاريخ بصيغة YYYY-MM-DD.`,
        {
          schema: z.object({
            summary: z.string(),
            tasks: z.array(z.object({
              title: z.string(), subject: z.string(),
              date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            })).max(60),
          }),
          timeout_secs: 180,
        });
      let added = 0;
      for (const t of result.tasks) {
        await db.insert(schema.tasks).values({
          studentId: student.id, title: t.title.slice(0, 200),
          subject: t.subject.slice(0, 60), date: t.date,
        });
        added++;
      }
      ctx.invalidateQueries();
      return { added, summary: result.summary, remaining };
    },
  }),

  searchVideos: defineAction({
    description: "بحث حقيقي عن فيديوهات شرح يوتيوب لدرس أو موضوع في منهج ثالثة إعدادي.",
    request: z.object({ query: z.string().trim().min(2).max(200) }),
    response: z.object({
      results: z.array(z.object({
        title: z.string(), url: z.string(), source: z.string(), snippet: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const res = await ctx.tool.web_search(
        `شرح ${args.query} الصف الثالث الإعدادي الترم الأول يوتيوب`);
      return { results: parseSearch(res, 240) };
    },
  }),

  smartSearch: defineAction({
    description: "بحث ذكي في الويب عن معلومة دراسية مع روابط المصادر الحقيقية.",
    request: z.object({ query: z.string().trim().min(2).max(200) }),
    response: z.object({
      results: z.array(z.object({
        title: z.string(), url: z.string(), source: z.string(), snippet: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const res = await ctx.tool.web_search(`${args.query} ثالثة إعدادي منهج 2026`);
      return { results: parseSearch(res, 300) };
    },
  }),

  /* ---------- الإدارة (المالك فقط) ---------- */
  adminStats: defineAction({
    description: "إحصاءات المنصة الحقيقية للمالك: طلاب ومحاولات وملفات وإعلانات ودروس مضافة.",
    request: z.object({}),
    response: z.object({
      students: z.number(), attempts: z.number(), files: z.number(),
      announcements: z.array(z.object({ id: z.number(), title: z.string(), body: z.string() })),
      customLessons: z.array(z.object({
        id: z.number(), subject: z.string(), term: z.number(), unit: z.string(), title: z.string(),
      })),
    }),
    async handler(ctx) {
      if (ctx.viewer?.isOwner !== true) throw new Error("القسم ده للإدارة بس.");
      const db = ctx.db<typeof schema>();
      const [students, attempts, files, announcements, custom] = await Promise.all([
        db.select().from(schema.students), db.select().from(schema.attempts),
        db.select().from(schema.files),
        db.select().from(schema.announcements).orderBy(desc(schema.announcements.id)),
        db.select().from(schema.customLessons).orderBy(desc(schema.customLessons.id)),
      ]);
      return {
        students: students.length, attempts: attempts.length, files: files.length,
        announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body })),
        customLessons: custom.map((c) => ({
          id: c.id, subject: c.subject, term: c.term, unit: c.unit, title: c.title,
        })),
      };
    },
  }),

  adminAnnouncement: defineAction({
    description: "نشر أو حذف إعلان للطلاب (المالك فقط).",
    request: z.object({
      action: z.enum(["add", "delete"]), id: z.number().int().optional(),
      title: z.string().trim().max(160).default(""), body: z.string().max(2000).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (ctx.viewer?.isOwner !== true) throw new Error("القسم ده للإدارة بس.");
      const db = ctx.db<typeof schema>();
      if (args.action === "add") {
        if (!args.title) throw new Error("اكتب عنوان الإعلان.");
        await db.insert(schema.announcements).values({ title: args.title, body: args.body });
      } else if (args.id) {
        await db.delete(schema.announcements).where(eq(schema.announcements.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminCustomLesson: defineAction({
    description: "إضافة أو حذف درس في المنهج، مثل دروس الترم الثاني عند صدورها (المالك فقط).",
    request: z.object({
      action: z.enum(["add", "delete"]), id: z.number().int().optional(),
      subject: z.string().max(40).default(""), term: z.number().int().min(1).max(2).default(2),
      unit: z.string().max(160).default(""), title: z.string().trim().max(200).default(""),
      body: z.string().max(8000).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (ctx.viewer?.isOwner !== true) throw new Error("القسم ده للإدارة بس.");
      const db = ctx.db<typeof schema>();
      if (args.action === "add") {
        if (!args.title || !args.subject) throw new Error("اكتب المادة وعنوان الدرس.");
        await db.insert(schema.customLessons).values({
          subject: args.subject, term: args.term, unit: args.unit,
          title: args.title, body: args.body,
        });
      } else if (args.id) {
        await db.delete(schema.customLessons).where(eq(schema.customLessons.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
