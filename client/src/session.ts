import { storage } from "./storage";
/* جلسة تسجيل الدخول المحفوظة على الجهاز:
   الطالب يسجل مرة واحدة، والجلسة تفضل شغالة على نفس الجهاز لحد ما يعمل
   تسجيل خروج بنفسه. الرمز محفوظ في أكثر من مكان على الجهاز (localStorage
   وكوكي طويلة وIndexedDB) عشان لو المتصفح مسح واحد منهم ترجع الجلسة من
   التاني، وكلها بتتمسح مع تسجيل الخروج. */

const KEY = "edrakx-token";
const COOKIE = "edrakx_token";
const YEAR_SECONDS = 365 * 24 * 60 * 60;

function readCookie(): string | null {
  try {
    for (const part of document.cookie.split(";")) {
      const [name, ...rest] = part.trim().split("=");
      if (name === COOKIE && rest.length) return decodeURIComponent(rest.join("="));
    }
  } catch { /* الكوكيز مقفولة في بعض المتصفحات */ }
  return null;
}

export function readStoredToken(): string | null {
  try {
    const fromStorage = storage.getItem(KEY);
    if (fromStorage) return fromStorage;
  } catch { /* localStorage غير متاحة */ }
  return readCookie();
}

function writeCookie(token: string | null) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = token
      ? `${COOKIE}=${encodeURIComponent(token)}; Max-Age=${YEAR_SECONDS}; Path=/; SameSite=Lax${secure}`
      : `${COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  } catch { /* تجاهل */ }
}

/* نسخة احتياطية في IndexedDB — بترجع الجلسة لو localStorage اتمسحت */
function idb(action: "get" | "put" | "delete", value?: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open("edrakx-prep3", 1);
      open.onupgradeneeded = () => { open.result.createObjectStore("session"); };
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const store = db.transaction("session", action === "get" ? "readonly" : "readwrite")
            .objectStore("session");
          const req = action === "get" ? store.get(KEY)
            : action === "put" ? store.put(value ?? "", KEY)
            : store.delete(KEY);
          req.onsuccess = () => resolve(typeof req.result === "string" && req.result ? req.result : null);
          req.onerror = () => resolve(null);
        } catch { resolve(null); }
      };
    } catch { resolve(null); }
  });
}

export function persistToken(token: string | null) {
  try {
    if (token) storage.setItem(KEY, token);
    else storage.removeItem(KEY);
  } catch { /* تجاهل */ }
  writeCookie(token);
  void idb(token ? "put" : "delete", token ?? undefined);
}

export function restoreTokenFromBackup(): Promise<string | null> {
  return idb("get");
}
