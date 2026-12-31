/* تخزين محلي آمن: بعض عارضات ملفات HTML على التليفون بتمنع
   localStorage أو بترمي SecurityError عند مجرد قراءته، والمنصة لازم
   تفتح وتشتغل من السيرفر حتى لو التخزين المحلي مقفول. */
export const storage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch { /* التخزين المحلي غير متاح */ }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch { /* التخزين المحلي غير متاح */ }
  },
  keys(): string[] {
    try {
      return Array.from({ length: localStorage.length }, (_, i) =>
        localStorage.key(i),
      ).filter((key): key is string => Boolean(key));
    } catch {
      return [];
    }
  },
};
