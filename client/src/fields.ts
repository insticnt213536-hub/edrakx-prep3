/* حدود الإدخال في النسخة المستقلة بيتحقق منها السيرفر بنفس مخططات Zod
   بتاعة الأكشنات، فالواجهة مش محتاجة نسخة تانية من الحدود. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function actionFields<T>(..._phantom: T[]): any {
  const empty: Record<string, unknown> = {};
  const proxy: unknown = new Proxy(empty, {
    get: (_target, prop) => (typeof prop === "string" ? proxy : undefined),
    ownKeys: () => [],
    getOwnPropertyDescriptor: () => undefined,
  });
  return proxy;
}
