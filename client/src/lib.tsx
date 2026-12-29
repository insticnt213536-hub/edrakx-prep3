import { createContext, useContext, type ReactNode } from "react";

export type Route =
  | { tab: "home" }
  | { tab: "models"; subject?: string; index?: number; mode?: "practice" | "exam" }
  | { tab: "curriculum"; subject?: string; lessonKey?: string; lessonTitle?: string; subjectName?: string }
  | { tab: "ai"; preset?: string; subject?: string }
  | { tab: "exams" }
  | { tab: "planner" }
  | { tab: "more"; section?: string };

export interface AppCtx {
  token: string | null;
  setToken: (t: string | null) => void;
  nav: (r: Route) => void;
  route: Route;
  requireAuth: (next?: Route) => boolean;
}
export const Ctx = createContext<AppCtx>({
  token: null, setToken: () => {}, nav: () => {}, route: { tab: "home" },
  requireAuth: () => false,
});
export const useApp = () => useContext(Ctx);

export const arNum = (n: number) => n.toLocaleString("ar-EG");

export function Spinner({ label = "بيحمّل…" }: { label?: string }) {
  return (
    <div className="py-14 text-center" role="status" aria-label={label}>
      <div className="pulse-soft text-4xl" aria-hidden>🧠</div>
      <p className="mt-3 text-sm text-[var(--dim)]">{label}</p>
    </div>
  );
}

export function Empty({ icon, title, hint, action }: {
  icon: string; title: string; hint?: string; action?: ReactNode;
}) {
  return (
    <div className="card px-5 py-10 text-center">
      <div className="text-4xl" aria-hidden>{icon}</div>
      <p className="mt-3 font-bold">{title}</p>
      {hint && <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProgressBar({ pct, color = "var(--accent)" }: { pct: number; color?: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar"
      aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} />
    </div>
  );
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3 mt-7">
      <h2 className="text-xl font-black">{children}</h2>
      {sub && <p className="mt-0.5 text-sm text-[var(--dim)]">{sub}</p>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 rounded-xl border border-[var(--bad)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--bad)]">
      {message}
    </p>
  );
}

export const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : "حصلت مشكلة، جرّب تاني.";

export const todayStr = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

export function daysUntil(dateStr: string): number {
  const now = new Date(`${todayStr()}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(iso.includes("T") ? iso : `${iso}T00:00:00`));
