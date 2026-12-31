// خدمات النسخة المستقلة على Railway: SQLite وملفات الطلاب على الـ Volume،
// ذكاء اصطناعي اختياري بمفتاح API، وبحث ويب حقيقي (يوتيوب للفيديوهات، وTavily اختياري للبحث العام).
import { Database } from "bun:sqlite";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { z } from "zod";
import * as schema from "./schema";
import type { Ctx, Db } from "./sdk";

const projectRoot = resolve(import.meta.dir, "../..");
export const dataDir = resolve(process.env.DATA_DIR?.trim() || join(projectRoot, "data"));
export const databasePath = resolve(
  process.env.DATABASE_PATH?.trim() || join(dataDir, "app.db"),
);
export const blobsDir = join(dataDir, "blobs");

await mkdir(dirname(databasePath), { recursive: true });
await mkdir(blobsDir, { recursive: true });

/* سر توقيع روابط الملفات وتوكن الإدارة: من APP_SECRET لو اتظبط،
   وإلا بيتولّد مرة ويتحفظ على الـ Volume عشان يفضل ثابت بعد إعادة النشر. */
async function loadSecret(): Promise<string> {
  const fromEnv = process.env.APP_SECRET?.trim();
  if (fromEnv) return fromEnv;
  const secretPath = join(dataDir, ".app-secret");
  try {
    const existing = (await readFile(secretPath, "utf8")).trim();
    if (existing.length >= 32) return existing;
  } catch { /* أول تشغيل */ }
  const secret = randomBytes(32).toString("hex");
  await writeFile(secretPath, secret, { mode: 0o600 });
  return secret;
}
const appSecret = await loadSecret();

const hmac = (value: string) =>
  createHmac("sha256", appSecret).update(value).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/* ---------- قاعدة البيانات والهجرات ---------- */
const sqlite = new Database(databasePath, { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");
sqlite.exec("PRAGMA busy_timeout = 5000;");

async function applyMigrations() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);
  const applied = new Set(
    sqlite.query<{ name: string }, []>("SELECT name FROM _migrations").all()
      .map((row) => row.name),
  );
  const migrationsDir = join(projectRoot, "drizzle");
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(migrationsDir, file), "utf8");
    const statements = sql.split("--> statement-breakpoint")
      .map((s) => s.trim()).filter(Boolean);
    const run = sqlite.transaction(() => {
      for (const statement of statements) sqlite.exec(statement);
      sqlite.query("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)")
        .run(file, Date.now());
    });
    run();
    console.log(`Applied migration ${file}`);
  }
}
await applyMigrations();

const rawDb = drizzle(sqlite, { schema });
/* batch زي واجهة المنصة الأصلية: تنفيذ متتابع داخل معاملة واحدة. */
const db = new Proxy(rawDb, {
  get(target, prop, receiver) {
    if (prop === "batch") {
      return async (statements: readonly PromiseLike<unknown>[]) => {
        const results: unknown[] = [];
        sqlite.exec("BEGIN");
        try {
          for (const statement of statements) results.push(await statement);
          sqlite.exec("COMMIT");
        } catch (error) {
          sqlite.exec("ROLLBACK");
          throw error;
        }
        return results;
      };
    }
    const value = Reflect.get(target, prop, receiver);
    return typeof value === "function" ? value.bind(target) : value;
  },
}) as unknown as Db;

export function databaseHealth(): boolean {
  const row = sqlite.query<{ ok: number }, []>("SELECT 1 AS ok").get();
  return row?.ok === 1;
}

/* ---------- ملفات الطلاب (مكتبة) بروابط موقّعة مؤقتة ---------- */
function blobPaths(key: string) {
  const segments = key.split("/");
  if (
    segments.length > 4 ||
    segments.some((s) => !/^[A-Za-z0-9][A-Za-z0-9._-]{0,160}$/.test(s) || s.includes(".."))
  ) {
    throw new Error("Invalid blob key");
  }
  const data = resolve(blobsDir, ...segments);
  if (!data.startsWith(`${blobsDir}${sep}`)) throw new Error("Invalid blob key");
  return { data, meta: `${data}.meta.json` };
}

export async function readBlob(key: string) {
  const paths = blobPaths(key);
  if (!existsSync(paths.data)) return null;
  const bytes = await readFile(paths.data);
  let contentType = "application/octet-stream";
  try {
    const meta = JSON.parse(await readFile(paths.meta, "utf8")) as { contentType?: string };
    if (meta.contentType) contentType = meta.contentType;
  } catch { /* ملف قديم أو منقول يدويًا */ }
  return { bytes, contentType };
}

export function verifyFileSignature(key: string, exp: string, sig: string): boolean {
  const expires = Number(exp);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  return safeEqual(sig, hmac(`file:${key}:${expires}`));
}

/* ---------- دخول الإدارة ---------- */
export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD);
}

export function checkAdminLogin(username: string, password: string): string | null {
  const expectedUser = process.env.ADMIN_USERNAME?.trim() ?? "";
  const expectedPass = process.env.ADMIN_PASSWORD ?? "";
  if (!expectedUser || !expectedPass) return null;
  if (!safeEqual(username, expectedUser) || !safeEqual(password, expectedPass)) return null;
  const exp = Date.now() + 7 * 86400000;
  return `${exp}.${hmac(`admin:${exp}`)}`;
}

/* جلسة لوحة الإدارة بالباسورد (أول مرة صاحب المنصة يعمل الباسورد من
   اللوحة نفسها): الرمز بيتحفظ في قاعدة البيانات بهاش SHA-256 بس،
   وجلسة حية منه هي اللي بتدي صلاحية المالك على النسخة المستقلة. */
export function hasLiveAdminSession(token: string | null | undefined): boolean {
  if (!token) return false;
  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const row = sqlite
      .query<{ expires_at: number }, [string]>(
        "SELECT expires_at FROM admin_sessions WHERE token_hash = ?",
      )
      .get(tokenHash);
    return Boolean(row && row.expires_at > Date.now());
  } catch {
    return false; // جدول الجلسات لسه ما اتعملش (قبل أول هجرة)
  }
}

/* كود إعداد لوحة الإدارة: صاحب المنصة بيحطه في متغيرات Railway
   (ADMIN_SETUP_CODE) قبل أول فتح للوحة، وعمل الباسورد أول مرة
   مستحيل من غيره — فمفيش زائر يقدر يسبق صاحب المنصة للوحة.
   بعد ما الباسورد يتعمل يقدر يمسح المتغير. */
export function verifyAdminSetupCode(code: string | undefined): boolean {
  const expected = process.env.ADMIN_SETUP_CODE?.trim() ?? "";
  if (!expected || !code) return false;
  return safeEqual(code.trim(), expected);
}

export function isAdminToken(token: string | null): boolean {
  if (!token || !adminConfigured()) return false;
  const [expPart, sig] = token.split(".");
  const exp = Number(expPart);
  if (!sig || !Number.isFinite(exp) || exp < Date.now()) return false;
  return safeEqual(sig, hmac(`admin:${exp}`));
}

/* ---------- Ma3refa AI (اختياري بمفتاح API متوافق مع OpenAI) ---------- */
async function completeWithAi<T>(
  prompt: string,
  options: {
    schema: z.ZodType<T>;
    system?: string;
    images?: { dataBase64: string; mimeType: "image/jpeg" | "image/png" }[];
    timeout_secs?: number;
  },
): Promise<T> {
  const apiKey = (process.env.AI_API_KEY || process.env.OPENAI_API_KEY)?.trim();
  if (!apiKey) {
    throw new Error(
      "Ma3refa AI مش مفعّل على النسخة دي لسه. صاحب المنصة يقدر يفعّله بإضافة AI_API_KEY في متغيرات Railway، وباقي المنصة شغالة عادي.",
    );
  }
  const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1")
    .replace(/\/+$/, "");
  const model = process.env.AI_MODEL?.trim() || process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const wantsText = options.schema instanceof z.ZodString;

  const systemParts = [options.system ?? ""];
  if (!wantsText) {
    let jsonSchema = "";
    try { jsonSchema = JSON.stringify(z.toJSONSchema(options.schema)); } catch { /* بدون مخطط */ }
    systemParts.push(
      "رد بـ JSON صالح بس، من غير أي شرح أو علامات كود، مطابق للمخطط ده: " + jsonSchema,
    );
  }

  const userContent: unknown = options.images?.length
    ? [
        { type: "text", text: prompt },
        ...options.images.map((img) => ({
          type: "image_url",
          image_url: { url: `data:${img.mimeType};base64,${img.dataBase64}` },
        })),
      ]
    : prompt;

  const timeoutMs = Math.max(10, Math.min(options.timeout_secs ?? 90, 240)) * 1000;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemParts.filter(Boolean).join("\n") },
          { role: "user", content: userContent },
        ],
        temperature: 0.3,
        ...(wantsText ? {} : { response_format: { type: "json_object" } }),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new Error("Ma3refa AI ما ردش دلوقتي، جرّب تاني بعد شوية.");
  }
  if (!response.ok) {
    console.error(`AI provider returned ${response.status}`);
    throw new Error("Ma3refa AI ما ردش دلوقتي، جرّب تاني بعد شوية.");
  }
  const payload = (await response.json().catch(() => null)) as
    | { choices?: Array<{ message?: { content?: string } }> }
    | null;
  const answer = payload?.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("Ma3refa AI رجّع رد فاضي، جرّب تاني.");
  if (wantsText) return options.schema.parse(answer);
  const jsonText = answer.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return options.schema.parse(JSON.parse(jsonText));
  } catch {
    throw new Error("Ma3refa AI رجّع رد مش مظبوط، جرّب تاني.");
  }
}

/* ---------- بحث الويب الحقيقي ---------- */
type SearchResults = Awaited<ReturnType<Ctx["tool"]["web_search"]>>;

/* فيديوهات الشرح: نتائج يوتيوب الحقيقية من صفحة البحث نفسها.
   البحث العام: Tavily بمفتاح اختياري (فيه خطة مجانية). */
async function searchYouTube(query: string): Promise<SearchResults> {
  const params = new URLSearchParams({ search_query: query, hl: "ar", gl: "EG" });
  const response = await fetch(`https://www.youtube.com/results?${params.toString()}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      "Accept-Language": "ar-EG,ar;q=0.9",
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("بحث الفيديوهات مش متاح دلوقتي، جرّب تاني بعد شوية.");
  const html = await response.text();
  const results: SearchResults["content"]["results"] = [];
  const seen = new Set<string>();
  const pattern =
    /"videoId":"([\w-]{11})"[\s\S]{0,400}?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g;
  for (const match of html.matchAll(pattern)) {
    const videoId = match[1] ?? "";
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    let title = match[2] ?? "";
    try { title = JSON.parse(`"${title}"`) as string; } catch { /* نص خام */ }
    results.push({
      title,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      source: "youtube.com",
      snippet: null,
    });
    if (results.length >= 10) break;
  }
  return { content: { results } };
}

async function searchWeb(query: string): Promise<SearchResults> {
  if (query.includes("يوتيوب")) return searchYouTube(query);
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (!tavilyKey) {
    throw new Error(
      "البحث الذكي في الويب محتاج مفتاح Tavily المجاني: صاحب المنصة يضيف TAVILY_API_KEY في متغيرات Railway ويفعّله. بحث فيديوهات الشرح شغال من غير مفتاح.",
    );
  }
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tavilyKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, max_results: 8 }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("البحث مش متاح دلوقتي، جرّب تاني بعد شوية.");
  const data = (await response.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  const results = (data.results ?? [])
    .filter((r) => r.title && r.url)
    .map((r) => ({
      title: r.title ?? "",
      url: r.url ?? null,
      source: r.url ? new URL(r.url).hostname : null,
      snippet: r.content ?? null,
    }));
  return { content: { results } };
}

/* ---------- سياق كل طلب ---------- */
/* أكشنات بوابة الباسورد نفسها: على النسخة المستقلة مفيش مالك مسجل
   قبل ما الباسورد يتعمل، فأول باسورد يتكتب هو باسورد اللوحة، والحماية
   هي الباسورد نفسه مع قفل المحاولات الغلط. باقي أكشنات اللوحة
   محتاجة جلسة إدارة حية. */
const ADMIN_GATE_ACTIONS = new Set([
  "adminPasswordStatus",
  "adminSetupPassword",
  "adminUnlock",
]);

export function createContext(
  request: Request,
  adminToken?: string,
  actionName?: string,
): Ctx {
  return {
    db: (() => db) as Ctx["db"],
    blobs: {
      async put(key, bytes, options) {
        const paths = blobPaths(key);
        await mkdir(dirname(paths.data), { recursive: true });
        await writeFile(paths.data, bytes);
        await writeFile(
          paths.meta,
          JSON.stringify({ contentType: options?.contentType || "application/octet-stream" }),
        );
      },
      async getUrl(key) {
        blobPaths(key); // تحقق من سلامة المفتاح
        const exp = Date.now() + 2 * 3600000;
        const sig = hmac(`file:${key}:${exp}`);
        const encoded = key.split("/").map(encodeURIComponent).join("/");
        return `/files/${encoded}?exp=${exp}&sig=${sig}`;
      },
      async delete(key) {
        const paths = blobPaths(key);
        await rm(paths.data, { force: true });
        await rm(paths.meta, { force: true });
      },
    },
    invalidateQueries() {
      // العميل بيحدّث بياناته بنفسه بعد كل أكشن؛ مفيش كاش مشترك على السيرفر.
    },
    viewer: {
      isOwner:
        (actionName !== undefined && ADMIN_GATE_ACTIONS.has(actionName)) ||
        hasLiveAdminSession(adminToken) ||
        hasLiveAdminSession(request.headers.get("x-admin-token")) ||
        isAdminToken(request.headers.get("x-admin-token")),
    },
    inference: { complete: completeWithAi },
    tool: { web_search: searchWeb },
  };
}
