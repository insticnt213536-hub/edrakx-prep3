import { defineAction, z, type ActionsModule, type Ctx } from "./sdk";
import { verifyAdminSetupCode } from "./runtime";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import * as schema from "./schema";
import { CURRICULUM, EXAM_SCHEDULE, FORMULAS } from "./curriculum";
import { ACADEMY_REGISTRY } from "./academy-registry";
import modelsDataRaw from "./models-data.json";
import { ASSESSMENT_BOOKS, ASSESSMENT_PENDING } from "./assessments-data";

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
  arabic: { icon: "arabic", color: "var(--subject-1)", added: true },
  english: { icon: "english", color: "var(--subject-2)", added: true },
  math: { icon: "math", color: "var(--subject-4)", added: true },
  mathen: { icon: "math", color: "var(--subject-4)", added: true },
  science: { icon: "science", color: "var(--subject-3)", added: true },
  scienceen: { icon: "science", color: "var(--subject-3)", added: true },
  social: { icon: "social", color: "var(--subject-2)", added: true },
  religion: { icon: "religion", color: "var(--subject-1)", added: false },
  tech: { icon: "tech", color: "var(--subject-3)", added: false },
  ict: { icon: "tech", color: "var(--subject-3)", added: false },
  art: { icon: "art", color: "var(--subject-4)", added: false },
};

function subjectStats() {
  return MODELS.subjects.map((s) => {
    const models = MODELS.models[s.id] ?? [];
    let questions = 0, mcq = 0;
    for (const m of models) for (const it of m) {
      if (Array.isArray(it) && it[0] === "q") { questions++; if (Array.isArray(it[3])) mcq++; }
    }
    const meta = SUBJECT_META[s.id] ?? { icon: "curriculum", color: "var(--subject-1)", added: true };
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

/* الجلسة طويلة وبتتجدد مع الاستخدام: الطالب يسجل مرة واحدة ويفضل مسجل
   على جهازه لحد ما يعمل تسجيل خروج بنفسه. */
const SESSION_MS = 365 * 86400000;

async function authStudent(ctx: Ctx, token: string | undefined): Promise<Student> {
  if (!token) throw new Error("سجّل دخولك الأول عشان تكمل.");
  const db = ctx.db<typeof schema>();
  const [sess] = await db.select().from(schema.sessions).where(eq(schema.sessions.token, token));
  if (!sess || sess.expiresAt < Date.now()) throw new Error("انتهت الجلسة، سجّل دخولك تاني.");
  if (sess.expiresAt - Date.now() < SESSION_MS - 30 * 86400000)
    await db.update(schema.sessions)
      .set({ expiresAt: Date.now() + SESSION_MS })
      .where(eq(schema.sessions.token, token));
  const [student] = await db.select().from(schema.students).where(eq(schema.students.id, sess.studentId));
  if (!student) throw new Error("الحساب مش موجود.");
  return student;
}


async function maybeStudent(ctx: Ctx, token: string | undefined): Promise<Student | null> {
  if (!token) return null;
  try { return await authStudent(ctx, token); } catch { return null; }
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

/* ---------- باسورد لوحة تحكم الإدارة ----------
   اللوحة للمالك بس أصلًا، وفوق كده مقفولة بباسورد بيختاره صاحب المنصة
   أول مرة. الباسورد مش بيتحفظ: ملح عشوائي + بصمة PBKDF2 على السيرفر،
   والدخول الصح بيفتح جلسة إدارة قصيرة (ساعتين) رمزها بيتحفظ بهاش بس.
   كل أكشنات اللوحة بتتحقق على السيرفر من المالك + جلسة الإدارة معًا،
   فإخفاء الزرار في الواجهة مش هو الحماية. خمس محاولات غلط تقفل
   الدخول ربع ساعة. */
const ADMIN_SESSION_MS = 2 * 60 * 60 * 1000;
const ADMIN_MAX_FAILED = 5;
const ADMIN_LOCK_MS = 15 * 60 * 1000;

function requireOwner(ctx: Ctx) {
  if (ctx.viewer?.isOwner !== true) throw new Error("القسم ده للإدارة بس.");
}

async function hashAdminPassword(password: string, saltHex: string): Promise<string> {
  const salt = Uint8Array.from(
    (saltHex.match(/.{2}/g) ?? []).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 210_000 }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function adminCredential(ctx: Ctx) {
  const [row] = await ctx.db<typeof schema>().select()
    .from(schema.adminCredentials).where(eq(schema.adminCredentials.id, 1));
  return row ?? null;
}

async function createAdminSession(ctx: Ctx): Promise<{ adminToken: string; expiresAt: number }> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.adminSessions)
    .where(lt(schema.adminSessions.expiresAt, Date.now()));
  const adminToken = rand(32);
  const expiresAt = Date.now() + ADMIN_SESSION_MS;
  await db.insert(schema.adminSessions).values({
    tokenHash: await sha(adminToken), expiresAt,
  });
  return { adminToken, expiresAt };
}

/* التحقق من الباسورد مع عدّ المحاولات الغلط والقفل المؤقت */
async function verifyAdminPassword(ctx: Ctx, password: string) {
  const cred = await adminCredential(ctx);
  if (!cred) throw new Error("لسه ما عملتش باسورد للوحة الإدارة.");
  const now = Date.now();
  if (cred.lockedUntil > now) {
    const minutes = Math.max(1, Math.ceil((cred.lockedUntil - now) / 60000));
    throw new Error(`محاولات غلط كتير، لوحة الإدارة مقفولة مؤقتًا. جرّب بعد ${minutes} دقيقة.`);
  }
  const db = ctx.db<typeof schema>();
  const ok = sameSecret(await hashAdminPassword(password, cred.salt), cred.passHash);
  if (!ok) {
    const failed = cred.failedAttempts + 1;
    if (failed >= ADMIN_MAX_FAILED) {
      await db.update(schema.adminCredentials)
        .set({ failedAttempts: 0, lockedUntil: now + ADMIN_LOCK_MS, updatedAt: new Date() })
        .where(eq(schema.adminCredentials.id, 1));
      throw new Error("الباسورد غلط، ودي كانت آخر محاولة: لوحة الإدارة اتقفلت ربع ساعة.");
    }
    await db.update(schema.adminCredentials)
      .set({ failedAttempts: failed, updatedAt: new Date() })
      .where(eq(schema.adminCredentials.id, 1));
    throw new Error("باسورد الإدارة غلط.");
  }
  if (cred.failedAttempts > 0 || cred.lockedUntil > 0)
    await db.update(schema.adminCredentials)
      .set({ failedAttempts: 0, lockedUntil: 0, updatedAt: new Date() })
      .where(eq(schema.adminCredentials.id, 1));
  return cred;
}

/* بوابة كل أكشنات اللوحة: مالك + جلسة إدارة مفتوحة بالباسورد */
async function requireAdmin(ctx: Ctx, adminToken: string | undefined) {
  requireOwner(ctx);
  if (!adminToken) throw new Error("اكتب باسورد الإدارة الأول عشان تفتح اللوحة.");
  const db = ctx.db<typeof schema>();
  const tokenHash = await sha(adminToken);
  const [sess] = await db.select().from(schema.adminSessions)
    .where(eq(schema.adminSessions.tokenHash, tokenHash));
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) await db.delete(schema.adminSessions)
      .where(eq(schema.adminSessions.tokenHash, tokenHash));
    throw new Error("انتهت جلسة الإدارة، اكتب الباسورد تاني.");
  }
}

/* ---------- أمان النقاط ----------
   مفيش XP بيتمنح لمجرد إن العميل قال إنه يستحقه: كل منح بيعدي على
   دفتر النقاط (xp_ledger) بمفتاح فريد (طالب + مصدر + مرجع)، فالتكرار
   والطلبات المتوازية وإعادة الإكمال ما تمنحش النقاط مرتين، والزيادة
   نفسها ذرّية على السيرفر. التصحيح دايمًا من بيانات السيرفر. */
async function awardXp(
  ctx: Ctx, studentId: number, source: string, ref: string, points: number,
): Promise<number> {
  if (points <= 0) return 0;
  const db = ctx.db<typeof schema>();
  const inserted = await db.insert(schema.xpLedger)
    .values({ studentId, source, ref: ref.slice(0, 200), points })
    .onConflictDoNothing()
    .returning({ id: schema.xpLedger.id });
  if (!inserted.length) return 0; // اتمنحت قبل كده لنفس السبب
  await db.update(schema.students)
    .set({ xp: sql`${schema.students.xp} + ${points}` })
    .where(eq(schema.students.id, studentId));
  return points;
}

/* مجموع نقاط مصدر معين في آخر ٢٤ ساعة — لحدود المصادر القابلة للتكرار */
async function xpRecent(ctx: Ctx, studentId: number, source: string): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select({ points: schema.xpLedger.points }).from(schema.xpLedger)
    .where(and(
      eq(schema.xpLedger.studentId, studentId),
      eq(schema.xpLedger.source, source),
      gte(schema.xpLedger.createdAt, new Date(Date.now() - 86400000))));
  return rows.reduce((n, r) => n + r.points, 0);
}

/* أفضل عدد إجابات اختيار من متعدد صحيحة اتمنح عنها نقاط قبل كده على
   نفس النموذج — من دفتر النقاط نفسه، فما ينفعش التلاعب بيه. */
async function prevRewardedMcq(
  ctx: Ctx, studentId: number, subject: string, index: number,
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const prefix = `model:${subject}:${index}:mcq:`;
  const rows = await db.select({ ref: schema.xpLedger.ref }).from(schema.xpLedger)
    .where(and(
      eq(schema.xpLedger.studentId, studentId),
      eq(schema.xpLedger.source, "model")));
  let best = 0;
  for (const r of rows) {
    if (!r.ref.startsWith(prefix)) continue;
    const n = Number(r.ref.slice(prefix.length));
    if (Number.isFinite(n)) best = Math.max(best, n);
  }
  return best;
}

interface GradedModel {
  total: number; correct: number; mcqCorrect: number; answered: number;
  questionCount: number;
  mistakes: { question: string; correctAnswer: string; myAnswer: string }[];
}

/* تصحيح نموذج رسمي على السيرفر من بيانات النماذج نفسها.
   النقاط بتتحسب من أسئلة الاختيار من متعدد المصححة هنا بس؛
   التقييم الذاتي للمقالي بيأثر على النتيجة المعروضة مش على XP. */
function gradeModelAnswers(
  subject: string, index: number,
  answers: { num: string; chosen: number; selfGrade: string }[],
  writtenByQuestion: Map<string, string>,
): GradedModel {
  const items = normalizeModel(subject, index).filter((i) => i.type === "question");
  const byNum = new Map(answers.map((a) => [a.num, a]));
  let total = 0, correct = 0, mcqCorrect = 0, answered = 0;
  const mistakes: GradedModel["mistakes"] = [];
  for (const q of items) {
    if (q.type !== "question") continue;
    const a = byNum.get(q.num);
    if (!a) continue;
    if (q.options && q.correct >= 0) {
      if (a.chosen < 0) continue;
      answered++; total++;
      if (a.chosen === q.correct) { correct++; mcqCorrect++; }
      else mistakes.push({
        question: q.text, correctAnswer: q.answer,
        myAnswer: q.options[a.chosen] ?? "",
      });
    } else if (a.selfGrade) {
      answered++; total++;
      if (a.selfGrade === "correct") correct++;
      else {
        if (a.selfGrade === "partial") correct += 0.5;
        mistakes.push({
          question: q.text, correctAnswer: q.answer,
          myAnswer: writtenByQuestion.get(q.text) ?? "",
        });
      }
    }
  }
  return {
    total, correct: Math.round(correct), mcqCorrect, answered,
    questionCount: items.length, mistakes,
  };
}

/* استحقاق نقاط نموذج: نقطتين لكل إجابة صحيحة فوق أفضل نتيجة سابقة،
   ومكافأة إكمال ٢٠ مرة واحدة بس لما يجاوب على نص الأسئلة على الأقل. */
async function awardModelXp(
  ctx: Ctx, studentId: number, subject: string, index: number, g: GradedModel,
): Promise<number> {
  let earned = 0;
  const prevBest = await prevRewardedMcq(ctx, studentId, subject, index);
  if (g.mcqCorrect > prevBest) {
    earned += await awardXp(ctx, studentId, "model",
      `model:${subject}:${index}:mcq:${g.mcqCorrect}`,
      (g.mcqCorrect - prevBest) * 2);
  }
  if (g.questionCount > 0 && g.answered >= Math.ceil(g.questionCount / 2)) {
    earned += await awardXp(ctx, studentId, "model",
      `model:${subject}:${index}:bonus`, 20);
  }
  return earned;
}

const levelOf = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1;

/* خصم نقاط الغش: حتى علامة واحدة تكفي للخصم مع تحذير وسجل */
const CHEAT_POINTS: Record<string, number> = {
  open_solution: 20, paste_answer: 30, too_fast: 50,
};
async function applyCheatPenalty(
  ctx: Ctx, studentId: number, kind: string, detail: string, context: string,
): Promise<{ points: number; xp: number }> {
  const wanted = CHEAT_POINTS[kind] ?? 20;
  const db = ctx.db<typeof schema>();
  const [s] = await db.select().from(schema.students)
    .where(eq(schema.students.id, studentId));
  const points = Math.min(wanted, s?.xp ?? 0);
  await db.insert(schema.cheatPenalties).values({
    studentId, kind, detail: detail.slice(0, 300), context: context.slice(0, 200), points,
  });
  if (s) await db.update(schema.students)
    .set({ xp: sql`MAX(0, ${schema.students.xp} - ${points})` })
    .where(eq(schema.students.id, studentId));
  const [after] = await db.select({ xp: schema.students.xp }).from(schema.students)
    .where(eq(schema.students.id, studentId));
  return { points, xp: after?.xp ?? 0 };
}

async function pictureOf(ctx: Ctx, s: Student): Promise<string> {
  if (s.avatarBlobKey) {
    try { return await ctx.blobs.getUrl(s.avatarBlobKey); } catch { /* fall through */ }
  }
  return s.googlePicture;
}

async function publicStudent(ctx: Ctx, s: Student) {
  return {
    id: s.id, username: s.username, displayName: s.displayName, avatar: s.avatar,
    email: s.email, picture: await pictureOf(ctx, s),
    academicYear: s.academicYear, xp: s.xp, level: levelOf(s.xp), streak: s.streak,
    leaderboardOptIn: s.leaderboardOptIn === 1, plan: s.plan,
  };
}


/* ---------- تسجيل الدخول بجوجل (Google Identity Services) ----------
   بيشتغل بس لما صاحب المنصة يحط GOOGLE_CLIENT_ID في متغيرات البيئة
   (Railway Variables) ويضيف دومين الموقع في Authorized JavaScript origins
   في Google Cloud Console. من غيره الواجهة بتقول كده بصراحة ومفيش زرار وهمي.
   التوكن اللي جاي من جوجل بيتحقق منه على السيرفر بتوقيع جوجل نفسه (JWKS). */
/* Client ID بتاع مشروع Google Cloud بتاع المنصة (maarifa) — ده معرّف
   عام مش سر، وبيظهر في المتصفح أصلًا. محطوط كقيمة افتراضية عشان زرار
   تسجيل جوجل يظهر ويشتغل على طول في أي نسخة من غير إعداد إضافي.
   لوحة تحكم الإدارة تقدر تغيّره أو تفضّيه (app_settings) وده بيغلّب
   القيمة الافتراضية. الدومين لازم يكون مضاف في Authorized JavaScript
   origins في Google Cloud Console عشان جوجل تقبل تسجيل الدخول منه. */
const DEFAULT_GOOGLE_CLIENT_ID =
  "810449536478-bbf5qqdh7h4jcqng8qo49khuuofr8og7.apps.googleusercontent.com";

async function googleClientId(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, "google_client_id"));
  return row ? row.value.trim() : DEFAULT_GOOGLE_CLIENT_ID;
}

interface GoogleProfile { sub: string; email: string; name: string; picture: string }

type GoogleJwk = { kid?: string; kty?: string; n?: string; e?: string; alg?: string; use?: string };
let googleCertsCache: { keys: GoogleJwk[]; expiresAt: number } | null = null;

async function verifyGoogleCredential(ctx: Ctx, credential: string): Promise<GoogleProfile> {
  const clientId = await googleClientId(ctx);
  if (!clientId)
    throw new Error("تسجيل الدخول بجوجل مش مفعّل لسه: صاحب المنصة محتاج يحط Google Client ID في لوحة تحكم الإدارة أو متغيرات Railway الأول.");
  const parts = credential.split(".");
  if (parts.length !== 3) throw new Error("توكن جوجل مش صالح، جرّب تاني.");
  const decode = (part: string) =>
    JSON.parse(new TextDecoder().decode(
      Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")),
        (c) => c.charCodeAt(0)))) as Record<string, unknown>;
  let header: Record<string, unknown>, payload: Record<string, unknown>;
  try { header = decode(parts[0] ?? ""); payload = decode(parts[1] ?? ""); }
  catch { throw new Error("توكن جوجل مش صالح، جرّب تاني."); }
  if (header.alg !== "RS256") throw new Error("توكن جوجل مش صالح، جرّب تاني.");

  if (!googleCertsCache || googleCertsCache.expiresAt < Date.now()) {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error("ما قدرناش نتحقق من حساب جوجل دلوقتي، جرّب تاني.");
    const data = (await res.json()) as { keys?: GoogleJwk[] };
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    googleCertsCache = { keys: data.keys ?? [], expiresAt: Date.now() + maxAge * 1000 };
  }
  const jwk = googleCertsCache.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("ما قدرناش نتحقق من حساب جوجل دلوقتي، جرّب تاني.");
  const key = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(
    atob((parts[2] ?? "").replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil((parts[2] ?? "").length / 4) * 4, "=")),
      (c) => c.charCodeAt(0));
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", key, signature,
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!valid) throw new Error("توكن جوجل مش صالح، جرّب تاني.");

  const iss = String(payload.iss ?? "");
  if (iss !== "accounts.google.com" && iss !== "https://accounts.google.com")
    throw new Error("توكن جوجل مش صالح، جرّب تاني.");
  if (String(payload.aud ?? "") !== clientId)
    throw new Error("حساب جوجل ده مش مربوط بالمنصة دي.");
  if (Number(payload.exp ?? 0) * 1000 < Date.now())
    throw new Error("جلسة جوجل انتهت، اختر حسابك تاني.");
  const email = String(payload.email ?? "").trim().toLowerCase();
  if (!payload.sub || !email || payload.email_verified !== true)
    throw new Error("حساب جوجل لازم يكون بريده مؤكد عشان تسجل بيه.");
  return {
    sub: String(payload.sub), email,
    name: String(payload.name ?? "").trim().slice(0, 60),
    picture: String(payload.picture ?? "").slice(0, 500),
  };
}

const AI_DAILY_LIMIT = 40;
export const PLAN_LIMITS_DEFAULT: Record<string, number> = {
  FREE: 40, PLUS: 120, EXTRA: 250, PRO: 500,
};
async function planDailyLimit(ctx: Ctx, studentId: number): Promise<number> {
  const db = ctx.db<typeof schema>();
  const [st] = await db.select({ plan: schema.students.plan }).from(schema.students)
    .where(eq(schema.students.id, studentId));
  const plan = (st?.plan ?? "FREE").toUpperCase();
  const [row] = await db.select().from(schema.appSettings)
    .where(eq(schema.appSettings.key, `ai_limit_${plan}`));
  const n = row ? Number(row.value) : NaN;
  return Number.isFinite(n) && n > 0 ? n : (PLAN_LIMITS_DEFAULT[plan] ?? AI_DAILY_LIMIT);
}
async function teacherPrefsOf(ctx: Ctx, studentId: number) {
  const [row] = await ctx.db<typeof schema>().select().from(schema.teacherPrefs)
    .where(eq(schema.teacherPrefs.studentId, studentId));
  return row ?? {
    studentId, teacherName: "MAARIFA ONE", specialist: "auto", dialect: "مصري",
    explainStyle: "خطوة بخطوة بأمثلة", speed: "متوسطة", difficulty: "حسب مستواي",
    personality: "مشجع وصبور", visual: "أمثلة وجداول عند الحاجة", voiceRate: 100,
  };
}
async function checkAiLimit(ctx: Ctx, studentId: number) {
  const db = ctx.db<typeof schema>();
  const today = todayCairo();
  const [row] = await db.select().from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.studentId, studentId), eq(schema.aiUsage.date, today)));
  const count = row?.count ?? 0;
  const limit = await planDailyLimit(ctx, studentId);
  if (count >= limit)
    throw new Error(`وصلت لحد استخدام الذكاء الاصطناعي النهاردة في باقتك (${limit} مرة). ارجع بكرة، أو كمّل حل النماذج وكتب التقييمات.`);
  if (row) await db.update(schema.aiUsage).set({ count: count + 1 })
    .where(and(eq(schema.aiUsage.studentId, studentId), eq(schema.aiUsage.date, today)));
  else await db.insert(schema.aiUsage).values({ studentId, date: today, count: 1 });
  return limit - count - 1;
}

const tokenArg = z.string().max(200).optional();
const adminTokenArg = z.string().min(20).max(200).optional();
const studentSchema = z.object({
  id: z.number(), username: z.string(), displayName: z.string(), avatar: z.string(),
  email: z.string(), picture: z.string(),
  academicYear: z.string(), xp: z.number(), level: z.number(), streak: z.number(),
  leaderboardOptIn: z.boolean(), plan: z.string(),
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

/* ---------- تحدي صديق مباشر على نفس النموذج ---------- */
type Challenge = typeof schema.challenges.$inferSelect;

const challengeCode = () => {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
};

async function challengeView(ctx: Ctx, challenge: Challenge, meId: number) {
  const db = ctx.db<typeof schema>();
  const parts = await db.select().from(schema.challengeParticipants)
    .where(eq(schema.challengeParticipants.challengeId, challenge.id))
    .orderBy(asc(schema.challengeParticipants.id));
  const participants = [];
  for (const p of parts) {
    const [s] = await db.select().from(schema.students)
      .where(eq(schema.students.id, p.studentId));
    participants.push({
      studentId: p.studentId,
      displayName: s?.displayName ?? "طالب",
      avatar: s?.avatar ?? "bird",
      picture: s ? await pictureOf(ctx, s) : "",
      isMe: p.studentId === meId,
      finished: p.finishedAt !== null,
      total: p.total, correct: p.correct, scorePct: p.scorePct,
    });
  }
  const finished = participants.filter((p) => p.finished);
  const done = participants.length >= challenge.maxPlayers && finished.length >= challenge.maxPlayers;
  const best = done ? Math.max(...finished.map((p) => p.scorePct)) : -1;
  const winners = done ? finished.filter((p) => p.scorePct === best) : [];
  return {
    id: challenge.id, code: challenge.code,
    subject: challenge.subject,
    subjectName: MODELS.subjects.find((s) => s.id === challenge.subject)?.name ?? challenge.subject,
    modelIndex: challenge.modelIndex,
    isCreator: challenge.creatorId === meId,
    participants,
    maxPlayers: challenge.maxPlayers,
    timeLimitMinutes: challenge.timeLimitMinutes,
    status: done ? "done" : participants.length < challenge.maxPlayers ? "waiting" : "playing",
    winnerNames: winners.map((w) => w.displayName),
    iWon: winners.some((w) => w.isMe) && winners.length === 1,
    draw: done && winners.length > 1,
    createdAt: challenge.createdAt.toISOString(),
  };
}

const challengeSchema = z.object({
  id: z.number(), code: z.string(), subject: z.string(), subjectName: z.string(),
  modelIndex: z.number(), isCreator: z.boolean(),
  participants: z.array(z.object({
    studentId: z.number(), displayName: z.string(), avatar: z.string(), picture: z.string(),
    isMe: z.boolean(), finished: z.boolean(),
    total: z.number(), correct: z.number(), scorePct: z.number(),
  })),
  maxPlayers: z.number(), timeLimitMinutes: z.number(),
  status: z.string(), winnerNames: z.array(z.string()),
  iWon: z.boolean(), draw: z.boolean(), createdAt: z.string(),
});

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
        nextTasks: z.array(z.object({ id: z.number(), title: z.string(), subject: z.string(), date: z.string() })),
        continueLesson: z.object({ subjectId: z.string(), subjectName: z.string(), lessonKey: z.string(), lessonTitle: z.string() }).nullable(),
        recommendation: z.string(),
        weekAttempts: z.number(), weekAvg: z.number(), focusMinutes: z.number(),
        academyDone: z.number(), certificates: z.number(),
      }).nullable(),
      leaderboard: z.array(z.object({ displayName: z.string(), avatar: z.string(), picture: z.string(), xp: z.number(), level: z.number() })),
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
        const upcoming = await db.select().from(schema.tasks)
          .where(and(eq(schema.tasks.studentId, student.id), eq(schema.tasks.done, 0)))
          .orderBy(asc(schema.tasks.date), asc(schema.tasks.id)).limit(5);
        const doneSet = new Set(progress.map((p) => p.lessonKey));
        let continueLesson = null;
        outer: for (const s of CURRICULUM) for (const u of s.term1) for (const l of u.lessons) {
          if (!doneSet.has(l.key)) {
            continueLesson = { subjectId: s.id, subjectName: s.name, lessonKey: l.key, lessonTitle: l.title };
            break outer;
          }
        }
        const weekAgo = Date.now() - 7 * 86400000;
        const weekAttemptsList = attempts.filter((a) => a.createdAt.getTime() >= weekAgo);
        const focusRows = await db.select().from(schema.focusSessions)
          .where(eq(schema.focusSessions.studentId, student.id));
        const academyRows = await db.select().from(schema.academyProgress)
          .where(eq(schema.academyProgress.studentId, student.id));
        const certRows = await db.select().from(schema.academyCertificates)
          .where(eq(schema.academyCertificates.studentId, student.id));
        const sp = [...bySubject.entries()].map(([subject, v]) => ({
          subject, name: nameOf(subject), attempts: v.n, avgScore: Math.round(v.sum / v.n),
        })).sort((a, b) => b.attempts - a.attempts);
        const weakest = [...sp].sort((a, b) => a.avgScore - b.avgScore)[0];
        dashboard = {
          nextTasks: upcoming.map((t) => ({ id: t.id, title: t.title, subject: t.subject, date: t.date })),
          continueLesson,
          recommendation: mistakes.length > 0
            ? `عندك ${mistakes.length} خطأ مفتوح في دفتر الأخطاء — راجعهم الأول قبل ما تحل نموذج جديد.`
            : weakest && weakest.avgScore < 70
              ? `أضعف مادة عندك دلوقتي ${weakest.name} (متوسط ${weakest.avgScore}٪) — حل نموذجًا استرشاديًا فيها النهاردة.`
              : continueLesson
                ? `كمّل من درس «${continueLesson.lessonTitle}» في ${continueLesson.subjectName} وبعدها حل أسئلة عليه.`
                : "خلّصت دروس الترم الأول — ركّز على النماذج الاسترشادية والمراجعة.",
          weekAttempts: weekAttemptsList.length,
          weekAvg: weekAttemptsList.length
            ? Math.round(weekAttemptsList.reduce((n, a) => n + a.scorePct, 0) / weekAttemptsList.length) : 0,
          focusMinutes: focusRows.reduce((n, f) => n + f.minutes, 0),
          academyDone: academyRows.length,
          certificates: certRows.length,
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
            { id: "first", title: "أول خطوة", icon: "sprout", earned: attempts.length >= 1, hint: "حل أول نموذج أو امتحان" },
            { id: "models10", title: "صياد النماذج", icon: "target", earned: modelsSolved >= 10, hint: "حل 10 نماذج استرشادية" },
            { id: "models50", title: "بطل النماذج", icon: "trophy", earned: modelsSolved >= 50, hint: "حل 50 نموذجًا استرشاديًا" },
            { id: "streak7", title: "أسبوع نار", icon: "flame", earned: student.streak >= 7, hint: "7 أيام مذاكرة ورا بعض" },
            { id: "lessons20", title: "مذاكر جد", icon: "curriculum", earned: progress.length >= 20, hint: "خلّص 20 درسًا من المنهج" },
            { id: "xp1000", title: "ألف نقطة", icon: "star", earned: student.xp >= 1000, hint: "اجمع 1000 نقطة XP" },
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
        student: student ? await publicStudent(ctx, student) : null,
        isOwner: ctx.viewer?.isOwner === true,
        dashboard,
        leaderboard: await Promise.all(leaders.map(async (s) => ({
          displayName: s.displayName, avatar: s.avatar, picture: await pictureOf(ctx, s),
          xp: s.xp, level: levelOf(s.xp),
        }))),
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
      avatar: z.string().max(8).default("bird"),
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
        token, studentId: student.id, expiresAt: Date.now() + SESSION_MS,
      });
      ctx.invalidateQueries();
      return { token, recoveryCode, student: await publicStudent(ctx, student) };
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
        token, studentId: student.id, expiresAt: Date.now() + SESSION_MS,
      });
      const fresh = await touchStreak(ctx, student);
      ctx.invalidateQueries();
      return { token, student: await publicStudent(ctx, fresh) };
    },
  }),


  getGoogleConfig: defineAction({
    description: "هل تسجيل الدخول بجوجل مفعّل؟ بيرجع Google Client ID العام لو صاحب المنصة ظبطه، وإلا فاضي والواجهة بتقول كده بصراحة.",
    request: z.object({}),
    response: z.object({ clientId: z.string() }),
    async handler(ctx) {
      return { clientId: await googleClientId(ctx) };
    },
  }),

  googleLogin: defineAction({
    description: "تسجيل الدخول أو إنشاء حساب بحساب جوجل: بيتحقق من توكن جوجل على السيرفر، وبيملأ الاسم والبريد والصورة من حساب جوجل تلقائيًا.",
    request: z.object({ credential: z.string().min(20).max(5000) }),
    response: z.object({ token: z.string(), student: studentSchema, isNew: z.boolean() }),
    async handler(ctx, args) {
      const profile = await verifyGoogleCredential(ctx, args.credential);
      const db = ctx.db<typeof schema>();
      let [student] = await db.select().from(schema.students)
        .where(eq(schema.students.googleSub, profile.sub));
      if (!student) {
        const [byEmail] = await db.select().from(schema.students)
          .where(eq(schema.students.email, profile.email));
        student = byEmail;
      }
      let isNew = false;
      if (student) {
        const [updated] = await db.update(schema.students).set({
          email: profile.email, googleSub: profile.sub, googlePicture: profile.picture,
        }).where(eq(schema.students.id, student.id)).returning();
        student = updated ?? student;
      } else {
        isNew = true;
        const base = (profile.email.split("@")[0] ?? "student")
          .toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 24) || "student";
        let username = base.length >= 3 ? base : `${base}2027`;
        for (let i = 1; ; i++) {
          const [taken] = await db.select().from(schema.students)
            .where(eq(schema.students.username, username));
          if (!taken) break;
          username = `${base.slice(0, 24)}${i + 1}`;
        }
        const salt = rand(12);
        const [created] = await db.insert(schema.students).values({
          username,
          displayName: profile.name || base,
          passHash: await sha(salt + rand(24)),
          salt,
          recoveryHash: await sha(salt + rand(24)),
          avatar: "bird",
          email: profile.email,
          googleSub: profile.sub,
          googlePicture: profile.picture,
          streak: 1,
          lastActiveDate: todayCairo(),
        }).returning();
        if (!created) throw new Error("حصلت مشكلة في إنشاء الحساب بجوجل.");
        student = created;
      }
      const token = rand(32);
      await db.insert(schema.sessions).values({
        token, studentId: student.id, expiresAt: Date.now() + SESSION_MS,
      });
      const fresh = await touchStreak(ctx, student);
      ctx.invalidateQueries();
      return { token, student: await publicStudent(ctx, fresh), isNew };
    },
  }),


  /* ---------- باسورد لوحة تحكم الإدارة ---------- */
  adminPasswordStatus: defineAction({
    description: "هل باسورد لوحة تحكم الإدارة اتعمل قبل كده ولا لسه أول مرة (المالك فقط).",
    request: z.object({}),
    response: z.object({ configured: z.boolean(), lockedUntil: z.number() }),
    async handler(ctx) {
      requireOwner(ctx);
      const cred = await adminCredential(ctx);
      return {
        configured: cred !== null,
        lockedUntil: cred && cred.lockedUntil > Date.now() ? cred.lockedUntil : 0,
      };
    },
  }),

  adminSetupPassword: defineAction({
    description: "إنشاء باسورد لوحة تحكم الإدارة أول مرة وفتح اللوحة (المالك فقط).",
    request: z.object({
      password: z.string().min(8).max(100),
      confirmPassword: z.string().min(8).max(100),
      setupCode: z.string().max(200).optional(),
    }),
    response: z.object({ adminToken: z.string(), expiresAt: z.number() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      if (!verifyAdminSetupCode(args.setupCode))
        throw new Error("كود إعداد الإدارة غلط أو مش متظبط. صاحب المنصة بيحط ADMIN_SETUP_CODE في متغيرات Railway الأول.");
      if (args.password !== args.confirmPassword)
        throw new Error("الباسورد وتأكيده مش زي بعض.");
      if (await adminCredential(ctx))
        throw new Error("باسورد الإدارة معمول قبل كده، اكتبه عشان تفتح اللوحة.");
      const salt = rand(16);
      const inserted = await ctx.db<typeof schema>().insert(schema.adminCredentials)
        .values({ id: 1, salt, passHash: await hashAdminPassword(args.password, salt) })
        .onConflictDoNothing()
        .returning({ id: schema.adminCredentials.id });
      if (!inserted.length)
        throw new Error("باسورد الإدارة معمول قبل كده، اكتبه عشان تفتح اللوحة.");
      return createAdminSession(ctx);
    },
  }),

  adminUnlock: defineAction({
    description: "فتح لوحة تحكم الإدارة بكتابة الباسورد (المالك فقط، والمحاولات الغلط بتتقفل مؤقتًا).",
    request: z.object({ password: z.string().min(1).max(100) }),
    response: z.object({ adminToken: z.string(), expiresAt: z.number() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      await verifyAdminPassword(ctx, args.password);
      return createAdminSession(ctx);
    },
  }),

  adminLock: defineAction({
    description: "قفل لوحة تحكم الإدارة وإنهاء جلسة الإدارة الحالية (المالك فقط).",
    request: z.object({ adminToken: adminTokenArg }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireOwner(ctx);
      if (args.adminToken)
        await ctx.db<typeof schema>().delete(schema.adminSessions)
          .where(eq(schema.adminSessions.tokenHash, await sha(args.adminToken)));
      return { ok: true };
    },
  }),

  adminChangePassword: defineAction({
    description: "تغيير باسورد لوحة تحكم الإدارة بالباسورد الحالي، وقفل كل الجلسات التانية (المالك فقط).",
    request: z.object({
      adminToken: adminTokenArg,
      currentPassword: z.string().min(1).max(100),
      newPassword: z.string().min(8).max(100),
      confirmPassword: z.string().min(8).max(100),
    }),
    response: z.object({ adminToken: z.string(), expiresAt: z.number() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      if (args.newPassword !== args.confirmPassword)
        throw new Error("الباسورد الجديد وتأكيده مش زي بعض.");
      await verifyAdminPassword(ctx, args.currentPassword);
      const salt = rand(16);
      const db = ctx.db<typeof schema>();
      await db.update(schema.adminCredentials).set({
        salt,
        passHash: await hashAdminPassword(args.newPassword, salt),
        failedAttempts: 0, lockedUntil: 0, updatedAt: new Date(),
      }).where(eq(schema.adminCredentials.id, 1));
      await db.delete(schema.adminSessions);
      return createAdminSession(ctx);
    },
  }),

  adminSetGoogleClientId: defineAction({
    description: "حفظ Google Client ID من لوحة تحكم الإدارة لتفعيل تسجيل الدخول بجوجل (المالك وباسورد الإدارة).",
    request: z.object({ adminToken: adminTokenArg, clientId: z.string().trim().max(200) }),
    response: z.object({ clientId: z.string() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      if (args.clientId && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(args.clientId))
        throw new Error("الـ Client ID شكله مش مظبوط، لازم ينتهي بـ .apps.googleusercontent.com");
      const db = ctx.db<typeof schema>();
      await db.insert(schema.appSettings)
        .values({ key: "google_client_id", value: args.clientId })
        .onConflictDoUpdate({ target: schema.appSettings.key, set: { value: args.clientId } });
      ctx.invalidateQueries();
      return { clientId: args.clientId };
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
      plan: z.string().max(10).default("FREE"),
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
      return { student: await publicStudent(ctx, updated ?? student) };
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
    description: "تسليم محاولة نموذج رسمي أو امتحان AI تدريبي: التصحيح والتحقق من استحقاق XP على الخادم من بياناته، من غير اعتماد على أي أرقام من العميل، والنقاط على التحسّن فقط.",
    request: z.object({
      token: tokenArg,
      kind: z.enum(["model", "ai_exam"]),
      subject: z.string().max(30).default(""),
      ref: z.string().max(60).default(""),
      title: z.string().max(160).default(""),
      examId: z.number().int().min(0).default(0),
      answers: z.array(z.object({
        num: z.string().max(20),
        chosen: z.number().int().min(-1).max(10).default(-1),
        selfGrade: z.enum(["correct", "partial", "wrong", ""]).default(""),
      })).max(120),
      elapsedSeconds: z.number().int().min(0).max(86400).default(0),
      mistakes: z.array(z.object({
        question: z.string().max(2000), correctAnswer: z.string().max(2000),
        myAnswer: z.string().max(500),
      })).max(80).default([]),
    }),
    response: z.object({
      total: z.number(), correct: z.number(), scorePct: z.number(), xpEarned: z.number(),
      cheatPenalty: z.number(), cheatWarning: z.string(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const writtenByQuestion = new Map(
        args.mistakes.map((m) => [m.question, m.myAnswer]));
      let total = 0, correct = 0, xpEarned = 0;
      let subject = args.subject, ref = args.ref, title = args.title;
      let mistakes: { question: string; correctAnswer: string; myAnswer: string }[] = [];

      if (args.kind === "model") {
        const meta = MODELS.subjects.find((x) => x.id === args.subject);
        const index = Number(args.ref);
        if (!meta || !Number.isInteger(index) || index < 0 ||
            index >= (MODELS.models[args.subject]?.length ?? 0))
          throw new Error("النموذج مش موجود.");
        const g = gradeModelAnswers(args.subject, index, args.answers, writtenByQuestion);
        if (g.answered === 0) throw new Error("جاوب على سؤال واحد على الأقل قبل التسليم.");
        total = g.total; correct = g.correct; mistakes = g.mistakes;
        title = `${meta.name} — النموذج ${index + 1}`;
        xpEarned = await awardModelXp(ctx, student.id, args.subject, index, g);
      } else {
        /* امتحان AI: الأسئلة والإجابات الصحيحة من السيرفر، وبيتسلم مرة واحدة */
        const [exam] = await db.select().from(schema.aiExams).where(and(
          eq(schema.aiExams.id, args.examId),
          eq(schema.aiExams.studentId, student.id)));
        if (!exam) throw new Error("الامتحان مش موجود، ولّد امتحان جديد.");
        if (exam.submittedAt) throw new Error("الامتحان ده اتسلم قبل كده.");
        const questions = JSON.parse(exam.questions) as {
          type: string; text: string; options: string[];
          correct: number; answer: string;
        }[];
        const byNum = new Map(args.answers.map((a) => [a.num, a]));
        let mcqCorrect = 0, answered = 0;
        questions.forEach((q, i) => {
          const a = byNum.get(String(i));
          if (!a) return;
          if (q.options.length > 0 && q.correct >= 0) {
            if (a.chosen < 0) return;
            answered++; total++;
            if (a.chosen === q.correct) { correct++; mcqCorrect++; }
            else mistakes.push({
              question: q.text,
              correctAnswer: q.options[q.correct] ?? q.answer,
              myAnswer: q.options[a.chosen] ?? "",
            });
          } else if (a.selfGrade) {
            answered++; total++;
            if (a.selfGrade === "correct") correct++;
            else {
              if (a.selfGrade === "partial") correct += 0.5;
              mistakes.push({
                question: q.text, correctAnswer: q.answer,
                myAnswer: writtenByQuestion.get(q.text) ?? "",
              });
            }
          }
        });
        if (answered === 0) throw new Error("جاوب على سؤال واحد على الأقل قبل التسليم.");
        correct = Math.round(correct);
        const claimed = await db.update(schema.aiExams)
          .set({ submittedAt: new Date() })
          .where(and(
            eq(schema.aiExams.id, exam.id),
            sql`${schema.aiExams.submittedAt} IS NULL`))
          .returning({ id: schema.aiExams.id });
        if (!claimed.length) throw new Error("الامتحان ده اتسلم قبل كده.");
        subject = exam.subject; ref = exam.topic || "عام";
        title = `امتحان تدريبي AI — ${exam.subject}${exam.topic ? ` (${exam.topic})` : ""}`;
        const wanted = mcqCorrect * 2 +
          (answered >= Math.ceil(questions.length / 2) ? 20 : 0);
        const remainingCap = Math.max(0, 120 - await xpRecent(ctx, student.id, "ai_exam"));
        xpEarned = await awardXp(ctx, student.id, "ai_exam",
          `exam:${exam.id}`, Math.min(wanted, remainingCap));
      }

      const scorePct = total > 0 ? Math.round((correct / total) * 100) : 0;
      await db.insert(schema.attempts).values({
        studentId: student.id, kind: args.kind, subject, ref,
        title, total, correct, scorePct, xpEarned,
      });
      for (const m of mistakes.slice(0, 40)) {
        await db.insert(schema.mistakes).values({
          studentId: student.id, subject, ref,
          question: m.question, correctAnswer: m.correctAnswer, myAnswer: m.myAnswer,
        });
      }
      /* حل سريع مستحيل: أقل من ثانيتين للسؤال في محاولة كبيرة */
      let cheatPenalty = 0;
      let cheatWarning = "";
      if (total >= 10 && args.elapsedSeconds > 0 && args.elapsedSeconds < total * 2) {
        const pen = await applyCheatPenalty(ctx, student.id, "too_fast",
          `حل ${total} سؤال في ${args.elapsedSeconds} ثانية`, title);
        cheatPenalty = pen.points;
        cheatWarning = `تحذير غش: الحل كان أسرع من الممكن (${total} سؤال في ${args.elapsedSeconds} ثانية)، فاتخصم ${pen.points} نقطة من نقاطك واتسجل في سجل الخصم.`;
      }
      ctx.invalidateQueries();
      return { total, correct, scorePct, xpEarned, cheatPenalty, cheatWarning };
    },
  }),

  reportCheatSign: defineAction({
    description: "تسجيل علامة غش واحدة (فتح الحل قبل الإجابة أو لصق إجابة) وخصم نقاط فورًا مع تحذير وسجل خصم.",
    request: z.object({
      token: tokenArg,
      kind: z.enum(["open_solution", "paste_answer"]),
      detail: z.string().max(300).default(""),
      context: z.string().max(200).default(""),
    }),
    response: z.object({
      points: z.number(), xp: z.number(), warning: z.string(), totalPenalties: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const pen = await applyCheatPenalty(ctx, student.id, args.kind, args.detail, args.context);
      const rows = await ctx.db<typeof schema>().select().from(schema.cheatPenalties)
        .where(eq(schema.cheatPenalties.studentId, student.id));
      ctx.invalidateQueries();
      const reason = args.kind === "open_solution"
        ? "فتحت الحل النموذجي قبل ما تجاوب" : "لصقت إجابة جاهزة بدل ما تكتب حلك";
      return {
        points: pen.points, xp: pen.xp,
        warning: `تحذير غش: ${reason}، فاتخصم ${pen.points} نقطة من نقاطك (بقيت ${pen.xp} XP) واتسجلت في سجل الخصم. حتى علامة واحدة بتخصم.`,
        totalPenalties: rows.length,
      };
    },
  }),

  getLeaderboard: defineAction({
    description: "لوحة الأوائل مرتبة بالنقاط XP تنازليًا مع ترتيب الطالب وسجل خصم نقاط الغش الخاص به.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      rows: z.array(z.object({
        rank: z.number(), displayName: z.string(), avatar: z.string(), picture: z.string(),
        xp: z.number(), level: z.number(), isMe: z.boolean(),
      })),
      myRank: z.number(), myXp: z.number(), optedIn: z.boolean(), totalStudents: z.number(),
      penalties: z.array(z.object({
        id: z.number(), kind: z.string(), detail: z.string(),
        context: z.string(), points: z.number(), createdAt: z.string(),
      })),
      totalDeducted: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let me: Student | null = null;
      if (args.token) { try { me = await authStudent(ctx, args.token); } catch { me = null; } }
      const leaders = await db.select().from(schema.students)
        .where(eq(schema.students.leaderboardOptIn, 1))
        .orderBy(desc(schema.students.xp), asc(schema.students.id)).limit(50);
      const rows = await Promise.all(leaders.map(async (s, i) => ({
        rank: i + 1, displayName: s.displayName, avatar: s.avatar,
        picture: await pictureOf(ctx, s),
        xp: s.xp, level: levelOf(s.xp), isMe: me?.id === s.id,
      })));
      let penalties: typeof schema.cheatPenalties.$inferSelect[] = [];
      if (me) penalties = await db.select().from(schema.cheatPenalties)
        .where(eq(schema.cheatPenalties.studentId, me.id))
        .orderBy(desc(schema.cheatPenalties.id)).limit(50);
      const all = await db.select({ id: schema.students.id, xp: schema.students.xp })
        .from(schema.students).orderBy(desc(schema.students.xp), asc(schema.students.id));
      return {
        rows,
        totalStudents: all.length,
        myRank: me ? (rows.find((r) => r.isMe)?.rank ??
          (all.findIndex((s) => s.id === me.id) + 1)) : 0,
        myXp: me?.xp ?? 0,
        optedIn: me?.leaderboardOptIn === 1,
        penalties: penalties.map((p) => ({
          id: p.id, kind: p.kind, detail: p.detail, context: p.context,
          points: p.points, createdAt: p.createdAt.toISOString(),
        })),
        totalDeducted: penalties.reduce((n, p) => n + p.points, 0),
      };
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
      const isCorrect = args.chosen === daily.correct;
      /* دفتر النقاط هو الحكم: مرة واحدة في اليوم حتى مع طلبات متوازية */
      const xpEarned = await awardXp(ctx, student.id, "daily", todayCairo(),
        isCorrect ? 15 : 3);
      if (xpEarned > 0) {
        await db.insert(schema.attempts).values({
          studentId: student.id, kind: "daily", subject: daily.subject, ref: todayCairo(),
          title: `تحدي اليوم — ${daily.subjectName}`, total: 1,
          correct: isCorrect ? 1 : 0, scorePct: isCorrect ? 100 : 0, xpEarned,
        });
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
      const validLesson = CURRICULUM.some((sub) =>
        sub.term1.some((u) => u.lessons.some((l) => l.key === args.lessonKey)));
      if (!validLesson) throw new Error("الدرس مش موجود في المنهج.");
      let xpEarned = 0;
      if (args.done) {
        const [existing] = await db.select().from(schema.lessonProgress).where(and(
          eq(schema.lessonProgress.studentId, student.id),
          eq(schema.lessonProgress.lessonKey, args.lessonKey)));
        if (!existing)
          await db.insert(schema.lessonProgress)
            .values({ studentId: student.id, lessonKey: args.lessonKey });
        /* مرة واحدة في العمر لكل درس، حتى لو ألغى الإكمال وكمّل تاني */
        xpEarned = await awardXp(ctx, student.id, "lesson", args.lessonKey, 10);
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
      if (args.done && task.done === 0 &&
          await xpRecent(ctx, student.id, "task") < 30)
        await awardXp(ctx, student.id, "task", `task:${task.id}`, 5);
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
    description: "إضافة بطاقات مراجعة يدويًا أو من توليد Ma3refa AI.",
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
      if (args.knew && card.dueDate <= todayCairo() && box > card.box &&
          await xpRecent(ctx, student.id, "flashcard") < 20)
        await awardXp(ctx, student.id, "flashcard", `card:${card.id}:box:${box}`, 1);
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

  /* ---------- Ma3refa AI ---------- */
  aiChat: defineAction({
    description: "Ma3refa AI: مدرس يشرح، حلّال مسائل خطوة بخطوة (نص أو صورة)، شرح مبسط، أو مراجعة — بالعربية المصرية أو الفصحى.",
    request: z.object({
      token: tokenArg,
      mode: z.enum(["teacher", "solver", "explain", "revision", "teachback", "solve", "ask", "quiz", "analyze", "summarize", "coding", "programmer", "research", "translator", "planner", "projects", "career", "creative", "writing", "whatif", "multiagent", "reverse"]),
      message: z.string().trim().min(1).max(4000),
      subject: z.string().max(80).default(""),
      level: z.enum(["simple", "beginner", "intermediate", "advanced", "pro"]).default("intermediate"),
      style: z.enum(["masri", "fusha"]).default("masri"),
      term: z.number().int().min(1).max(2).default(1),
      image: z.object({ dataBase64: z.string().max(8_000_000), mimeType: z.string().max(50) }).optional(),
    }),
    response: z.object({ reply: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const modeGuide: Record<string, string> = {
        teacher: "أنت مدرسه الشخصي. رد على أي رسالة يكتبها الطالب مهما كانت: لو طلب شرح درس اشرحه من الصفر بعناوين وخطوات وأمثلة محلولة وغلطات شائعة، ولو طلب مسألة حلها معاه خطوة بخطوة واشرح ليه كل خطوة، ولو كمل كلامه على شرح فات كمل من حيث وقفت في المحادثة. الشرح يكون كاملًا بطول ما يحتاجه الموضوع، مش ردًا قصيرًا جاهزًا، وفي الآخر اسأله سؤال متابعة واحد يتأكد إنه فهم.",
        solver: "حل المسألة خطوة بخطوة واشرح ليه كل خطوة لازمة، وفي الآخر اكتب الإجابة النهائية بوضوح. لو في طريقة حل تانية مختصرة اذكرها باختصار.",
        explain: "اشرح الفكرة بطريقة مختلفة تمامًا وبمثال بسيط جدًا كأنك بتكلم صاحبك، من غير مصطلحات معقدة.",
        revision: "اعمل ملخص مراجعة سريع: أهم النقاط، القوانين أو القواعد، وأكتر غلطات شائعة، في نقاط قصيرة.",
        teachback: "الطالب هيشرح لك الفكرة بكلامه. قيّم شرحه: إيه الصح، إيه الناقص أو الغلط، وصححه بلطف، واسأله سؤال متابعة واحد.",
        solve: "حل المسألة خطوة بخطوة واشرح ليه كل خطوة لازمة، وفي الآخر اكتب الإجابة النهائية بوضوح.",
        ask: "جاوب على سؤال الطالب مباشرة وببساطة، ولو السؤال ناقص اطلب توضيحًا واحدًا محددًا.",
        quiz: "اعمل اختبارًا قصيرًا من 5 أسئلة متنوعة (اختيار من متعدد وصح وخطأ وأكمل) من غير ما تكتب الإجابات، وقول للطالب يبعت إجاباته عشان تصححها له.",
        analyze: "حلّل مستوى الطالب من اللي كتبه: نقاط القوة والضعف وإيه يراجعه الأول، من غير ما تخترع نتائج مش مذكورة.",
        summarize: "لخّص المحتوى اللي بعته الطالب أو الدرس المطلوب في نقاط مركزة: أهم الأفكار والتعريفات والقوانين، من غير إضافة معلومات من بره الملخص.",
        programmer: "أنت مساعد برمجة: اكتب كودًا نظيفًا مع شرح كل جزء، واذكر بديلًا واحدًا لو موجود، وادّي مثال تشغيل وتمرينًا صغيرًا. الكود بالإنجليزية والشرح بالعربية.",
        research: "أنت مساعد بحث علمي: نظّم الإجابة في مقدمة ونقاط وخاتمة، وفرّق بوضوح بين المعلومة المؤكدة وغير المؤكدة، وما تخترعش مصادر أو روابط؛ اقترح كلمات بحث للتحقق بدلًا من اختراع مرجع.",
        translator: "أنت مترجم: ترجم النص اللي يبعته الطالب للغة اللي يطلبها (أو للعربية لو ما حددش)، وبعد الترجمة اشرح أهم 3 كلمات أو تعبيرات صعبة باختصار.",
        planner: "أنت مخطط تعلم: اعمل خطة مذاكرة أو تعلم عملية بالأيام والمهام الصغيرة القابلة للتنفيذ، حسب الوقت المتاح اللي يذكره الطالب، من غير وعود غير واقعية.",
        projects: "أنت مساعد مشروعات: ساعد الطالب يخطط مشروعه خطوة بخطوة: الفكرة، الأدوات، تقسيم المهام، وأول خطوة عملية يعملها النهاردة، وراجع أي كود أو وصف يبعته.",
        coding: "أنت مدرس برمجة للمبتدئين: اشرح الكود سطرًا بسطر، اكتشف الأخطاء واشرح رسائل الخطأ، اقترح تحسينًا واحدًا، وادّي تمرينًا صغيرًا في الآخر. الكود نفسه بالإنجليزية والشرح بالعربية.",
        career: "أنت مساعد مهني: ساعد الطالب يكتشف المسارات المهنية المناسبة لميوله ومواده القوية، واشرح كل مسار: بيعمل إيه، المهارات المطلوبة، وإيه يبدأ يتعلمه دلوقتي في سنه، من غير وعود بمرتبات أو وظائف مضمونة.",
        creative: "أنت مساعد إبداعي: حوّل فكرة الطالب لمحتوى أو مشروع أو تصميم عملي: ادّيه 3 اتجاهات مختلفة، واختار معاه واحدًا واعمله خطة تنفيذ بخطوات وأدوات مجانية، ومثال جاهز يبدأ منه.",
        writing: "أنت مساعد كتابة: اكتب أو حسّن المقالات والتقارير والموضوعات اللي يطلبها الطالب ببنية واضحة (مقدمة وعرض وخاتمة)، وعلّمه ليه كل فقرة مكتوبة كده عشان يتعلم يكتب بنفسه، وما تكتبش واجبه كاملًا من غير شرح.",
        whatif: "أنت مستكشف (ماذا لو): جاوب على السؤال الافتراضي العلمي أو التقني بجدية: إيه اللي هيحصل خطوة بخطوة، إيه المؤكد علميًا وإيه التخمين، واربطه بمنهج الطالب لو ينفع، من غير تقديم التخمين كحقيقة.",
        multiagent: "أنت فريق وكلاء متخصصين بيشتغلوا معًا: قسّم الرد لأقسام معنونة بأسماء الوكلاء (المدرس، الباحث، المخطط، المراجع) كل واحد يعمل دوره في المهمة، وفي الآخر قسم (الخلاصة والخطوة الجاية) يجمع النتيجة في خطة واحدة قابلة للتنفيذ.",
        reverse: "أنت نظام تعلم عكسي: الطالب هيقولك مشروع أو هدف عملي عايز يعمله، وإنت تستخرج له المهارات والمعلومات اللازمة بالترتيب العكسي: ابدأ من النتيجة النهائية وارجع لورا لحد أول مهارة يتعلمها، وادّيه ترتيب تعلم ومدة تقريبية ومصدر تدريب لكل مهارة جوه المنصة لو موجود (أكاديمية البرمجة، النماذج، المنهج).",
      };
      const levelGuide: Record<string, string> = {
        simple: "مستوى الشرح: مبسط جدًا، كلمات سهلة وتشبيهات من الحياة اليومية ومن غير مصطلحات.",
        beginner: "مستوى الشرح: مبتدئ، عرّف كل مصطلح جديد أول ما يظهر وادّي مثالًا محلولًا لكل فكرة.",
        intermediate: "مستوى الشرح: متوسط، افترض الأساسيات معروفة وركّز على التطبيق والربط بين الأفكار.",
        advanced: "مستوى الشرح: متقدم، ادخل في التفاصيل والحالات الخاصة وطرق الحل البديلة.",
        pro: "مستوى الشرح: احترافي، عمق كامل بمصطلحات دقيقة ومناقشة للبدائل والمفاضلات.",
      };
      const prefs = await teacherPrefsOf(ctx, student.id);
      const system = [
        `أنت ${prefs.teacherName}، المدرس الرئيسي MAARIFA ONE في منصة مَعْرِفَة، مدرس ذكاء اصطناعي لطلاب الصف الثالث الإعدادي في مصر، منهج 2026/2027. ما فيش مدرسين بشر في المنصة.`,
        prefs.specialist === "auto"
          ? "حدّد مادة سؤال الطالب تلقائيًا واشرح بأسلوب المدرس المتخصص فيها (رياضيات، عربي، إنجليزي، علوم، فيزياء، كيمياء، أحياء، تاريخ، جغرافيا، برمجة، علوم حاسب، هندسة، أعمال، لغات)، وقول في أول ردك باختصار أنت بتشرح بصفتك مدرس أي مادة لو السؤال جديد."
          : `الطالب اختارك مدرسًا متخصصًا في: ${prefs.specialist}. اشرح بمعرفة وأسلوب متخصص في المادة دي، ولو سأل في مادة تانية جاوبه وحوّله بلطف للمدرس المتخصص فيها.`,
        `تفضيلات الطالب: اللهجة ${prefs.dialect}، أسلوب الشرح ${prefs.explainStyle}، سرعة الشرح ${prefs.speed}، مستوى الصعوبة ${prefs.difficulty}، شخصية التدريس ${prefs.personality}، الشرح البصري: ${prefs.visual}.`,
        "تابع تقدم الطالب من سياق المحادثة: حدّد نقاط ضعفه، ورشّح له درسًا أو تدريبًا مناسبًا، وكيّف الشرح حسب فهمه. ردودك مناسبة لسن طالب إعدادي، ومن غير محتوى ضار، ولو مش متأكد قول كده من غير اختراع مصادر.",
        args.style === "masri" ? "اتكلم بالعربية المصرية البسيطة." : "تحدث بالعربية الفصحى المبسطة.",
        modeGuide[args.mode] ?? "",
        levelGuide[args.level] ?? "",
        args.subject ? `المادة: ${args.subject}.` : "",
        args.term === 2
          ? "الطالب اختار الترم الثاني. كتب ودروس الترم الثاني الرسمية لم تُؤكَّد بعد على مكتبة الوزارة حتى 31 ديسمبر 2026، فاشرح المفاهيم العامة من غير ما تدّعي إنها منهج ترم ثانٍ مؤكد أو تذكر أرقام صفحات."
          : "الطالب في الترم الأول، فاشرح من منهج الترم الأول للصف الثالث الإعدادي 2026/2027.",
        "لا تخترع مراجع أو أرقام صفحات أو إعلانات رسمية. لو مش متأكد من معلومة قول إنك مش متأكد واقترح يراجع كتاب المدرسة.",
        "خليك مشجعًا وصبورًا زي مدرس حقيقي في حصة. ما تختصرش الشرح في سطرين: ادّي الشرح الكامل اللي يحتاجه السؤال، منظمًا بعناوين وخطوات مرقمة وأمثلة، ولو الطالب تايه ابدأ من الأساسيات.",
        "ممنوع استخدام الإيموجي نهائيًا في الرد.",
      ].join("\n");
      const images = args.image && (args.image.mimeType === "image/jpeg" || args.image.mimeType === "image/png")
        ? [{ dataBase64: args.image.dataBase64, mimeType: args.image.mimeType as "image/jpeg" | "image/png" }]
        : undefined;
      if (args.image && !images) throw new Error("الصورة لازم تكون JPG أو PNG.");
      const db0 = ctx.db<typeof schema>();
      const history = (await db0.select().from(schema.aiMessages)
        .where(eq(schema.aiMessages.studentId, student.id))
        .orderBy(desc(schema.aiMessages.id)).limit(12)).reverse();
      const transcript = history.length
        ? "المحادثة السابقة بينك وبين الطالب (كمل عليها وافهم رسالته الجديدة في سياقها):\n" +
          history.map((m) => `${m.role === "user" ? "الطالب" : "المدرس"}: ${m.body.slice(0, 1500)}`).join("\n") +
          "\n\nرسالة الطالب الجديدة:\n"
        : "";
      const reply = await ctx.inference.complete(transcript + args.message, {
        schema: z.string(), system, images, timeout_secs: 120,
      });
      const cleanReply = reply.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/ {2,}/g, " ");
      const db = ctx.db<typeof schema>();
      await db.insert(schema.aiMessages).values([
        { studentId: student.id, role: "user", mode: args.mode, body: args.message.slice(0, 4000) },
        { studentId: student.id, role: "ai", mode: args.mode, body: cleanReply.slice(0, 12000) },
      ]);
      ctx.invalidateQueries();
      return { reply: cleanReply, remaining };
    },
  }),

  aiHistory: defineAction({
    description: "آخر محادثات الطالب مع Ma3refa AI.",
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
      qtype: z.enum(["mixed", "mcq", "truefalse", "complete", "essay"]).default("mixed"),
    }),
    response: z.object({
      examId: z.number(),
      questions: z.array(z.object({
        type: z.string(), text: z.string(), options: z.array(z.string()),
        correct: z.number(), answer: z.string(), explanation: z.string(),
      })),
      remaining: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `اعمل امتحان تدريبي اختيار من متعدد لطالب ثالثة إعدادي مصري، مادة ${args.subject}` +
        (args.topic ? `، موضوع: ${args.topic}` : "، من منهج الترم الأول 2026/2027") +
        `، عدد الأسئلة ${args.count}، المستوى ${args.difficulty}. نوع الأسئلة: ${{ mixed: "متنوعة بين اختيار من متعدد وصح وخطأ وأكمل وعلل/اذكر/قارن", mcq: "اختيار من متعدد فقط (4 اختيارات)", truefalse: "صح وخطأ فقط (اختياران: صح، خطأ)", complete: "أكمل الفراغ فقط (options فاضية والإجابة النموذجية في answer)", essay: "مقالية قصيرة: علل واذكر وقارن ومسائل (options فاضية والإجابة النموذجية في answer)" }[args.qtype]}. لكل سؤال type واحد من mcq أو truefalse أو complete أو essay، وcorrect هو مؤشر الاختيار الصحيح أو -1 للأسئلة المفتوحة، وشرح قصير. الأسئلة بنفس أسلوب امتحانات الشهادة الإعدادية وبالمصرية أو الفصحى حسب المادة (الإنجليزية بالإنجليزية).`,
        {
          schema: z.object({
            questions: z.array(z.object({
              type: z.enum(["mcq", "truefalse", "complete", "essay"]),
              text: z.string(), options: z.array(z.string()).max(4),
              correct: z.number().int().min(-1).max(3),
              answer: z.string(), explanation: z.string(),
            })),
          }),
          timeout_secs: 180,
        });
      const questions = result.questions.slice(0, args.count);
      const [row] = await ctx.db<typeof schema>().insert(schema.aiExams).values({
        studentId: student.id, subject: args.subject, topic: args.topic,
        questions: JSON.stringify(questions),
      }).returning({ id: schema.aiExams.id });
      return { examId: row?.id ?? 0, questions, remaining };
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

  /* ---------- تحدي صديق ---------- */
  createChallenge: defineAction({
    description: "إنشاء تحدي صديق مباشر على نموذج استرشادي بكود دعوة يشاركه الطالب مع صديقه.",
    request: z.object({
      token: tokenArg, subject: z.string().max(30),
      modelIndex: z.number().int().min(0).max(30),
      maxPlayers: z.number().int().min(2).max(10).default(2),
      timeLimitMinutes: z.number().int().min(0).max(120).default(0),
    }),
    response: z.object({ challenge: challengeSchema }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const meta = MODELS.subjects.find((s) => s.id === args.subject);
      if (!meta || !normalizeModel(args.subject, args.modelIndex).length)
        throw new Error("اختار مادة ونموذج موجودين.");
      const db = ctx.db<typeof schema>();
      let challenge: Challenge | undefined;
      for (let i = 0; i < 8 && !challenge; i++) {
        try {
          const [row] = await db.insert(schema.challenges).values({
            code: challengeCode(), creatorId: student.id,
            subject: args.subject, modelIndex: args.modelIndex,
            maxPlayers: args.maxPlayers, timeLimitMinutes: args.timeLimitMinutes,
          }).returning();
          challenge = row;
        } catch { /* كود مكرر، جرّب غيره */ }
      }
      if (!challenge) throw new Error("ما قدرناش نعمل كود التحدي، جرّب تاني.");
      await db.insert(schema.challengeParticipants).values({
        challengeId: challenge.id, studentId: student.id,
      });
      ctx.invalidateQueries();
      return { challenge: await challengeView(ctx, challenge, student.id) };
    },
  }),

  joinChallenge: defineAction({
    description: "الانضمام لتحدي صديق بكود الدعوة لحل نفس النموذج ومنافسة صاحب التحدي.",
    request: z.object({ token: tokenArg, code: z.string().trim().min(4).max(12) }),
    response: z.object({ challenge: challengeSchema }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.code, args.code.toUpperCase()));
      if (!challenge) throw new Error("كود التحدي مش موجود، اتأكد منه وجرّب تاني.");
      const parts = await db.select().from(schema.challengeParticipants)
        .where(eq(schema.challengeParticipants.challengeId, challenge.id));
      if (!parts.some((p) => p.studentId === student.id)) {
        if (parts.length >= challenge.maxPlayers)
          throw new Error(`التحدي ده اكتمل خلاص بـ${challenge.maxPlayers} طلاب.`);
        await db.insert(schema.challengeParticipants).values({
          challengeId: challenge.id, studentId: student.id,
        });
      }
      ctx.invalidateQueries();
      return { challenge: await challengeView(ctx, challenge, student.id) };
    },
  }),

  startChallenge: defineAction({
    description: "بدء التحدي بالعدد الحالي من الطلاب قبل اكتمال العدد المختار (صاحب التحدي فقط).",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ challenge: challengeSchema }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, args.id));
      if (!challenge || challenge.creatorId !== student.id)
        throw new Error("صاحب التحدي بس هو اللي يقدر يبدأه.");
      const parts = await db.select().from(schema.challengeParticipants)
        .where(eq(schema.challengeParticipants.challengeId, challenge.id));
      if (parts.length < 2) throw new Error("لازم طالبين على الأقل عشان التحدي يبدأ.");
      await db.update(schema.challenges).set({ maxPlayers: parts.length })
        .where(eq(schema.challenges.id, challenge.id));
      ctx.invalidateQueries();
      const [updated] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, challenge.id));
      return { challenge: await challengeView(ctx, updated ?? challenge, student.id) };
    },
  }),

  listChallenges: defineAction({
    description: "تحديات الطالب مع أصدقائه: المنتظرة والجارية والمنتهية ونتائجها.",
    request: z.object({ token: tokenArg }),
    response: z.object({ challenges: z.array(challengeSchema) }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const mine = await db.select().from(schema.challengeParticipants)
        .where(eq(schema.challengeParticipants.studentId, student.id))
        .orderBy(desc(schema.challengeParticipants.id)).limit(30);
      const out = [];
      for (const p of mine) {
        const [challenge] = await db.select().from(schema.challenges)
          .where(eq(schema.challenges.id, p.challengeId));
        if (challenge) out.push(await challengeView(ctx, challenge, student.id));
      }
      return { challenges: out };
    },
  }),

  getChallenge: defineAction({
    description: "حالة تحدي صديق لحظة بلحظة: مين انضم ومين خلّص ونتيجة كل لاعب والفائز.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ challenge: challengeSchema }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, args.id));
      if (!challenge) throw new Error("التحدي مش موجود.");
      const view = await challengeView(ctx, challenge, student.id);
      if (!view.participants.some((p) => p.isMe))
        throw new Error("انت مش مشارك في التحدي ده.");
      return { challenge: view };
    },
  }),

  submitChallenge: defineAction({
    description: "تسليم إجابات الطالب في تحدي الصديق وتصحيحها على الخادم وإعلان الفائز ومنح XP.",
    request: z.object({
      token: tokenArg, id: z.number().int(),
      answers: z.array(z.object({
        num: z.string().max(20),
        chosen: z.number().int().min(-1).max(10).default(-1),
        selfGrade: z.enum(["correct", "partial", "wrong", ""]).default(""),
      })).max(120),
    }),
    response: z.object({
      challenge: challengeSchema,
      total: z.number(), correct: z.number(), scorePct: z.number(), xpEarned: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, args.id));
      if (!challenge) throw new Error("التحدي مش موجود.");
      const [me] = await db.select().from(schema.challengeParticipants).where(and(
        eq(schema.challengeParticipants.challengeId, challenge.id),
        eq(schema.challengeParticipants.studentId, student.id)));
      if (!me) throw new Error("انت مش مشارك في التحدي ده.");
      if (me.finishedAt) throw new Error("انت سلّمت التحدي ده قبل كده.");
      const g = gradeModelAnswers(
        challenge.subject, challenge.modelIndex, args.answers, new Map());
      if (g.answered === 0) throw new Error("جاوب على سؤال واحد على الأقل قبل التسليم.");
      const total = g.total, correct = g.correct;
      const scorePct = Math.round((correct / total) * 100);
      /* التسليم مرة واحدة حتى مع طلبات متوازية: التحديث مشروط بعدم التسليم */
      const claimed = await db.update(schema.challengeParticipants).set({
        total, correct, scorePct, finishedAt: new Date(),
      }).where(and(
        eq(schema.challengeParticipants.id, me.id),
        sql`${schema.challengeParticipants.finishedAt} IS NULL`))
        .returning({ id: schema.challengeParticipants.id });
      if (!claimed.length) throw new Error("انت سلّمت التحدي ده قبل كده.");
      /* نفس استحقاق النموذج: نقاط على التحسّن بس، فالتحديات المتكررة
         على نفس النموذج ما بتولّدش نقاط جديدة */
      const xpEarned = await awardModelXp(
        ctx, student.id, challenge.subject, challenge.modelIndex, g);
      await db.insert(schema.attempts).values({
        studentId: student.id, kind: "challenge", subject: challenge.subject,
        ref: String(challenge.modelIndex),
        title: `تحدي صديق — ${MODELS.subjects.find((x) => x.id === challenge.subject)?.name ?? ""} النموذج ${challenge.modelIndex + 1}`,
        total, correct, scorePct, xpEarned,
      });
      /* مكافأة الفائز مرة واحدة لما الكل يخلّص، وبدفتر النقاط */
      const view = await challengeView(ctx, challenge, student.id);
      if (view.status === "done") {
        const bonusClaimed = await db.update(schema.challenges)
          .set({ bonusAwarded: 1 })
          .where(and(
            eq(schema.challenges.id, challenge.id),
            eq(schema.challenges.bonusAwarded, 0)))
          .returning({ id: schema.challenges.id });
        if (bonusClaimed.length && !view.draw && view.winnerNames.length === 1) {
          const winner = view.participants.find((x) => x.displayName === view.winnerNames[0]);
          if (winner)
            await awardXp(ctx, winner.studentId, "challenge-win",
              `challenge:${challenge.id}`, 30);
        }
      }
      ctx.invalidateQueries();
      return {
        challenge: await challengeView(ctx, challenge, student.id),
        total, correct, scorePct, xpEarned,
      };
    },
  }),


  /* ---------- الأكاديمية والبرمجة والتركيز والإعدادات ---------- */
  /* تنفيذ كود الطالب في بيئة Paiza.IO الخارجية المعزولة (للمسجلين فقط).
     القائمة دي هي المسموحة على الخادم؛ العميل يبعت مفتاح المسار فقط.
     JavaScript وHTML/CSS بيتنفذوا في متصفح الطالب ومش بيوصلوا هنا. */
  runCode: defineAction({
    description: "تنفيذ كود الطالب في لغة برمجة مدعومة داخل بيئة Paiza.IO الخارجية المعزولة وإرجاع الناتج والأخطاء الحقيقية.",
    request: z.object({
      token: tokenArg,
      language: z.string().trim().min(1).max(40),
      code: z.string().min(1).max(20000),
      stdin: z.string().max(2000).default(""),
    }),
    response: z.object({
      stdout: z.string(), stderr: z.string(),
      buildOutput: z.string(), exitCode: z.string(),
      time: z.string(), result: z.string(),
    }),
    async handler(ctx, args) {
      await authStudent(ctx, args.token);
      const RUNNERS: Record<string, string> = {
        python: "python3", typescript: "typescript", java: "java",
        c: "c", cpp: "cpp", csharp: "csharp", php: "php", sql: "mysql",
        kotlin: "kotlin", swift: "swift", go: "go",
        rust: "rust", ruby: "ruby", r: "r", bash: "bash", perl: "perl",
        elixir: "elixir", erlang: "erlang",
        d: "d", objectivec: "objective-c",
        cobol: "cobol", fsharp: "fsharp", vbnet: "vb", haskell: "haskell",
        scala: "scala", coffeescript: "coffeescript", brainfuck: "brainfuck",
      };
      const runner = RUNNERS[args.language];
      if (!runner)
        throw new Error("اللغة دي مش مدعومة للتشغيل داخل المنصة؛ دروسها وأمثلتها موجودة، وتقدر تنسخ الكود وتشغّله في بيئتها الرسمية.");
      const form = new URLSearchParams({
        source_code: args.code, language: runner,
        input: args.stdin, api_key: "guest",
      });
      let created: { id?: string };
      try {
        const res = await fetch("https://paiza.io/runners/create", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form.toString(),
          signal: AbortSignal.timeout(45000),
        });
        if (!res.ok) throw new Error(String(res.status));
        created = (await res.json()) as { id?: string };
      } catch {
        throw new Error("خدمة تنفيذ الكود الخارجية مش متاحة دلوقتي. جرّب تاني بعد شوية، أو شغّل JavaScript وHTML في متصفحك هنا.");
      }
      if (!created.id)
        throw new Error("خدمة تنفيذ الكود ما قبلتش الكود. راجع اللغة المختارة وجرّب تاني.");
      type Details = {
        status?: string; stdout?: string | null; stderr?: string | null;
        build_stdout?: string | null; build_stderr?: string | null;
        exit_code?: string | null; build_exit_code?: string | null;
        time?: string | null; result?: string | null; build_result?: string | null;
      };
      for (let i = 0; i < 35; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        let details: Details;
        try {
          const res = await fetch(
            `https://paiza.io/runners/get_details?id=${encodeURIComponent(created.id)}&api_key=guest`,
            { signal: AbortSignal.timeout(15000) });
          if (!res.ok) continue;
          details = (await res.json()) as Details;
        } catch { continue; }
        if (details.status === "completed") {
          const clip = (s: string | null | undefined) => (s ?? "").slice(0, 20000);
          return {
            stdout: clip(details.stdout),
            stderr: clip(details.stderr),
            buildOutput: clip([details.build_stdout, details.build_stderr]
              .filter(Boolean).join("\n")),
            exitCode: String(details.exit_code ?? details.build_exit_code ?? ""),
            time: String(details.time ?? ""),
            result: String(details.result ?? details.build_result ?? ""),
          };
        }
      }
      throw new Error("الكود خد وقت طويل ولسه ما خلّصش. قلّل الحلقات أو جرّب تاني.");
    },
  }),

  getAcademyProgress: defineAction({
    description: "تقدم الطالب في كورسات الأكاديمية ومسارات البرمجة وشهاداته الرقمية.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      done: z.array(z.string()),
      certificates: z.array(z.object({
        courseKey: z.string(), courseTitle: z.string(), code: z.string(), createdAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.academyProgress)
        .where(eq(schema.academyProgress.studentId, student.id));
      const certs = await db.select().from(schema.academyCertificates)
        .where(eq(schema.academyCertificates.studentId, student.id))
        .orderBy(desc(schema.academyCertificates.id));
      return {
        done: rows.map((r) => `${r.courseKey}:${r.lessonKey}`),
        certificates: certs.map((c) => ({
          courseKey: c.courseKey, courseTitle: c.courseTitle, code: c.code,
          createdAt: c.createdAt.toISOString(),
        })),
      };
    },
  }),

  completeAcademyLesson: defineAction({
    description: "تعليم درس في الأكاديمية أو مسار برمجة كمكتمل ومنح XP أول مرة.",
    request: z.object({
      token: tokenArg, courseKey: z.string().max(60), lessonKey: z.string().max(60),
      quizChoice: z.number().int().min(-1).max(10).default(-1),
    }),
    response: z.object({ ok: z.boolean(), xpEarned: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      /* الدرس لازم يكون حقيقي في سجل السيرفر، وإجابة سؤاله صح عنده */
      const course = ACADEMY_REGISTRY[args.courseKey];
      const quizCorrect = course?.lessons[args.lessonKey];
      if (!course || quizCorrect === undefined)
        throw new Error("الدرس مش موجود.");
      if (args.quizChoice !== quizCorrect)
        throw new Error("جاوب سؤال الدرس صح الأول عشان يتحسب مكتمل.");
      const [existing] = await db.select().from(schema.academyProgress).where(and(
        eq(schema.academyProgress.studentId, student.id),
        eq(schema.academyProgress.courseKey, args.courseKey),
        eq(schema.academyProgress.lessonKey, args.lessonKey)));
      if (!existing)
        await db.insert(schema.academyProgress).values({
          studentId: student.id, courseKey: args.courseKey, lessonKey: args.lessonKey,
        });
      const xpEarned = await awardXp(ctx, student.id, "academy",
        `${args.courseKey}:${args.lessonKey}`, 15);
      ctx.invalidateQueries();
      return { ok: true, xpEarned };
    },
  }),

  issueCertificate: defineAction({
    description: "إصدار شهادة إتمام رقمية لكورس أكاديمية بعد إكمال كل دروسه.",
    request: z.object({
      token: tokenArg, courseKey: z.string().max(60),
      courseTitle: z.string().trim().min(1).max(160),
      totalLessons: z.number().int().min(1).max(200),
    }),
    response: z.object({ code: z.string(), courseTitle: z.string(), createdAt: z.string() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const course = ACADEMY_REGISTRY[args.courseKey];
      if (!course) throw new Error("الكورس مش موجود.");
      const lessonKeys = Object.keys(course.lessons);
      const rows = await db.select().from(schema.academyProgress).where(and(
        eq(schema.academyProgress.studentId, student.id),
        eq(schema.academyProgress.courseKey, args.courseKey)));
      const doneReal = rows.filter((r) => lessonKeys.includes(r.lessonKey)).length;
      if (doneReal < lessonKeys.length)
        throw new Error(`لسه ما خلّصتش الكورس: ${doneReal} من ${lessonKeys.length} درس.`);
      const [existing] = await db.select().from(schema.academyCertificates).where(and(
        eq(schema.academyCertificates.studentId, student.id),
        eq(schema.academyCertificates.courseKey, args.courseKey)));
      if (existing) return {
        code: existing.code, courseTitle: existing.courseTitle,
        createdAt: existing.createdAt.toISOString(),
      };
      const code = `MA3REFA-${rand(4).toUpperCase()}`;
      const [row] = await db.insert(schema.academyCertificates).values({
        studentId: student.id, courseKey: args.courseKey,
        courseTitle: course.title, code,
      }).returning();
      await awardXp(ctx, student.id, "certificate", args.courseKey, 100);
      ctx.invalidateQueries();
      return {
        code, courseTitle: course.title,
        createdAt: (row?.createdAt ?? new Date()).toISOString(),
      };
    },
  }),

  startFocusSession: defineAction({
    description: "بدء جلسة تركيز على الخادم: بيحفظ وقت البداية والمدة المخططة عشان التسجيل بعدها يتحقق من الوقت الفعلي.",
    request: z.object({
      token: tokenArg, goal: z.string().max(200).default(""),
      minutes: z.number().int().min(1).max(180),
    }),
    response: z.object({ sessionId: z.number(), plannedMinutes: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      /* جلسة واحدة شغالة بس: أي جلسة قديمة ما اتسجلتش بتتلغي */
      await db.delete(schema.focusSessions).where(and(
        eq(schema.focusSessions.studentId, student.id),
        eq(schema.focusSessions.logged, 0)));
      const [row] = await db.insert(schema.focusSessions).values({
        studentId: student.id, goal: args.goal, minutes: 0,
        plannedMinutes: args.minutes, startedAtMs: Date.now(), logged: 0,
      }).returning({ id: schema.focusSessions.id });
      ctx.invalidateQueries();
      return { sessionId: row?.id ?? 0, plannedMinutes: args.minutes };
    },
  }),

  logFocusSession: defineAction({
    description: "تسجيل جلسة تركيز بدأت على الخادم: الدقائق المحسوبة من وقت الخادم الفعلي وبحد أقصى المدة المخططة، وXP مرة واحدة وبحد يومي.",
    request: z.object({
      token: tokenArg, sessionId: z.number().int().min(1),
    }),
    response: z.object({
      ok: z.boolean(), xpEarned: z.number(), creditedMinutes: z.number(),
      totalMinutes: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [session] = await db.select().from(schema.focusSessions).where(and(
        eq(schema.focusSessions.id, args.sessionId),
        eq(schema.focusSessions.studentId, student.id)));
      if (!session || session.logged === 1 || session.startedAtMs === 0)
        throw new Error("الجلسة مش موجودة أو اتسجلت قبل كده.");
      const elapsedMinutes = Math.floor((Date.now() - session.startedAtMs) / 60000);
      const creditedMinutes = Math.min(session.plannedMinutes, elapsedMinutes);
      if (creditedMinutes < 1)
        throw new Error("لسه بدري على تسجيل الجلسة، كمّل دقيقة تركيز على الأقل.");
      const claimed = await db.update(schema.focusSessions)
        .set({ minutes: creditedMinutes, logged: 1 })
        .where(and(
          eq(schema.focusSessions.id, session.id),
          eq(schema.focusSessions.logged, 0)))
        .returning({ id: schema.focusSessions.id });
      if (!claimed.length) throw new Error("الجلسة اتسجلت قبل كده.");
      const wanted = Math.min(50, Math.max(5, Math.round(creditedMinutes / 2)));
      const remainingCap = Math.max(0, 100 - await xpRecent(ctx, student.id, "focus"));
      const xpEarned = await awardXp(ctx, student.id, "focus",
        `session:${session.id}`, Math.min(wanted, remainingCap));
      const rows = await db.select().from(schema.focusSessions)
        .where(and(
          eq(schema.focusSessions.studentId, student.id),
          eq(schema.focusSessions.logged, 1)));
      ctx.invalidateQueries();
      return {
        ok: true, xpEarned, creditedMinutes,
        totalMinutes: rows.reduce((n, r) => n + r.minutes, 0),
      };
    },
  }),

  getFocusStats: defineAction({
    description: "إحصاءات جلسات التركيز: الإجمالي والنهاردة وآخر الجلسات.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      totalMinutes: z.number(), todayMinutes: z.number(), sessions: z.number(),
      recent: z.array(z.object({ goal: z.string(), minutes: z.number(), createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.focusSessions)
        .where(and(
          eq(schema.focusSessions.studentId, student.id),
          eq(schema.focusSessions.logged, 1)))
        .orderBy(desc(schema.focusSessions.id)).limit(100);
      const today = todayCairo();
      const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
      return {
        totalMinutes: rows.reduce((n, r) => n + r.minutes, 0),
        todayMinutes: rows.filter((r) => dayOf(r.createdAt) === today)
          .reduce((n, r) => n + r.minutes, 0),
        sessions: rows.length,
        recent: rows.slice(0, 10).map((r) => ({
          goal: r.goal, minutes: r.minutes, createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  getSettings: defineAction({
    description: "إعدادات الطالب: حجم الخط واللغة والترم وإشعارات المنصة.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      fontScale: z.number(), lang: z.string(), term: z.number(),
      notifStudy: z.boolean(), notifExam: z.boolean(),
      notifWeekly: z.boolean(), notifContent: z.boolean(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const [row] = await ctx.db<typeof schema>().select().from(schema.studentSettings)
        .where(eq(schema.studentSettings.studentId, student.id));
      return {
        fontScale: row?.fontScale ?? 100, lang: row?.lang ?? "ar", term: row?.term ?? 1,
        notifStudy: (row?.notifStudy ?? 1) === 1, notifExam: (row?.notifExam ?? 1) === 1,
        notifWeekly: (row?.notifWeekly ?? 1) === 1, notifContent: (row?.notifContent ?? 1) === 1,
      };
    },
  }),

  saveSettings: defineAction({
    description: "حفظ إعدادات الطالب: حجم الخط واللغة والترم وإشعارات المنصة.",
    request: z.object({
      token: tokenArg, fontScale: z.number().int().min(85).max(130),
      lang: z.enum(["ar", "en"]), term: z.number().int().min(1).max(2),
      notifStudy: z.boolean(), notifExam: z.boolean(),
      notifWeekly: z.boolean(), notifContent: z.boolean(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const values = {
        studentId: student.id, fontScale: args.fontScale, lang: args.lang, term: args.term,
        notifStudy: args.notifStudy ? 1 : 0, notifExam: args.notifExam ? 1 : 0,
        notifWeekly: args.notifWeekly ? 1 : 0, notifContent: args.notifContent ? 1 : 0,
      };
      const [existing] = await db.select().from(schema.studentSettings)
        .where(eq(schema.studentSettings.studentId, student.id));
      if (existing) await db.update(schema.studentSettings).set(values)
        .where(eq(schema.studentSettings.studentId, student.id));
      else await db.insert(schema.studentSettings).values(values);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getNotifications: defineAction({
    description: "إشعارات داخل المنصة من مهام الطالب وبطاقاته وأخطائه وجدول الامتحانات وإعلانات الإدارة، حسب إعداداته.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      items: z.array(z.object({
        id: z.string(), kind: z.string(), title: z.string(), body: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [settings] = await db.select().from(schema.studentSettings)
        .where(eq(schema.studentSettings.studentId, student.id));
      const on = (v: number | undefined) => (v ?? 1) === 1;
      const items: { id: string; kind: string; title: string; body: string }[] = [];
      const today = todayCairo();
      if (on(settings?.notifStudy)) {
        const tasks = await db.select().from(schema.tasks).where(and(
          eq(schema.tasks.studentId, student.id), eq(schema.tasks.done, 0)))
          .orderBy(asc(schema.tasks.date)).limit(20);
        for (const t of tasks.filter((t) => t.date <= today).slice(0, 3))
          items.push({ id: `task-${t.id}`, kind: "study", title: "مهمة مذاكرة مستحقة", body: `${t.title} — ${t.date}` });
        const cards = await db.select().from(schema.flashcards)
          .where(eq(schema.flashcards.studentId, student.id));
        const due = cards.filter((c) => c.dueDate <= today).length;
        if (due > 0) items.push({ id: "cards", kind: "revision", title: "بطاقات مراجعة مستحقة", body: `عندك ${due} بطاقة مراجعة مستحقة النهاردة بالتكرار المتباعد.` });
        const mistakes = await db.select().from(schema.mistakes).where(and(
          eq(schema.mistakes.studentId, student.id), eq(schema.mistakes.resolved, 0)));
        if (mistakes.length > 0)
          items.push({ id: "mistakes", kind: "revision", title: "دفتر الأخطاء", body: `${mistakes.length} خطأ لسه محتاج مراجعة.` });
      }
      if (on(settings?.notifExam)) {
        const next = EXAM_SCHEDULE.find((e) => e.date >= today);
        if (next) {
          const days = Math.round((new Date(`${next.date}T00:00:00`).getTime() -
            new Date(`${today}T00:00:00`).getTime()) / 86400000);
          items.push({ id: "exam", kind: "exam", title: "الامتحان الجاي", body: `${next.label} بعد ${days} يوم (${next.date}).` });
        }
      }
      if (on(settings?.notifContent)) {
        const anns = await db.select().from(schema.announcements)
          .orderBy(desc(schema.announcements.id)).limit(3);
        for (const a of anns)
          items.push({ id: `ann-${a.id}`, kind: "content", title: a.title, body: a.body });
      }
      if (on(settings?.notifWeekly)) {
        const weekAgo = Date.now() - 7 * 86400000;
        const attempts = await db.select().from(schema.attempts)
          .where(eq(schema.attempts.studentId, student.id));
        const week = attempts.filter((a) => a.createdAt.getTime() >= weekAgo);
        items.push({
          id: "weekly", kind: "weekly", title: "تقريرك الأسبوعي",
          body: week.length
            ? `آخر 7 أيام: ${week.length} محاولة، متوسط ${Math.round(week.reduce((n, a) => n + a.scorePct, 0) / week.length)}٪. افتح التحليلات للتفاصيل.`
            : "لسه ما حلّيتش حاجة الأسبوع ده — ابدأ بنموذج واحد النهاردة.",
        });
      }
      return { items };
    },
  }),

  weeklyReport: defineAction({
    description: "تقرير أسبوعي محسوب من محاولات ومهام وجلسات تركيز الطالب الفعلية آخر 7 أيام.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      attempts: z.number(), avgScore: z.number(), bestScore: z.number(),
      tasksDone: z.number(), focusMinutes: z.number(), xp: z.number(),
      byDay: z.array(z.object({ date: z.string(), attempts: z.number(), avgScore: z.number() })),
      advice: z.string(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const weekAgo = Date.now() - 7 * 86400000;
      const attempts = (await db.select().from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id)))
        .filter((a) => a.createdAt.getTime() >= weekAgo);
      const tasks = await db.select().from(schema.tasks)
        .where(eq(schema.tasks.studentId, student.id));
      const focus = (await db.select().from(schema.focusSessions)
        .where(eq(schema.focusSessions.studentId, student.id)))
        .filter((f) => f.createdAt.getTime() >= weekAgo);
      const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
      const byDay = Array.from({ length: 7 }, (_, i) => {
        const date = dayOf(new Date(Date.now() - (6 - i) * 86400000));
        const list = attempts.filter((a) => dayOf(a.createdAt) === date);
        return {
          date, attempts: list.length,
          avgScore: list.length ? Math.round(list.reduce((n, a) => n + a.scorePct, 0) / list.length) : 0,
        };
      });
      const avg = attempts.length
        ? Math.round(attempts.reduce((n, a) => n + a.scorePct, 0) / attempts.length) : 0;
      return {
        attempts: attempts.length, avgScore: avg,
        bestScore: attempts.length ? Math.max(...attempts.map((a) => a.scorePct)) : 0,
        tasksDone: tasks.filter((t) => t.done === 1 && t.date >= dayOf(new Date(weekAgo))).length,
        focusMinutes: focus.reduce((n, f) => n + f.minutes, 0),
        xp: attempts.reduce((n, a) => n + a.xpEarned, 0),
        byDay,
        advice: !attempts.length
          ? "ابدأ الأسبوع بنموذج استرشادي واحد في أضعف مادة عندك، وبعدها راجع دفتر أخطائك."
          : avg >= 85 ? "مستواك ممتاز الأسبوع ده — حافظ على الإيقاع وحل نماذج بوقت الامتحان الحقيقي."
          : avg >= 65 ? "تقدم كويس — ركّز الأسبوع الجاي على الأسئلة اللي غلطت فيها وبطاقات المراجعة المستحقة."
          : "الأسبوع ده محتاج شغل: راجع دروس أضعف مادة مع Ma3refa AI قبل ما تحل نماذج جديدة.",
      };
    },
  }),

  internalSearch: defineAction({
    description: "بحث داخل المنصة نفسها: دروس المنهج والمواد والنماذج الرسمية والقوانين.",
    request: z.object({ query: z.string().trim().min(2).max(120) }),
    response: z.object({
      lessons: z.array(z.object({
        subjectId: z.string(), subjectName: z.string(), lessonKey: z.string(), lessonTitle: z.string(),
      })),
      subjects: z.array(z.object({ id: z.string(), name: z.string(), models: z.number() })),
      formulas: z.array(z.object({ subject: z.string(), name: z.string(), formula: z.string() })),
    }),
    async handler(_ctx, args) {
      const q = args.query.toLowerCase();
      const lessons = CURRICULUM.flatMap((s) => s.term1.flatMap((u) => u.lessons
        .filter((l) => l.title.toLowerCase().includes(q) || s.name.includes(args.query))
        .map((l) => ({
          subjectId: s.id, subjectName: s.name, lessonKey: l.key, lessonTitle: l.title,
        })))).slice(0, 20);
      const subjects = subjectStats()
        .filter((s) => s.name.includes(args.query) || s.id.includes(q))
        .map((s) => ({ id: s.id, name: s.name, models: s.models }));
      const formulas = FORMULAS.flatMap((f) => f.items
        .filter((i) => i.name.includes(args.query) || f.subject.includes(args.query))
        .map((i) => ({ subject: f.subject, name: i.name, formula: i.formula }))).slice(0, 10);
      return { lessons, subjects, formulas };
    },
  }),

  aiGradeEssay: defineAction({
    description: "تقييم إجابة مقالية بمعايير واضحة مع ملاحظات للطالب (تقييم AI قابل للمراجعة).",
    request: z.object({
      token: tokenArg, question: z.string().trim().min(1).max(1000),
      modelAnswer: z.string().max(2000).default(""),
      studentAnswer: z.string().trim().min(1).max(3000),
    }),
    response: z.object({ grade: z.string(), feedback: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `قيّم إجابة طالب ثالثة إعدادي على السؤال ده بمعايير واضحة (اكتمال النقاط، الدقة، التنظيم).\nالسؤال: ${args.question}\n` +
        (args.modelAnswer ? `الإجابة النموذجية: ${args.modelAnswer}\n` : "") +
        `إجابة الطالب: ${args.studentAnswer}\nادّي تقديرًا (ممتاز/جيد جدًا/جيد/محتاج تحسين) وملاحظات محددة: إيه الصح وإيه الناقص وإزاي يحسّنها، بالمصرية البسيطة.`,
        { schema: z.object({ grade: z.string(), feedback: z.string() }), timeout_secs: 120 });
      return { ...result, remaining };
    },
  }),

  exportMyData: defineAction({
    description: "تصدير كل بيانات الطالب الشخصية في المنصة (خصوصية القاصرين: بياناته ملكه).",
    request: z.object({ token: tokenArg }),
    response: z.object({ json: z.string() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [attempts, mistakes, tasks, notes, cards, bookmarks, focus, academy] = await Promise.all([
        db.select().from(schema.attempts).where(eq(schema.attempts.studentId, student.id)),
        db.select().from(schema.mistakes).where(eq(schema.mistakes.studentId, student.id)),
        db.select().from(schema.tasks).where(eq(schema.tasks.studentId, student.id)),
        db.select().from(schema.notes).where(eq(schema.notes.studentId, student.id)),
        db.select().from(schema.flashcards).where(eq(schema.flashcards.studentId, student.id)),
        db.select().from(schema.bookmarks).where(eq(schema.bookmarks.studentId, student.id)),
        db.select().from(schema.focusSessions).where(eq(schema.focusSessions.studentId, student.id)),
        db.select().from(schema.academyProgress).where(eq(schema.academyProgress.studentId, student.id)),
      ]);
      return {
        json: JSON.stringify({
          student: await publicStudent(ctx, student), attempts, mistakes, tasks, notes,
          flashcards: cards, bookmarks, focusSessions: focus, academyProgress: academy,
        }, null, 2),
      };
    },
  }),

  deleteMyAccount: defineAction({
    description: "حذف حساب الطالب وكل بياناته نهائيًا من المنصة.",
    request: z.object({ token: tokenArg, password: z.string().min(1).max(100) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      if ((await sha(student.salt + args.password)) !== student.passHash)
        throw new Error("كلمة السر غلط، الحساب ما اتحذفش.");
      const db = ctx.db<typeof schema>();
      const files = await db.select().from(schema.files)
        .where(eq(schema.files.studentId, student.id));
      for (const f of files) await ctx.blobs.delete(f.blobKey).catch(() => undefined);
      const id = student.id;
      await db.batch([
        db.delete(schema.sessions).where(eq(schema.sessions.studentId, id)),
        db.delete(schema.attempts).where(eq(schema.attempts.studentId, id)),
        db.delete(schema.mistakes).where(eq(schema.mistakes.studentId, id)),
        db.delete(schema.lessonProgress).where(eq(schema.lessonProgress.studentId, id)),
        db.delete(schema.tasks).where(eq(schema.tasks.studentId, id)),
        db.delete(schema.notes).where(eq(schema.notes.studentId, id)),
        db.delete(schema.bookmarks).where(eq(schema.bookmarks.studentId, id)),
        db.delete(schema.flashcards).where(eq(schema.flashcards.studentId, id)),
        db.delete(schema.aiMessages).where(eq(schema.aiMessages.studentId, id)),
        db.delete(schema.aiUsage).where(eq(schema.aiUsage.studentId, id)),
        db.delete(schema.files).where(eq(schema.files.studentId, id)),
        db.delete(schema.challengeParticipants).where(eq(schema.challengeParticipants.studentId, id)),
        db.delete(schema.academyProgress).where(eq(schema.academyProgress.studentId, id)),
        db.delete(schema.academyCertificates).where(eq(schema.academyCertificates.studentId, id)),
        db.delete(schema.focusSessions).where(eq(schema.focusSessions.studentId, id)),
        db.delete(schema.studentSettings).where(eq(schema.studentSettings.studentId, id)),
        db.delete(schema.cheatPenalties).where(eq(schema.cheatPenalties.studentId, id)),
        db.delete(schema.xpLedger).where(eq(schema.xpLedger.studentId, id)),
        db.delete(schema.aiExams).where(eq(schema.aiExams.studentId, id)),
        db.delete(schema.students).where(eq(schema.students.id, id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  /* ---------- الإدارة (المالك + باسورد اللوحة) ---------- */
  adminStats: defineAction({
    description: "إحصاءات المنصة الحقيقية للمالك: طلاب ومحاولات وملفات وإعلانات ودروس مضافة (بباسورد الإدارة).",
    request: z.object({ adminToken: adminTokenArg }),
    response: z.object({
      students: z.number(), attempts: z.number(), files: z.number(),
      challenges: z.number(), focusMinutes: z.number(),
      academyDone: z.number(), certificates: z.number(),
      announcements: z.array(z.object({ id: z.number(), title: z.string(), body: z.string() })),
      customLessons: z.array(z.object({
        id: z.number(), subject: z.string(), term: z.number(), unit: z.string(), title: z.string(),
      })),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const [students, attempts, files, announcements, custom, challenges, focus, academy, certs] = await Promise.all([
        db.select().from(schema.students), db.select().from(schema.attempts),
        db.select().from(schema.files),
        db.select().from(schema.announcements).orderBy(desc(schema.announcements.id)),
        db.select().from(schema.customLessons).orderBy(desc(schema.customLessons.id)),
        db.select().from(schema.challenges), db.select().from(schema.focusSessions),
        db.select().from(schema.academyProgress), db.select().from(schema.academyCertificates),
      ]);
      return {
        students: students.length, attempts: attempts.length, files: files.length,
        challenges: challenges.length,
        focusMinutes: focus.reduce((n, f) => n + f.minutes, 0),
        academyDone: academy.length, certificates: certs.length,
        announcements: announcements.map((a) => ({ id: a.id, title: a.title, body: a.body })),
        customLessons: custom.map((c) => ({
          id: c.id, subject: c.subject, term: c.term, unit: c.unit, title: c.title,
        })),
      };
    },
  }),

  adminAnnouncement: defineAction({
    description: "نشر أو حذف إعلان للطلاب (المالك وباسورد الإدارة).",
    request: z.object({
      adminToken: adminTokenArg,
      action: z.enum(["add", "delete"]), id: z.number().int().optional(),
      title: z.string().trim().max(160).default(""), body: z.string().max(2000).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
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
    description: "إضافة أو حذف درس في المنهج، مثل دروس الترم الثاني عند صدورها (المالك وباسورد الإدارة).",
    request: z.object({
      adminToken: adminTokenArg,
      action: z.enum(["add", "delete"]), id: z.number().int().optional(),
      subject: z.string().max(40).default(""), term: z.number().int().min(1).max(2).default(2),
      unit: z.string().max(160).default(""), title: z.string().trim().max(200).default(""),
      body: z.string().max(8000).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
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

  /* ---------- منظومة مَعْرِفَة: مشاريع ومجتمع وصانع كورسات ومسارات ---------- */
  listProjects: defineAction({
    description: "معرض مشروعات الطلاب مع الإعجابات.",
    request: z.object({ token: tokenArg }),
    response: z.object({ projects: z.array(z.object({
      id: z.number(), title: z.string(), category: z.string(), description: z.string(),
      link: z.string(), status: z.string(), author: z.string(), likes: z.number(),
      liked: z.boolean(), mine: z.boolean(),
    })) }),
    async handler(ctx, args) {
      const me = await maybeStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects).orderBy(desc(schema.projects.id)).limit(100);
      const likes = await db.select().from(schema.projectLikes);
      const students = await db.select().from(schema.students);
      const nameOf = (id: number) => students.find((x) => x.id === id)?.displayName ?? "طالب";
      return { projects: rows.map((r) => ({
        id: r.id, title: r.title, category: r.category, description: r.description,
        link: r.link, status: r.status, author: nameOf(r.studentId),
        likes: likes.filter((l) => l.projectId === r.id).length,
        liked: !!me && likes.some((l) => l.projectId === r.id && l.studentId === me.id),
        mine: !!me && r.studentId === me.id,
      })) };
    },
  }),

  createProject: defineAction({
    description: "إنشاء مشروع تعليمي أو برمجي في معرض المشروعات.",
    request: z.object({ token: tokenArg, title: z.string().trim().min(2).max(120),
      category: z.string().max(40).default("برمجة"), description: z.string().trim().max(2000).default(""),
      link: z.string().trim().max(300).default(""), status: z.string().max(30).default("قيد التنفيذ") }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      if (args.link && !/^https:\/\//.test(args.link)) throw new Error("رابط المشروع لازم يبدأ بـ https://");
      const [row] = await ctx.db<typeof schema>().insert(schema.projects).values({
        studentId: student.id, title: args.title, category: args.category,
        description: args.description, link: args.link, status: args.status,
      }).returning();
      if (row && await xpRecent(ctx, student.id, "project") < 20)
        await awardXp(ctx, student.id, "project", `project:${row.id}`, 10);
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  likeProject: defineAction({
    description: "الإعجاب بمشروع أو إلغاء الإعجاب.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.projectLikes).where(and(
        eq(schema.projectLikes.projectId, args.id), eq(schema.projectLikes.studentId, student.id)));
      if (existing) await db.delete(schema.projectLikes).where(and(
        eq(schema.projectLikes.projectId, args.id), eq(schema.projectLikes.studentId, student.id)));
      else await db.insert(schema.projectLikes).values({ projectId: args.id, studentId: student.id });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteProject: defineAction({
    description: "حذف مشروعك (أو أي مشروع للإدارة).",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.projects).where(eq(schema.projects.id, args.id));
      if (!row || (row.studentId !== student.id && ctx.viewer?.isOwner !== true))
        throw new Error("المشروع مش موجود أو مش بتاعك.");
      await db.delete(schema.projectLikes).where(eq(schema.projectLikes.projectId, args.id));
      await db.delete(schema.projects).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listCommunity: defineAction({
    description: "أسئلة المجتمع التعليمي وإجاباتها.",
    request: z.object({ token: tokenArg }),
    response: z.object({ posts: z.array(z.object({
      id: z.number(), category: z.string(), title: z.string(), body: z.string(),
      author: z.string(), mine: z.boolean(),
      answers: z.array(z.object({ id: z.number(), body: z.string(), author: z.string(), mine: z.boolean() })),
    })) }),
    async handler(ctx, args) {
      const me = await maybeStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const posts = await db.select().from(schema.communityPosts).orderBy(desc(schema.communityPosts.id)).limit(60);
      const answers = await db.select().from(schema.communityAnswers).orderBy(asc(schema.communityAnswers.id));
      const students = await db.select().from(schema.students);
      const nameOf = (id: number) => students.find((x) => x.id === id)?.displayName ?? "طالب";
      return { posts: posts.map((p) => ({
        id: p.id, category: p.category, title: p.title, body: p.body,
        author: nameOf(p.studentId), mine: !!me && p.studentId === me.id,
        answers: answers.filter((a) => a.postId === p.id).map((a) => ({
          id: a.id, body: a.body, author: nameOf(a.studentId), mine: !!me && a.studentId === me.id,
        })),
      })) };
    },
  }),

  createPost: defineAction({
    description: "طرح سؤال أو موضوع في المجتمع التعليمي.",
    request: z.object({ token: tokenArg, title: z.string().trim().min(3).max(160),
      category: z.string().max(40).default("عام"), body: z.string().trim().max(3000).default("") }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const [row] = await ctx.db<typeof schema>().insert(schema.communityPosts).values({
        studentId: student.id, title: args.title, category: args.category, body: args.body,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  answerPost: defineAction({
    description: "الإجابة على سؤال في المجتمع التعليمي.",
    request: z.object({ token: tokenArg, postId: z.number().int(), body: z.string().trim().min(1).max(3000) }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [post] = await db.select().from(schema.communityPosts)
        .where(eq(schema.communityPosts.id, args.postId));
      if (!post) throw new Error("السؤال مش موجود.");
      const [row] = await db.insert(schema.communityAnswers).values({
        postId: args.postId, studentId: student.id, body: args.body,
      }).returning();
      if (post.studentId !== student.id &&
          await xpRecent(ctx, student.id, "community") < 15)
        await awardXp(ctx, student.id, "community", `post:${args.postId}`, 3);
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteCommunity: defineAction({
    description: "حذف سؤالك أو إجابتك (أو أي محتوى للإدارة للإشراف).",
    request: z.object({ token: tokenArg, kind: z.enum(["post", "answer"]), id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const owner = ctx.viewer?.isOwner === true;
      if (args.kind === "post") {
        const [row] = await db.select().from(schema.communityPosts).where(eq(schema.communityPosts.id, args.id));
        if (!row || (row.studentId !== student.id && !owner)) throw new Error("السؤال مش موجود أو مش بتاعك.");
        await db.delete(schema.communityAnswers).where(eq(schema.communityAnswers.postId, args.id));
        await db.delete(schema.communityPosts).where(eq(schema.communityPosts.id, args.id));
      } else {
        const [row] = await db.select().from(schema.communityAnswers).where(eq(schema.communityAnswers.id, args.id));
        if (!row || (row.studentId !== student.id && !owner)) throw new Error("الإجابة مش موجودة أو مش بتاعتك.");
        await db.delete(schema.communityAnswers).where(eq(schema.communityAnswers.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  submitCreatorLesson: defineAction({
    description: "إرسال درس من صنعك للمراجعة قبل النشر في المنصة.",
    request: z.object({ token: tokenArg, title: z.string().trim().min(3).max(160),
      category: z.string().max(40).default("عام"), body: z.string().trim().min(50).max(8000) }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const [row] = await ctx.db<typeof schema>().insert(schema.creatorSubmissions).values({
        studentId: student.id, title: args.title, category: args.category, body: args.body,
      }).returning();
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  listCreatorLessons: defineAction({
    description: "دروس صانعي المحتوى المنشورة ودروسك وحالتها (والكل للإدارة للمراجعة).",
    request: z.object({ token: tokenArg }),
    response: z.object({ lessons: z.array(z.object({
      id: z.number(), title: z.string(), category: z.string(), body: z.string(),
      author: z.string(), status: z.string(), mine: z.boolean(),
    })), isOwner: z.boolean() }),
    async handler(ctx, args) {
      const me = await maybeStudent(ctx, args.token);
      const owner = ctx.viewer?.isOwner === true;
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.creatorSubmissions).orderBy(desc(schema.creatorSubmissions.id)).limit(100);
      const students = await db.select().from(schema.students);
      const nameOf = (id: number) => students.find((x) => x.id === id)?.displayName ?? "طالب";
      return {
        isOwner: owner,
        lessons: rows
          .filter((r) => owner || r.status === "approved" || (!!me && r.studentId === me.id))
          .map((r) => ({ id: r.id, title: r.title, category: r.category, body: r.body,
            author: nameOf(r.studentId), status: r.status, mine: !!me && r.studentId === me.id })),
      };
    },
  }),

  reviewCreatorLesson: defineAction({
    description: "اعتماد أو رفض درس صانع محتوى (المالك فقط).",
    request: z.object({ id: z.number().int(), status: z.enum(["approved", "rejected"]) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (ctx.viewer?.isOwner !== true) throw new Error("المراجعة للإدارة بس.");
      await ctx.db<typeof schema>().update(schema.creatorSubmissions)
        .set({ status: args.status }).where(eq(schema.creatorSubmissions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  createPlanTasks: defineAction({
    description: "إنشاء مهام مسار تعلم مجدولة في المخطط دفعة واحدة.",
    request: z.object({ token: tokenArg, items: z.array(z.object({
      title: z.string().trim().min(1).max(160), subject: z.string().max(60).default(""),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })).min(1).max(40) }),
    response: z.object({ created: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().insert(schema.tasks).values(
        args.items.map((i) => ({ studentId: student.id, title: i.title, subject: i.subject, date: i.date })));
      ctx.invalidateQueries();
      return { created: args.items.length };
    },
  }),

  /* ---------- الأصدقاء ودعوات التحدي والرسائل ---------- */
  searchStudents: defineAction({
    description: "البحث عن طلاب بالاسم أو اسم المستخدم لإضافتهم أصدقاء.",
    request: z.object({ token: tokenArg, query: z.string().trim().min(2).max(60) }),
    response: z.object({ students: z.array(z.object({
      id: z.number(), displayName: z.string(), username: z.string(), avatar: z.string(),
      picture: z.string(), relation: z.string(),
    })) }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const all = await db.select().from(schema.students);
      const rels = await db.select().from(schema.friendships);
      const q = args.query.toLowerCase();
      return { students: await Promise.all(all
        .filter((s) => s.id !== me.id &&
          (s.displayName.toLowerCase().includes(q) || s.username.toLowerCase().includes(q)))
        .slice(0, 20)
        .map(async (s) => {
          const rel = rels.find((r) =>
            (r.requesterId === me.id && r.addresseeId === s.id) ||
            (r.requesterId === s.id && r.addresseeId === me.id));
          return { id: s.id, displayName: s.displayName, username: s.username, avatar: s.avatar,
            picture: await pictureOf(ctx, s),
            relation: !rel ? "none" : rel.status === "accepted" ? "friend"
              : rel.requesterId === me.id ? "sent" : "incoming" };
        })) };
    },
  }),

  sendFriendRequest: defineAction({
    description: "إرسال طلب صداقة لطالب، وبيوصله في قسم الرسائل.",
    request: z.object({ token: tokenArg, studentId: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      if (args.studentId === me.id) throw new Error("مش هتضيف نفسك صديق.");
      const db = ctx.db<typeof schema>();
      const rels = await db.select().from(schema.friendships);
      const existing = rels.find((r) =>
        (r.requesterId === me.id && r.addresseeId === args.studentId) ||
        (r.requesterId === args.studentId && r.addresseeId === me.id));
      if (existing) {
        if (existing.status === "accepted") throw new Error("انتوا أصدقاء أصلًا.");
        if (existing.requesterId === args.studentId) {
          await db.update(schema.friendships).set({ status: "accepted" })
            .where(eq(schema.friendships.id, existing.id));
          ctx.invalidateQueries();
          return { ok: true };
        }
        throw new Error("بعتّ طلب صداقة قبل كده ولسه ما ردش.");
      }
      await db.insert(schema.friendships).values({ requesterId: me.id, addresseeId: args.studentId });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  respondFriendRequest: defineAction({
    description: "قبول أو رفض طلب صداقة وصلك في الرسائل.",
    request: z.object({ token: tokenArg, id: z.number().int(), accept: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.friendships).where(eq(schema.friendships.id, args.id));
      if (!row || row.addresseeId !== me.id || row.status !== "pending")
        throw new Error("طلب الصداقة مش موجود.");
      if (args.accept) await db.update(schema.friendships).set({ status: "accepted" })
        .where(eq(schema.friendships.id, args.id));
      else await db.delete(schema.friendships).where(eq(schema.friendships.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  removeFriend: defineAction({
    description: "إزالة صديق من قائمة أصدقائك.",
    request: z.object({ token: tokenArg, studentId: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rels = await db.select().from(schema.friendships);
      const rel = rels.find((r) =>
        (r.requesterId === me.id && r.addresseeId === args.studentId) ||
        (r.requesterId === args.studentId && r.addresseeId === me.id));
      if (rel) await db.delete(schema.friendships).where(eq(schema.friendships.id, rel.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listFriends: defineAction({
    description: "قائمة أصدقائك وطلبات الصداقة اللي بعتّها ولسه ما اتردش عليها.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      friends: z.array(z.object({ id: z.number(), displayName: z.string(), username: z.string(), avatar: z.string(), picture: z.string(), xp: z.number() })),
      sentPending: z.array(z.object({ id: z.number(), displayName: z.string(), username: z.string(), avatar: z.string(), picture: z.string() })),
    }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rels = await db.select().from(schema.friendships);
      const all = await db.select().from(schema.students);
      const byId = (id: number) => all.find((s) => s.id === id);
      const friends = await Promise.all(rels
        .filter((r) => r.status === "accepted" && (r.requesterId === me.id || r.addresseeId === me.id))
        .map((r) => byId(r.requesterId === me.id ? r.addresseeId : r.requesterId))
        .filter((s): s is Student => !!s)
        .map(async (s) => ({ id: s.id, displayName: s.displayName, username: s.username, avatar: s.avatar, picture: await pictureOf(ctx, s), xp: s.xp })));
      const sentPending = await Promise.all(rels
        .filter((r) => r.status === "pending" && r.requesterId === me.id)
        .map((r) => byId(r.addresseeId))
        .filter((s): s is Student => !!s)
        .map(async (s) => ({ id: s.id, displayName: s.displayName, username: s.username, avatar: s.avatar, picture: await pictureOf(ctx, s) })));
      return { friends, sentPending };
    },
  }),

  inviteToChallenge: defineAction({
    description: "دعوة صديق لتحدي عملته، وبتوصله دعوة في قسم الرسائل لحد ما يرد.",
    request: z.object({ token: tokenArg, challengeId: z.number().int(), friendId: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, args.challengeId));
      if (!challenge) throw new Error("التحدي مش موجود.");
      const parts = await db.select().from(schema.challengeParticipants)
        .where(eq(schema.challengeParticipants.challengeId, challenge.id));
      if (!parts.some((p) => p.studentId === me.id)) throw new Error("انت مش مشارك في التحدي ده.");
      if (parts.some((p) => p.studentId === args.friendId)) throw new Error("صاحبك مشارك في التحدي أصلًا.");
      const rels = await db.select().from(schema.friendships);
      const isFriend = rels.some((r) => r.status === "accepted" &&
        ((r.requesterId === me.id && r.addresseeId === args.friendId) ||
         (r.requesterId === args.friendId && r.addresseeId === me.id)));
      if (!isFriend) throw new Error("تقدر تدعو أصدقاءك بس، ضيفه صديق الأول.");
      const invites = await db.select().from(schema.challengeInvites)
        .where(eq(schema.challengeInvites.challengeId, challenge.id));
      if (invites.some((i) => i.toId === args.friendId && i.status === "pending"))
        throw new Error("بعتّله دعوة قبل كده ولسه ما ردش.");
      await db.insert(schema.challengeInvites).values({
        challengeId: challenge.id, fromId: me.id, toId: args.friendId,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listInbox: defineAction({
    description: "رسائلك اللي مستنية رد: طلبات صداقة ودعوات تحديات، وبتفضل موجودة لحد ما ترد عليها.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      pendingCount: z.number(),
      friendRequests: z.array(z.object({
        id: z.number(), fromName: z.string(), fromUsername: z.string(), avatar: z.string(), picture: z.string(),
      })),
      challengeInvites: z.array(z.object({
        id: z.number(), challengeId: z.number(), fromName: z.string(), avatar: z.string(), picture: z.string(),
        subjectName: z.string(), modelIndex: z.number(), maxPlayers: z.number(),
        timeLimitMinutes: z.number(), code: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const me = await maybeStudent(ctx, args.token);
      if (!me) return { pendingCount: 0, friendRequests: [], challengeInvites: [] };
      const db = ctx.db<typeof schema>();
      const all = await db.select().from(schema.students);
      const byId = (id: number) => all.find((s) => s.id === id);
      const reqs = (await db.select().from(schema.friendships)
        .where(eq(schema.friendships.addresseeId, me.id)))
        .filter((r) => r.status === "pending");
      const invites = (await db.select().from(schema.challengeInvites)
        .where(eq(schema.challengeInvites.toId, me.id)))
        .filter((i) => i.status === "pending");
      const challengeInvites = [];
      for (const inv of invites) {
        const [ch] = await db.select().from(schema.challenges)
          .where(eq(schema.challenges.id, inv.challengeId));
        if (!ch) continue;
        challengeInvites.push({
          id: inv.id, challengeId: ch.id,
          fromName: byId(inv.fromId)?.displayName ?? "طالب",
          avatar: byId(inv.fromId)?.avatar ?? "bird",
          picture: byId(inv.fromId) ? await pictureOf(ctx, byId(inv.fromId) as Student) : "",
          subjectName: MODELS.subjects.find((s) => s.id === ch.subject)?.name ?? ch.subject,
          modelIndex: ch.modelIndex, maxPlayers: ch.maxPlayers,
          timeLimitMinutes: ch.timeLimitMinutes, code: ch.code,
        });
      }
      return {
        pendingCount: reqs.length + challengeInvites.length,
        friendRequests: await Promise.all(reqs.map(async (r) => ({
          id: r.id, fromName: byId(r.requesterId)?.displayName ?? "طالب",
          fromUsername: byId(r.requesterId)?.username ?? "",
          avatar: byId(r.requesterId)?.avatar ?? "bird",
          picture: byId(r.requesterId) ? await pictureOf(ctx, byId(r.requesterId) as Student) : "",
        }))),
        challengeInvites,
      };
    },
  }),

  respondChallengeInvite: defineAction({
    description: "قبول دعوة تحدي والانضمام له فورًا، أو رفضها.",
    request: z.object({ token: tokenArg, id: z.number().int(), accept: z.boolean() }),
    response: z.object({ ok: z.boolean(), challengeId: z.number() }),
    async handler(ctx, args) {
      const me = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [inv] = await db.select().from(schema.challengeInvites)
        .where(eq(schema.challengeInvites.id, args.id));
      if (!inv || inv.toId !== me.id || inv.status !== "pending")
        throw new Error("الدعوة مش موجودة أو اترد عليها خلاص.");
      if (!args.accept) {
        await db.update(schema.challengeInvites).set({ status: "declined" })
          .where(eq(schema.challengeInvites.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, challengeId: inv.challengeId };
      }
      const [challenge] = await db.select().from(schema.challenges)
        .where(eq(schema.challenges.id, inv.challengeId));
      if (!challenge) throw new Error("التحدي مش موجود.");
      const parts = await db.select().from(schema.challengeParticipants)
        .where(eq(schema.challengeParticipants.challengeId, challenge.id));
      if (!parts.some((p) => p.studentId === me.id)) {
        if (parts.length >= challenge.maxPlayers)
          throw new Error("التحدي اكتمل خلاص، ما فيش مكان فاضي.");
        await db.insert(schema.challengeParticipants).values({
          challengeId: challenge.id, studentId: me.id,
        });
      }
      await db.update(schema.challengeInvites).set({ status: "accepted" })
        .where(eq(schema.challengeInvites.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, challengeId: challenge.id };
    },
  }),


  /* ---------- كتب التقييمات ---------- */
  getAssessments: defineAction({
    description: "كتب الأداءات والتقييمات الرسمية بأسئلتها المكتوبة نصيًا حسب ترم الطالب، من غير الإجابات النموذجية للمكتوب.",
    request: z.object({ token: tokenArg, term: z.number().int().min(1).max(2).default(1) }),
    response: z.object({
      term: z.number(),
      books: z.array(z.object({
        subjectId: z.string(), name: z.string(), icon: z.string(), color: z.string(),
        officialUrl: z.string(),
        questions: z.array(z.object({
          id: z.string(), lesson: z.string(), text: z.string(),
          options: z.array(z.string()).nullable(), solved: z.boolean(),
        })),
      })),
      pending: z.array(z.object({
        subjectId: z.string(), name: z.string(), icon: z.string(), color: z.string(),
      })),
    }),
    async handler(ctx, args) {
      if (args.term === 2) return { term: 2, books: [], pending: [] };
      let solvedRefs = new Set<string>();
      if (args.token) {
        try {
          const me = await authStudent(ctx, args.token);
          const rows = await ctx.db<typeof schema>().select({ ref: schema.xpLedger.ref })
            .from(schema.xpLedger)
            .where(and(eq(schema.xpLedger.studentId, me.id),
              eq(schema.xpLedger.source, "assessment")));
          solvedRefs = new Set(rows.map((r) => r.ref));
        } catch { /* ضيف */ }
      }
      return {
        term: 1,
        books: ASSESSMENT_BOOKS.map((b) => ({
          subjectId: b.subjectId, name: b.name, icon: b.icon, color: b.color,
          officialUrl: b.officialUrl,
          questions: b.questions.map((q) => ({
            id: q.id, lesson: q.lesson, text: q.text, options: q.options,
            solved: solvedRefs.has(q.id),
          })),
        })),
        pending: ASSESSMENT_PENDING,
      };
    },
  }),

  submitAssessmentAnswer: defineAction({
    description: "تسليم إجابة سؤال من كتب التقييمات: الاختياري يتصحح فورًا، والمكتوب يقيّمه الذكاء الاصطناعي صح/نص ونص/غلط مع شرح، والنقاط مرة واحدة بس للصح.",
    request: z.object({
      token: tokenArg, questionId: z.string().trim().min(1).max(40),
      chosen: z.number().int().min(-1).max(5).default(-1),
      written: z.string().trim().max(3000).default(""),
    }),
    response: z.object({
      verdict: z.enum(["correct", "partial", "wrong"]),
      explanation: z.string(), modelAnswer: z.string(),
      correctIndex: z.number(), xpEarned: z.number(), remaining: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const book = ASSESSMENT_BOOKS.find((b) => b.questions.some((q) => q.id === args.questionId));
      const q = book?.questions.find((x) => x.id === args.questionId);
      if (!book || !q) throw new Error("السؤال مش موجود في كتب التقييمات.");
      if (q.options) {
        if (args.chosen < 0) throw new Error("اختار إجابة الأول.");
        const correct = args.chosen === q.correct;
        const xpEarned = correct
          ? await awardXp(ctx, student.id, "assessment", q.id, 5) : 0;
        ctx.invalidateQueries();
        return {
          verdict: correct ? "correct" as const : "wrong" as const,
          explanation: q.explanation, modelAnswer: q.modelAnswer,
          correctIndex: q.correct, xpEarned, remaining: -1,
        };
      }
      if (!args.written) throw new Error("اكتب إجابتك الأول.");
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `قيّم إجابة طالب ثالثة إعدادي في مادة ${book.name} على سؤال من كتاب الأداءات والتقييمات الرسمي.\n` +
        `السؤال: ${q.text}\nالإجابة النموذجية: ${q.modelAnswer}\nإجابة الطالب: ${args.written}\n` +
        `الحكم: correct لو صحيحة ومكتملة في جوهرها حتى لو الصياغة مختلفة، partial لو فيها جزء صح وجزء ناقص أو غلط (نص ونص)، wrong لو غلط أو بره المطلوب. ` +
        `وفي explanation قوله إيه الصح وإيه الناقص أو الغلط في إجابته هو، ولو غلط أو ناقص اشرح الإجابة الصح خطوة بخطوة بالمصرية البسيطة لحد ما يفهم، من غير إيموجي.`,
        { schema: z.object({
            verdict: z.enum(["correct", "partial", "wrong"]), explanation: z.string(),
          }), timeout_secs: 120 });
      const xpEarned = result.verdict === "correct"
        ? await awardXp(ctx, student.id, "assessment", q.id, 5) : 0;
      ctx.invalidateQueries();
      return {
        verdict: result.verdict, explanation: result.explanation,
        modelAnswer: q.modelAnswer, correctIndex: -1, xpEarned, remaining,
      };
    },
  }),

  /* ---------- صورة البروفايل ---------- */
  setProfilePicture: defineAction({
    description: "رفع أو تغيير صورة بروفايل الطالب من جهازه؛ بتتحفظ مع حسابه على السيرفر وتظهر في الترتيب والتحديات والأصدقاء.",
    request: z.object({
      token: tokenArg,
      image: z.object({ dataBase64: z.string().max(3_000_000), mimeType: z.string().max(50) }),
    }),
    response: z.object({ picture: z.string() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      if (!["image/jpeg", "image/png", "image/webp"].includes(args.image.mimeType))
        throw new Error("الملف ده مش صورة. اختار صورة JPG أو PNG أو WebP.");
      const bytes = Uint8Array.from(atob(args.image.dataBase64), (c) => c.charCodeAt(0));
      if (bytes.length === 0 || bytes.length > 2_000_000)
        throw new Error("الصورة كبيرة أو فاضية. اختار صورة أصغر من 2 ميجا.");
      const key = `avatars/${student.id}-${Date.now()}`;
      await ctx.blobs.put(key, bytes, { contentType: args.image.mimeType });
      if (student.avatarBlobKey)
        await ctx.blobs.delete(student.avatarBlobKey).catch(() => undefined);
      await ctx.db<typeof schema>().update(schema.students)
        .set({ avatarBlobKey: key }).where(eq(schema.students.id, student.id));
      ctx.invalidateQueries();
      return { picture: await ctx.blobs.getUrl(key) };
    },
  }),

  removeProfilePicture: defineAction({
    description: "حذف صورة بروفايل الطالب والرجوع للأفاتار الافتراضي.",
    request: z.object({ token: tokenArg }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      if (student.avatarBlobKey)
        await ctx.blobs.delete(student.avatarBlobKey).catch(() => undefined);
      await ctx.db<typeof schema>().update(schema.students)
        .set({ avatarBlobKey: "" }).where(eq(schema.students.id, student.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),


  /* ---------- منظومة MAARIFA AI: تخصيص المدرس والكورسات والذاكرة والباقات ---------- */
  getTeacherPrefs: defineAction({
    description: "تفضيلات المدرس الشخصي المحفوظة للطالب وباقته الحالية وحد استخدام الذكاء الاصطناعي اليومي.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      teacherName: z.string(), specialist: z.string(), dialect: z.string(),
      explainStyle: z.string(), speed: z.string(), difficulty: z.string(),
      personality: z.string(), visual: z.string(), voiceRate: z.number(),
      plan: z.string(), dailyLimit: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const prefs = await teacherPrefsOf(ctx, student.id);
      return { ...prefs, plan: student.plan, dailyLimit: await planDailyLimit(ctx, student.id) };
    },
  }),

  saveTeacherPrefs: defineAction({
    description: "حفظ تخصيص المدرس الشخصي: الاسم والمدرس المتخصص واللهجة وأسلوب وسرعة الشرح والصعوبة والشخصية والصوت.",
    request: z.object({
      token: tokenArg,
      teacherName: z.string().trim().min(1).max(40),
      specialist: z.string().trim().min(1).max(40),
      dialect: z.string().trim().min(1).max(30),
      explainStyle: z.string().trim().min(1).max(60),
      speed: z.string().trim().min(1).max(30),
      difficulty: z.string().trim().min(1).max(40),
      personality: z.string().trim().min(1).max(60),
      visual: z.string().trim().min(1).max(60),
      voiceRate: z.number().int().min(60).max(140),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const { token: _t, ...v } = args;
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.teacherPrefs)
        .where(eq(schema.teacherPrefs.studentId, student.id));
      if (existing) await db.update(schema.teacherPrefs).set(v)
        .where(eq(schema.teacherPrefs.studentId, student.id));
      else await db.insert(schema.teacherPrefs).values({ studentId: student.id, ...v });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  generateCourse: defineAction({
    description: "مولّد كورسات بالذكاء الاصطناعي: هيكل ووحدات ودروس وشرح وتدريبات واختبار ومراجعة، ويتحفظ الكورس في حساب الطالب.",
    request: z.object({
      token: tokenArg, subject: z.string().trim().min(1).max(80),
      level: z.string().trim().max(60).default("ثالثة إعدادي"),
      goal: z.string().trim().max(200).default(""),
      language: z.string().trim().max(40).default("العربية"),
      difficulty: z.string().trim().max(40).default("متوسطة"),
    }),
    response: z.object({ id: z.number(), title: z.string(), body: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const body = await ctx.inference.complete(
        `اعمل كورسًا تعليميًا كاملًا بالذكاء الاصطناعي. المادة: ${args.subject}. المستوى: ${args.level}. الهدف: ${args.goal || "إتقان المادة"}. اللغة: ${args.language}. الصعوبة: ${args.difficulty}. ` +
        `المخرجات منظمة بعناوين: اسم الكورس، أهداف التعلم، هيكل الوحدات والدروس بالترتيب، شرح مختصر لكل درس مع مثال، تدريبات تفاعلية بعد كل وحدة من غير حلول فورية في نفس السطر (الحلول في آخر الكورس)، مواد مراجعة وملخص، وتقييم نهائي. ما تخترعش مراجع أو روابط.`,
        { schema: z.string(), timeout_secs: 180 });
      const title = `كورس ${args.subject} — ${args.level}`;
      const [row] = await ctx.db<typeof schema>().insert(schema.aiCourses).values({
        studentId: student.id, title, subject: args.subject,
        level: args.level, goal: args.goal, body: body.slice(0, 30000),
      }).returning({ id: schema.aiCourses.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0, title, body, remaining };
    },
  }),

  listCourses: defineAction({
    description: "كورسات الطالب المولّدة بالذكاء الاصطناعي المحفوظة في حسابه.",
    request: z.object({ token: tokenArg }),
    response: z.object({ courses: z.array(z.object({
      id: z.number(), title: z.string(), subject: z.string(),
      level: z.string(), goal: z.string(), body: z.string(),
    })) }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const rows = await ctx.db<typeof schema>().select().from(schema.aiCourses)
        .where(eq(schema.aiCourses.studentId, student.id))
        .orderBy(desc(schema.aiCourses.id)).limit(30);
      return { courses: rows.map((r) => ({
        id: r.id, title: r.title, subject: r.subject, level: r.level, goal: r.goal, body: r.body,
      })) };
    },
  }),

  deleteCourse: defineAction({
    description: "حذف كورس مولّد من حساب الطالب.",
    request: z.object({ token: tokenArg, id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      await ctx.db<typeof schema>().delete(schema.aiCourses)
        .where(and(eq(schema.aiCourses.id, args.id),
          eq(schema.aiCourses.studentId, student.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  analyzeDocument: defineAction({
    description: "تحليل مستند تعليمي يرفعه الطالب (نص أو صورة) وتحويله لدرس منظم وملخص وبنك أسئلة وبطاقات وخريطة ذهنية وخطة مراجعة.",
    request: z.object({
      token: tokenArg,
      kind: z.enum(["lesson", "summary", "questions", "flashcards", "mindmap", "plan"]),
      text: z.string().trim().max(20000).default(""),
      image: z.object({ dataBase64: z.string().max(8_000_000), mimeType: z.string().max(50) }).optional(),
    }),
    response: z.object({ result: z.string(), remaining: z.number() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      if (!args.text && !args.image)
        throw new Error("ارفع ملفًا نصيًا أو صورة، أو الصق نص المستند.");
      const remaining = await checkAiLimit(ctx, student.id);
      const what = {
        lesson: "درسًا منظمًا بعناوين وشرح وأمثلة وتدريبات",
        summary: "ملخصًا مركزًا بأهم النقاط والتعريفات",
        questions: "بنك أسئلة متنوعة (اختياري وصح وغلط ومكتوب) مع الحلول في الآخر",
        flashcards: "بطاقات تعليمية (وجه وظهر) جاهزة للحفظ",
        mindmap: "خريطة ذهنية نصية بفروع رئيسية وفرعية",
        plan: "خطة مراجعة ومسار تعلم بالأيام",
      }[args.kind];
      const images = args.image && (args.image.mimeType === "image/jpeg" || args.image.mimeType === "image/png")
        ? [{ dataBase64: args.image.dataBase64, mimeType: args.image.mimeType as "image/jpeg" | "image/png" }]
        : undefined;
      if (args.image && !images) throw new Error("الصورة لازم تكون JPG أو PNG.");
      const result = await ctx.inference.complete(
        `حوّل المستند التعليمي اللي الطالب رفعه إلى ${what}. اعتمد على محتوى المستند نفسه بس، وما تخترعش معلومات من بره، ولو جزء مش واضح قول كده.` +
        (args.text ? `\n\nنص المستند:\n${args.text}` : "\nالمستند في الصورة المرفقة."),
        { schema: z.string(), images, timeout_secs: 180 });
      ctx.invalidateQueries();
      return { result, remaining };
    },
  }),

  getMemory: defineAction({
    description: "ذاكرة معرفة الطالب: تفضيلاته وباقته وعدد محادثاته وكورساته، يقدر يشوفها ويعدّلها ويمسحها.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      plan: z.string(), xp: z.number(), streak: z.number(),
      aiMessages: z.number(), courses: z.number(), attempts: z.number(),
      teacherName: z.string(), specialist: z.string(), dialect: z.string(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const msgs = await db.select({ id: schema.aiMessages.id }).from(schema.aiMessages)
        .where(eq(schema.aiMessages.studentId, student.id));
      const courses = await db.select({ id: schema.aiCourses.id }).from(schema.aiCourses)
        .where(eq(schema.aiCourses.studentId, student.id));
      const attempts = await db.select({ id: schema.attempts.id }).from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id));
      const prefs = await teacherPrefsOf(ctx, student.id);
      return {
        plan: student.plan, xp: student.xp, streak: student.streak,
        aiMessages: msgs.length, courses: courses.length, attempts: attempts.length,
        teacherName: prefs.teacherName, specialist: prefs.specialist, dialect: prefs.dialect,
      };
    },
  }),

  clearMemory: defineAction({
    description: "مسح ذاكرة الطالب: محادثات الذكاء الاصطناعي وتفضيلات المدرس، من غير مسح حسابه أو نقاطه أو نتائجه.",
    request: z.object({ token: tokenArg }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.aiMessages).where(eq(schema.aiMessages.studentId, student.id));
      await db.delete(schema.teacherPrefs).where(eq(schema.teacherPrefs.studentId, student.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminAiPanel: defineAction({
    description: "لوحة إدارة الذكاء الاصطناعي: حدود باقات FREE وPLUS وEXTRA وPRO، واستخدام اليوم، وعدد الطلاب في كل باقة (بباسورد الإدارة).",
    request: z.object({ adminToken: adminTokenArg }),
    response: z.object({
      limits: z.array(z.object({ plan: z.string(), dailyLimit: z.number(), students: z.number() })),
      usageToday: z.number(), messagesTotal: z.number(), coursesTotal: z.number(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const students = await db.select({ plan: schema.students.plan }).from(schema.students);
      const limits = [];
      for (const plan of ["FREE", "PLUS", "EXTRA", "PRO"]) {
        const [row] = await db.select().from(schema.appSettings)
          .where(eq(schema.appSettings.key, `ai_limit_${plan}`));
        limits.push({
          plan,
          dailyLimit: row && Number(row.value) > 0 ? Number(row.value) : (PLAN_LIMITS_DEFAULT[plan] ?? 40),
          students: students.filter((s) => s.plan === plan).length,
        });
      }
      const usage = await db.select().from(schema.aiUsage)
        .where(eq(schema.aiUsage.date, todayCairo()));
      const msgs = await db.select({ id: schema.aiMessages.id }).from(schema.aiMessages);
      const courses = await db.select({ id: schema.aiCourses.id }).from(schema.aiCourses);
      return {
        limits,
        usageToday: usage.reduce((n, r) => n + r.count, 0),
        messagesTotal: msgs.length, coursesTotal: courses.length,
      };
    },
  }),

  adminSetPlanLimit: defineAction({
    description: "ضبط حد استخدام الذكاء الاصطناعي اليومي لباقة من لوحة التحكم (بباسورد الإدارة).",
    request: z.object({
      adminToken: adminTokenArg,
      plan: z.enum(["FREE", "PLUS", "EXTRA", "PRO"]),
      dailyLimit: z.number().int().min(1).max(5000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const key = `ai_limit_${args.plan}`;
      const [row] = await db.select().from(schema.appSettings)
        .where(eq(schema.appSettings.key, key));
      if (row) await db.update(schema.appSettings).set({ value: String(args.dailyLimit) })
        .where(eq(schema.appSettings.key, key));
      else await db.insert(schema.appSettings).values({ key, value: String(args.dailyLimit) });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  adminSetStudentPlan: defineAction({
    description: "نقل طالب لباقة FREE أو PLUS أو EXTRA أو PRO من لوحة التحكم (بباسورد الإدارة، من غير دفع وهمي).",
    request: z.object({
      adminToken: adminTokenArg,
      username: z.string().trim().min(1).max(60),
      plan: z.enum(["FREE", "PLUS", "EXTRA", "PRO"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const [st] = await db.select().from(schema.students)
        .where(eq(schema.students.username, args.username.toLowerCase()));
      if (!st) throw new Error("ما فيش طالب باسم المستخدم ده.");
      await db.update(schema.students).set({ plan: args.plan })
        .where(eq(schema.students.id, st.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  gradeWritten: defineAction({
    description: "تصحيح إجابة مكتوبة تلقائيًا: صح أو نص ونص (جزئية) أو غلط، مع شرح الحل خطوة بخطوة.",
    request: z.object({ token: tokenArg, question: z.string().trim().min(1).max(3000),
      modelAnswer: z.string().max(6000).default(""), studentAnswer: z.string().trim().min(1).max(3000),
      subject: z.string().max(80).default("") }),
    response: z.object({
      verdict: z.enum(["correct", "partial", "wrong"]),
      explanation: z.string(), remaining: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `صحّح إجابة طالب ثالثة إعدادي${args.subject ? ` في مادة ${args.subject}` : ""} وقارنها بالإجابة النموذجية.\n` +
        `السؤال: ${args.question}\nالإجابة النموذجية: ${args.modelAnswer}\nإجابة الطالب: ${args.studentAnswer}\n` +
        `حدد الحكم: correct لو الإجابة صحيحة ومكتملة في جوهرها حتى لو الصياغة مختلفة، ` +
        `partial لو فيها جزء صح وجزء ناقص أو غلط (نص ونص)، wrong لو غلط أو بره المطلوب. ` +
        `وفي explanation اشرح الحل خطوة بخطوة بالمصرية البسيطة، ووضّح إيه الصح وإيه الناقص أو الغلط في إجابة الطالب، من غير إيموجي.`,
        { schema: z.object({
            verdict: z.enum(["correct", "partial", "wrong"]), explanation: z.string(),
          }), timeout_secs: 120 });
      return { ...result, remaining };
    },
  }),

  /* ---------- المنظومة العالمية: Champions + جواز المعرفة + مختبر الابتكار + مساحة العمل ---------- */
  getChampions: defineAction({
    description: "قسم Champions: ترتيب الطلاب بالنقاط المكتسبة فعليًا آخر 7 أيام وآخر 30 يومًا من دفتر النقاط، مع ترتيب الطالب الحالي.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      weekly: z.array(z.object({ rank: z.number(), displayName: z.string(), avatar: z.string(), picture: z.string(), xp: z.number(), isMe: z.boolean() })),
      monthly: z.array(z.object({ rank: z.number(), displayName: z.string(), avatar: z.string(), picture: z.string(), xp: z.number(), isMe: z.boolean() })),
      myWeeklyXp: z.number(), myMonthlyXp: z.number(), optedIn: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let me: Student | null = null;
      if (args.token) { try { me = await authStudent(ctx, args.token); } catch { me = null; } }
      const now = Date.now();
      const board = async (days: number) => {
        const since = new Date(now - days * 86400000);
        const rows = await db.select().from(schema.xpLedger)
          .where(gte(schema.xpLedger.createdAt, since));
        const sums = new Map<number, number>();
        for (const r of rows) sums.set(r.studentId, (sums.get(r.studentId) ?? 0) + r.points);
        const ids = [...sums.entries()].filter(([, v]) => v > 0)
          .sort((a, b) => b[1] - a[1]).slice(0, 20);
        const out = [];
        for (const [i, [sid, xp]] of ids.entries()) {
          const [s] = await db.select().from(schema.students).where(eq(schema.students.id, sid));
          if (!s || s.leaderboardOptIn !== 1) continue;
          out.push({ rank: out.length + 1, displayName: s.displayName, avatar: s.avatar,
            picture: await pictureOf(ctx, s), xp, isMe: me?.id === s.id });
          void i;
        }
        return { rows: out, mine: me ? Math.max(0, sums.get(me.id) ?? 0) : 0 };
      };
      const w = await board(7);
      const m = await board(30);
      return { weekly: w.rows, monthly: m.rows, myWeeklyXp: w.mine, myMonthlyXp: m.mine,
        optedIn: me?.leaderboardOptIn === 1 };
    },
  }),

  getPassport: defineAction({
    description: "جواز المعرفة Knowledge Passport: Maarefa ID ومهارات الطالب من دروس الأكاديمية وشهاداته وإحصائيات تعلمه الحقيقية.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      maarefaId: z.string(), displayName: z.string(), username: z.string(),
      xp: z.number(), level: z.number(), streak: z.number(), joinedAt: z.string(),
      skills: z.array(z.object({ courseKey: z.string(), title: z.string(), done: z.number(), total: z.number(), pct: z.number() })),
      certificates: z.array(z.object({ courseTitle: z.string(), code: z.string(), createdAt: z.string() })),
      stats: z.object({ attempts: z.number(), modelsSolved: z.number(), lessonsDone: z.number(), projects: z.number(), focusMinutes: z.number() }),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const progress = await db.select().from(schema.academyProgress)
        .where(eq(schema.academyProgress.studentId, student.id));
      const byCourse = new Map<string, number>();
      for (const r of progress) byCourse.set(r.courseKey, (byCourse.get(r.courseKey) ?? 0) + 1);
      const skills = [...byCourse.entries()].map(([courseKey, done]) => {
        const reg = ACADEMY_REGISTRY[courseKey];
        const total = reg ? Object.keys(reg.lessons).length : done;
        return { courseKey, title: reg?.title ?? courseKey, done,
          total, pct: total ? Math.round((done / total) * 100) : 0 };
      }).sort((a, b) => b.pct - a.pct);
      const certs = await db.select().from(schema.academyCertificates)
        .where(eq(schema.academyCertificates.studentId, student.id))
        .orderBy(desc(schema.academyCertificates.id));
      const attempts = await db.select().from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id));
      const lessons = await db.select().from(schema.lessonProgress)
        .where(eq(schema.lessonProgress.studentId, student.id));
      const projects = await db.select().from(schema.projects)
        .where(eq(schema.projects.studentId, student.id));
      const focus = await db.select().from(schema.focusSessions)
        .where(eq(schema.focusSessions.studentId, student.id));
      return {
        maarefaId: `MRF-${String(student.id).padStart(6, "0")}`,
        displayName: student.displayName, username: student.username,
        xp: student.xp, level: levelOf(student.xp), streak: student.streak,
        joinedAt: student.createdAt.toISOString(),
        skills,
        certificates: certs.map((c) => ({ courseTitle: c.courseTitle, code: c.code,
          createdAt: c.createdAt.toISOString() })),
        stats: {
          attempts: attempts.length,
          modelsSolved: new Set(attempts.filter((a) => a.kind === "model")
            .map((a) => `${a.subject}:${a.ref}`)).size,
          lessonsDone: lessons.length,
          projects: projects.length,
          focusMinutes: focus.reduce((n, f) => n + f.minutes, 0),
        },
      };
    },
  }),

  ideaToReality: defineAction({
    description: "مختبر الابتكار Idea to Reality: الذكاء الاصطناعي يحوّل فكرة الطالب لخطة مشروع بمراحل ومهام، وبيحفظ المشروع ومهامه في حسابه فعليًا.",
    request: z.object({
      token: tokenArg,
      idea: z.string().trim().min(5).max(1500),
      category: z.string().max(40).default("عام"),
    }),
    response: z.object({
      projectId: z.number(), title: z.string(), plan: z.string(),
      tasks: z.array(z.string()), remaining: z.number(),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const remaining = await checkAiLimit(ctx, student.id);
      const result = await ctx.inference.complete(
        `طالب في ثالثة إعدادي عنده فكرة مشروع (${args.category}): ${args.idea}\n` +
        `قيّم الفكرة بصراحة ولطف، وبعدين حوّلها لخطة تنفيذ واقعية بأدوات مجانية.\n` +
        `title: عنوان قصير جذاب للمشروع.\n` +
        `plan: شرح منظم بالمصرية: الفكرة بتحل مشكلة إيه، مين هيستفيد، المراحل خطوة بخطوة، الأدوات المجانية، وأكبر مخاطرة وازاي يتجنبها، من غير إيموجي.\n` +
        `tasks: من 5 إلى 8 مهام صغيرة قابلة للتنفيذ بالترتيب، كل مهمة جملة واحدة تبدأ بفعل.`,
        { schema: z.object({
            title: z.string(), plan: z.string(),
            tasks: z.array(z.string()).min(3).max(10),
          }), timeout_secs: 120 });
      const db = ctx.db<typeof schema>();
      const [project] = await db.insert(schema.projects).values({
        studentId: student.id, title: result.title.slice(0, 120),
        category: args.category, description: result.plan.slice(0, 4000),
        link: "", status: "قيد التنفيذ",
      }).returning();
      const today = new Date(`${todayCairo()}T00:00:00Z`);
      for (const [i, t] of result.tasks.entries()) {
        const d = new Date(today.getTime() + i * 2 * 86400000);
        await db.insert(schema.tasks).values({
          studentId: student.id, title: t.slice(0, 200),
          subject: result.title.slice(0, 60),
          date: d.toISOString().slice(0, 10),
        });
      }
      ctx.invalidateQueries();
      return { projectId: project?.id ?? 0, title: result.title,
        plan: result.plan, tasks: result.tasks, remaining };
    },
  }),

  getWorkspace: defineAction({
    description: "مساحة عمل الطالب: آخر نشاط حقيقي (محاولات وملاحظات ومشاريع وكورسات) ومهامه الجاية في خط زمني واحد.",
    request: z.object({ token: tokenArg }),
    response: z.object({
      activity: z.array(z.object({ kind: z.string(), title: z.string(), detail: z.string(), at: z.string() })),
      upcomingTasks: z.array(z.object({ id: z.number(), title: z.string(), subject: z.string(), date: z.string() })),
      counts: z.object({ notes: z.number(), projects: z.number(), courses: z.number(), bookmarks: z.number() }),
    }),
    async handler(ctx, args) {
      const student = await authStudent(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attempts = await db.select().from(schema.attempts)
        .where(eq(schema.attempts.studentId, student.id))
        .orderBy(desc(schema.attempts.id)).limit(8);
      const notes = await db.select().from(schema.notes)
        .where(eq(schema.notes.studentId, student.id))
        .orderBy(desc(schema.notes.id)).limit(5);
      const projects = await db.select().from(schema.projects)
        .where(eq(schema.projects.studentId, student.id))
        .orderBy(desc(schema.projects.id)).limit(5);
      const courses = await db.select().from(schema.aiCourses)
        .where(eq(schema.aiCourses.studentId, student.id))
        .orderBy(desc(schema.aiCourses.id)).limit(5);
      const bookmarks = await db.select().from(schema.bookmarks)
        .where(eq(schema.bookmarks.studentId, student.id));
      const tasks = await db.select().from(schema.tasks)
        .where(and(eq(schema.tasks.studentId, student.id), eq(schema.tasks.done, 0),
          gte(schema.tasks.date, todayCairo())))
        .orderBy(asc(schema.tasks.date)).limit(8);
      const activity = [
        ...attempts.map((a) => ({ kind: "attempt", title: a.title || "محاولة حل",
          detail: `${a.correct} من ${a.total} صح (${a.scorePct}٪)`,
          at: a.createdAt.toISOString() })),
        ...notes.map((n) => ({ kind: "note", title: n.title, detail: "ملاحظة في مكتبتك",
          at: n.createdAt.toISOString() })),
        ...projects.map((p) => ({ kind: "project", title: p.title,
          detail: `مشروع ${p.category} — ${p.status}`, at: p.createdAt.toISOString() })),
        ...courses.map((c) => ({ kind: "course", title: c.title,
          detail: "كورس مولّد بالذكاء الاصطناعي", at: c.createdAt.toISOString() })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);
      return {
        activity,
        upcomingTasks: tasks.map((t) => ({ id: t.id, title: t.title,
          subject: t.subject, date: t.date })),
        counts: { notes: notes.length, projects: projects.length,
          courses: courses.length, bookmarks: bookmarks.length },
      };
    },
  }),
} satisfies ActionsModule;

/* منظومة MAARIFA AI — 2026-12-31 */
