// سيرفر مَعْرِفَة | MA3REFA المستقل: بيقدّم الواجهة المبنية، وأكشنات JSON،
// وملفات الطلاب بروابط موقّعة، ودخول الإدارة. Railway بيحقن PORT،
// وDATA_DIR لازم يكون مسار الـ Volume (/data) عشان البيانات تعيش.
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { Actions } from "./actions";
import {
  adminConfigured,
  checkAdminLogin,
  createContext,
  databaseHealth,
  dataDir,
  readBlob,
  verifyFileSignature,
} from "./runtime";
import type { ActionDefinition } from "./sdk";

const projectRoot = resolve(import.meta.dir, "../..");
const distDir = join(projectRoot, "dist");
const port = Number(process.env.PORT || 3000);
const maxActionBodyBytes = 18 * 1024 * 1024; // رفع ملف لحد 10 ميجا بصيغة Base64

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

const securityHeaders: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "script-src 'self' https://accounts.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://accounts.google.com",
    "frame-src 'self' https://accounts.google.com https://www.youtube-nocookie.com https://www.youtube.com",
    "form-action 'self'",
  ].join("; "),
};

function withHeaders(body: BodyInit | null, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(securityHeaders)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(body, { ...init, headers });
}

function jsonResponse(value: unknown, status = 200): Response {
  return withHeaders(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const gzipCache = new Map<string, Uint8Array>();

async function serveFile(
  request: Request,
  filePath: string,
  cacheControl: string,
): Promise<Response> {
  const bytes = await readFile(filePath);
  const contentType =
    mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream";
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
  };
  const compressible =
    contentType.startsWith("text/") ||
    contentType.includes("javascript") ||
    contentType.includes("json") ||
    contentType.includes("svg");
  if (
    compressible &&
    bytes.length > 1024 &&
    (request.headers.get("accept-encoding") || "").includes("gzip")
  ) {
    const cached = gzipCache.get(filePath);
    const compressed = cached ?? Bun.gzipSync(bytes);
    if (!cached) gzipCache.set(filePath, compressed);
    headers["Content-Encoding"] = "gzip";
    headers.Vary = "Accept-Encoding";
    return withHeaders(compressed, { headers });
  }
  return withHeaders(bytes, { headers });
}

async function serveStatic(request: Request, pathname: string): Promise<Response> {
  const decoded = decodeURIComponent(pathname);
  const relative = normalize(decoded.replace(/^\/+/, ""));
  const candidate = resolve(distDir, relative);
  const insideDist = candidate === distDir || candidate.startsWith(`${distDir}${sep}`);
  if (insideDist && existsSync(candidate)) {
    const info = await stat(candidate);
    if (info.isFile()) {
      const immutable = decoded.startsWith("/assets/");
      return serveFile(
        request,
        candidate,
        immutable ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      );
    }
  }
  // أي مسار تاني يرجع لواجهة المنصة (تطبيق صفحة واحدة).
  return serveFile(request, join(distDir, "index.html"), "no-cache");
}

async function handleAction(request: Request): Promise<Response> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > maxActionBodyBytes) {
    return jsonResponse({ error: "الطلب كبير زيادة عن اللازم." }, 413);
  }
  let payload: { action?: unknown; args?: unknown };
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > maxActionBodyBytes) {
      return jsonResponse({ error: "الطلب كبير زيادة عن اللازم." }, 413);
    }
    payload = JSON.parse(text) as { action?: unknown; args?: unknown };
  } catch {
    return jsonResponse({ error: "الطلب مش مفهوم، حدّث الصفحة وحاول تاني." }, 400);
  }

  const actionName = typeof payload.action === "string" ? payload.action : "";
  const definition = Actions[actionName as keyof typeof Actions] as
    | ActionDefinition
    | undefined;
  if (!definition) return jsonResponse({ error: "الخدمة دي مش موجودة." }, 404);

  const parsedArgs = definition.request.safeParse(payload.args ?? {});
  if (!parsedArgs.success) {
    return jsonResponse(
      { error: "في بيانات ناقصة أو مش مظبوطة، راجعها وحاول تاني." },
      400,
    );
  }

  try {
    const result = await definition.handler(createContext(request), parsedArgs.data);
    const parsedResult = definition.response.safeParse(result);
    if (!parsedResult.success) {
      console.error(`Action ${actionName} returned an invalid response`, parsedResult.error);
      return jsonResponse({ error: "حصلت مشكلة في السيرفر، حاول تاني." }, 500);
    }
    return jsonResponse({ result: parsedResult.data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    // أخطاء الأكشنات المتوقعة مكتوبة بالعربي للمستخدم؛ أي حاجة تانية تتسجل
    // وتترد برسالة عامة.
    if (/[\u0600-\u06FF]/.test(message) && message.length <= 400) {
      return jsonResponse({ error: message }, 400);
    }
    console.error(`Action ${actionName} failed`, error);
    return jsonResponse({ error: "حصلت مشكلة في السيرفر، حاول تاني." }, 500);
  }
}

async function handleAdminLogin(request: Request): Promise<Response> {
  if (!adminConfigured()) {
    return jsonResponse(
      {
        error:
          "لوحة الإدارة مش مفعّلة: ضيف ADMIN_USERNAME وADMIN_PASSWORD في متغيرات Railway الأول.",
      },
      503,
    );
  }
  let payload: { username?: unknown; password?: unknown };
  try {
    payload = (await request.json()) as { username?: unknown; password?: unknown };
  } catch {
    return jsonResponse({ error: "الطلب مش مفهوم." }, 400);
  }
  const username = typeof payload.username === "string" ? payload.username : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const token = checkAdminLogin(username, password);
  if (!token) return jsonResponse({ error: "اسم المستخدم أو كلمة السر غلط." }, 401);
  return jsonResponse({ token });
}

async function handleFile(request: Request, url: URL): Promise<Response> {
  const key = decodeURIComponent(url.pathname.slice("/files/".length));
  const exp = url.searchParams.get("exp") ?? "";
  const sig = url.searchParams.get("sig") ?? "";
  if (!verifyFileSignature(key, exp, sig)) {
    return jsonResponse({ error: "الرابط ده انتهى أو مش صالح. افتح الملف من مكتبتك تاني." }, 403);
  }
  try {
    const blob = await readBlob(key);
    if (!blob) return jsonResponse({ error: "الملف مش موجود." }, 404);
    // العرض داخل المتصفح للصور وPDF بس؛ أي نوع تاني يتنزّل كملف عشان
    // محتوى مرفوع ما يتنفذش على نطاق المنصة.
    const inline = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/gif",
      "image/webp",
    ].includes(blob.contentType);
    return withHeaders(request.method === "HEAD" ? null : blob.bytes, {
      headers: {
        "Content-Type": inline ? blob.contentType : "application/octet-stream",
        "Content-Disposition": inline ? "inline" : "attachment",
        "Cache-Control": "private, max-age=3600",
        // من غير sandbox عشان عارض PDF بتاع المتصفح يشتغل؛ الأنواع
        // المعروضة محدودة فوق وnosniff شغال من الترويسات العامة.
        "Content-Security-Policy": "frame-ancestors 'self'",
      },
    });
  } catch {
    return jsonResponse({ error: "الملف مش موجود." }, 404);
  }
}

const server = Bun.serve({
  port,
  hostname: "0.0.0.0",
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/healthz") {
      const ok = databaseHealth();
      return jsonResponse({ ok, service: "ma3refa" }, ok ? 200 : 503);
    }

    if (url.pathname === "/api/actions") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "الطريقة دي مش مسموحة." }, 405);
      }
      return handleAction(request);
    }

    if (url.pathname === "/api/admin-login") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "الطريقة دي مش مسموحة." }, 405);
      }
      return handleAdminLogin(request);
    }

    if (url.pathname.startsWith("/files/")) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "الطريقة دي مش مسموحة." }, 405);
      }
      return handleFile(request, url);
    }

    if (url.pathname === "/runner.html") {
      // صفحة تشغيل أكواد الطلاب المعزولة: سكربتاتها الداخلية مسموحة هنا بس،
      // وبتشتغل داخل iframe بـ sandbox من غير صلاحيات على المنصة.
      const runner = await readFile(join(distDir, "runner.html")).catch(() => null);
      if (!runner) return jsonResponse({ error: "الخدمة دي مش موجودة." }, 404);
      return withHeaders(runner, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
          "Content-Security-Policy":
            "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; " +
            "style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; " +
            "media-src data: https:; sandbox allow-scripts",
        },
      });
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ error: "الخدمة دي مش موجودة." }, 404);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: "الطريقة دي مش مسموحة." }, 405);
    }
    return serveStatic(request, url.pathname);
  },
});

console.log(`مَعْرِفَة | MA3REFA شغال على http://0.0.0.0:${server.port}`);
console.log(`Data directory: ${dataDir}`);
if (!adminConfigured()) {
  console.log("تنبيه: ADMIN_USERNAME/ADMIN_PASSWORD مش متظبطين، لوحة الإدارة مقفولة.");
}
