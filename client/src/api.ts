// عميل RPC للنسخة المستقلة: كل أكشن في server/src/actions.ts بيتنادى
// بـ POST /api/actions، والسيرفر بيتحقق من الطلب والرد بنفس مخططات Zod.
import type { Actions } from "../../server/src/actions";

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
  const adminToken = localStorage.getItem("edrakx-admin-token");
  if (adminToken) headers["x-admin-token"] = adminToken;
  let response: Response;
  try {
    response = await fetch("/api/actions", {
      method: "POST",
      headers,
      body: JSON.stringify({ action, args: args ?? {} }),
    });
  } catch {
    throw new Error("حصلت مشكلة في الاتصال، جرّب تاني.");
  }
  const payload = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: string }
    | null;
  if (!response.ok) throw new Error(payload?.error || "حصلت مشكلة في السيرفر، جرّب تاني.");
  return payload?.result;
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
