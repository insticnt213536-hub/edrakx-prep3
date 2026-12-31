// عميل RPC للنسخة المستقلة: كل أكشن في server/src/actions.ts بيتنادى
// بـ POST /api/actions، والسيرفر بيتحقق من الطلب والرد بنفس مخططات Zod.
// على الموقع الطلبات بتروح لنفس النطاق، أما ملف HTML الواحد المفتوح من
// الجهاز (file://) فبيتصل بسيرفر مَعْرِفَة الحي على Railway؛ السيرفر
// بيقبل أصل الملف المحلي (Origin: null) بـ CORS محدود من غير كوكيز.
import type { Actions } from "../../server/src/actions";

declare const __MA3REFA_API_ORIGIN__: string | undefined;

export const MA3REFA_LIVE_ORIGIN = "https://ma3refa.up.railway.app";
export const isSingleFileMode =
  typeof window !== "undefined" &&
  window.location.protocol !== "http:" &&
  window.location.protocol !== "https:";

const buildApiOrigin =
  typeof __MA3REFA_API_ORIGIN__ === "string" ? __MA3REFA_API_ORIGIN__ : "";
const apiOrigin = buildApiOrigin || (isSingleFileMode ? MA3REFA_LIVE_ORIGIN : "");

/* روابط ملفات المكتبة بترجع من السيرفر نسبية (/files/...)؛ من ملف محلي
   لازم تبقى مطلقة على نطاق السيرفر الحي عشان الصور وPDF يفتحوا. */
function absolutizeFileUrls(value: unknown): unknown {
  if (!apiOrigin) return value;
  if (typeof value === "string") {
    return value.startsWith("/files/") ? `${apiOrigin}${value}` : value;
  }
  if (Array.isArray(value)) return value.map(absolutizeFileUrls);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, absolutizeFileUrls(item)]),
    );
  }
  return value;
}

// الطلب بصيغة الإدخال (الحقول اللي ليها قيمة افتراضية اختيارية)،
// والرد بصيغة الإخراج من مخططات Zod بتاعة الأكشن نفسه.
type Req<A> = A extends { request: { _zod: { input: infer I } } } ? I : never;
type Res<A> = A extends { response: { _zod: { output: infer O } } } ? O : never;

export type ApiResponse<T, K extends keyof T> =
  T[K] extends (...args: never[]) => Promise<infer R> ? R : Res<T[K]>;
export type ApiRequest<T, K extends keyof T> =
  T[K] extends (args: infer A) => unknown ? A : Req<T[K]>;

type Api = { [K in keyof typeof Actions]: (args: Req<(typeof Actions)[K]>) => Promise<Res<(typeof Actions)[K]>> };

async function callAction(action: string, args: unknown): Promise<unknown> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const adminToken = localStorage.getItem("edrakx-admin-token");
    if (adminToken) headers["x-admin-token"] = adminToken;
  } catch { /* التخزين المحلي مقفول في بعض عارضات الملفات */ }
  let response: Response;
  try {
    response = await fetch(`${apiOrigin}/api/actions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, args: args ?? {} }),
      credentials: "omit",
    });
  } catch {
    throw new Error(
      isSingleFileMode
        ? "مش قادرين نوصل لسيرفر مَعْرِفَة الحي دلوقتي. اتأكد إن الإنترنت شغال وجرّب تاني؛ النماذج وتسجيل الدخول محتاجين اتصال بالسيرفر."
        : "حصلت مشكلة في الاتصال، جرّب تاني.",
    );
  }
  const payload = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: string }
    | null;
  if (!response.ok) {
    const msg = payload?.error || "حصلت مشكلة في السيرفر، جرّب تاني.";
    throw new Error(msg);
  }
  return absolutizeFileUrls(payload?.result);
}

export const api = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      return (args?: unknown) => callAction(prop, args);
    },
  },
) as Api;

/** قراءة ملف اختاره الطالب وتحويله Base64 للرفع أو لحلّال المسائل. */
export function fileToBase64(file: File): Promise<{ dataBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ما قدرناش نقرا الملف ده."));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve({
        dataBase64: comma >= 0 ? result.slice(comma + 1) : result,
        mimeType: file.type || "application/octet-stream",
      });
    };
    reader.readAsDataURL(file);
  });
}

/* تنبيه فشل عام أسفل الشاشة لأي أكشن يفشل من غير معالج خطأ خاص. */
let failureText: ((error: unknown, message: string) => string) | null = null;
export function setFailureNoticeText(
  fn: (error: unknown, message: string) => string,
) {
  failureText = fn;
}
export function showFailureNotice(message: string) {
  try {
    const el = document.createElement("div");
    el.setAttribute("role", "alert");
    el.textContent = failureText ? failureText(new Error(message), message) : message;
    el.style.cssText =
      "position:fixed;inset-inline:16px;bottom:calc(84px + env(safe-area-inset-bottom));" +
      "z-index:60;background:#991b1b;color:#fff;font-weight:800;text-align:center;" +
      "padding:12px 16px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.35);" +
      "font-family:inherit;max-width:560px;margin-inline:auto";
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 4500);
  } catch { /* تجاهل */ }
}
