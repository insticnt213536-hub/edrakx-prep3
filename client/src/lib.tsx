import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "./api";
import { Icon } from "./icons";

export type Route =
  | { tab: "home" }
  | { tab: "models"; subject?: string; index?: number; mode?: "practice" | "exam" }
  | { tab: "curriculum"; subject?: string; lessonKey?: string; lessonTitle?: string; subjectName?: string }
  | { tab: "ai"; preset?: string; subject?: string; mode?: string }
  | { tab: "exams" }
  | { tab: "challenge" }
  | { tab: "academy"; course?: string }
  | { tab: "code"; track?: string }
  | { tab: "focus" }
  | { tab: "planner" }
  | { tab: "ecosystem"; section?: string }
  | { tab: "more"; section?: string };

export interface AppCtx {
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
  /* المظهر التلقائي حسب وقت اليوم، والاختيار اليدوي بيتحفظ وبيتقدم عليه */
  themeMode: "auto" | "light" | "dark";
  setThemeMode: (m: "auto" | "light" | "dark") => void;
  token: string | null;
  setToken: (t: string | null) => void;
  nav: (r: Route) => void;
  route: Route;
  requireAuth: (next?: Route) => boolean;
  term: 1 | 2;
  setTerm: (t: 1 | 2) => void;
}
export const Ctx = createContext<AppCtx>({
  theme: "light", setTheme: () => {},
  themeMode: "auto", setThemeMode: () => {},
  token: null, setToken: () => {}, nav: () => {}, route: { tab: "home" },
  requireAuth: () => false,
  term: 1, setTerm: () => {},
});
export const useApp = () => useContext(Ctx);

export function AvatarImg({ picture, avatar, size = 26, name = "" }:
  { picture?: string; avatar: string; size?: number; name?: string }) {
  if (picture)
    return <img src={picture} alt={name ? `صورة ${name}` : ""} referrerPolicy="no-referrer"
      className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return <Icon name={avatar} size={size} />;
}

export const arNum = (n: number) => n.toLocaleString("ar-EG");

export function Spinner({ label = "بيحمّل…" }: { label?: string }) {
  return (
    <div className="py-14 text-center" role="status" aria-label={label}>
      <div className="flex justify-center" aria-hidden><span className="spinner-ring block h-11 w-11" /></div>
      <p className="mt-3 text-sm text-[var(--dim)]">{label}</p>
    </div>
  );
}

export function Empty({ icon, title, hint, action }: {
  icon: string; title: string; hint?: string; action?: ReactNode;
}) {
  return (
    <div className="card px-5 py-10 text-center">
      <div className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name={icon} size={44} /></div>
      <p className="mt-3 font-bold">{title}</p>
      {hint && <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProgressBar({ pct, color = "var(--grad-accent)" }: { pct: number; color?: string }) {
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
      <h2 className="grad-title flex items-center gap-2 text-[1.35rem] font-black">{children}</h2>
      <span className="mt-1 block h-1 w-10 rounded-full bg-[var(--accent)]" aria-hidden />
      {sub && <p className="mt-0.5 text-sm text-[var(--dim)]">{sub}</p>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="alert-error mt-3 rounded-xl px-4 py-3 text-sm font-semibold">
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

/** تابات داخلية: كل قسم يفتح لوحده بدل ما الأقسام تتراكم تحت بعض. */
export function SubTabs({ tabs, value, onChange, label }: {
  tabs: { id: string; label: string; icon: string }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-black ${value === t.id ? "btn-grad" : "chip"}`}>
          <Icon name={t.icon} size={17} /> {t.label}
        </button>
      ))}
    </div>
  );
}

/* عرض رياضي مظبوط: الكسور (أ)/(ب) بتتعرض كسر حقيقي بسط ومقام،
   والجذر √(…) بخط فوق اللي تحته، و ^(…) أس و _(…) دليل سفلي. */
function balanced(s: string, start: number): [string, number] | null {
  if (s[start] !== "(") return null;
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") { depth--; if (depth === 0) return [s.slice(start + 1, i), i + 1]; }
  }
  return null;
}

function parseMath(s: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  let k = 0;
  const flush = () => {
    if (!buf) return;
    // عزل الصيغ اللاتينية/الرقمية باتجاه LTR عشان ما تتلخبطش جوه النص العربي
    const parts = buf.split(/([\u0600-\u06FF]+)/g).filter(Boolean);
    for (const part of parts) {
      if (/[\u0600-\u06FF]/.test(part) || !/[A-Za-z0-9]/.test(part)) out.push(part);
      else out.push(
        <bdi key={`${keyBase}-b${k++}`} dir="ltr" style={{ unicodeBidi: "isolate" }}>{part}</bdi>);
    }
    buf = "";
  };
  const frac = (num: string, den: string) => {
    flush();
    out.push(
      <span key={`${keyBase}-${k++}`} dir="ltr"
        className="mx-0.5 inline-flex flex-col items-center align-middle leading-tight">
        <span className="border-b-2 border-current px-1 pb-px">{parseMath(num, `${keyBase}n${k}`)}</span>
        <span className="px-1 pt-px">{parseMath(den, `${keyBase}d${k}`)}</span>
      </span>);
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] ?? "";
    // (A)/(B) كسر
    if (ch === "(") {
      const a = balanced(s, i);
      if (a && s[a[1]] === "/" && s[a[1] + 1] === "(") {
        const b = balanced(s, a[1] + 1);
        if (b) { frac(a[0], b[0]); i = b[1] - 1; continue; }
      }
    }
    // √(A) جذر، ولو بعده /عدد يبقى كسر
    if (ch === "√" && s[i + 1] === "(") {
      const a = balanced(s, i + 1);
      if (a) {
        const rest = s.slice(a[1]);
        const m = /^\/(\d+(?:\.\d+)?)/.exec(rest);
        const root = `√(${a[0]})`;
        if (m) { frac(root, m[1] ?? ""); i = a[1] + (m[0]?.length ?? 0) - 1; }
        else {
          flush();
          out.push(
            <span key={`${keyBase}-${k++}`} dir="ltr" className="whitespace-nowrap">
              √<span className="border-t-2 border-current px-0.5">{parseMath(a[0], `${keyBase}r${k}`)}</span>
            </span>);
          i = a[1] - 1;
        }
        continue;
      }
    }
    // عدد/√(A) كسر
    const numRoot = /^(\d+(?:\.\d+)?)\/√\(/.exec(s.slice(i));
    if (numRoot && (i === 0 || !/[\d.]/.test(s[i - 1] ?? ""))) {
      const a = balanced(s, i + (numRoot[0]?.length ?? 0) - 1);
      if (a) { frac(numRoot[1] ?? "", `√(${a[0]})`); i = a[1] - 1; continue; }
    }
    // ^(…) أس، _(…) دليل سفلي
    if ((ch === "^" || ch === "_") && s[i + 1] === "(") {
      const a = balanced(s, i + 1);
      if (a) {
        flush();
        out.push(ch === "^"
          ? <sup key={`${keyBase}-${k++}`}>{parseMath(a[0], `${keyBase}s${k}`)}</sup>
          : <sub key={`${keyBase}-${k++}`}>{parseMath(a[0], `${keyBase}s${k}`)}</sub>);
        i = a[1] - 1; continue;
      }
    }
    buf += ch;
  }
  flush();
  return out;
}

export function MathText({ text }: { text: string }) {
  return <>{parseMath(text, "m")}</>;
}

/* شرح الحل خطوة بخطوة — بيظهر بس بعد ما الطالب يجاوب ويأكد،
   وبيتولد بـMa3refa AI من السؤال والإجابة الصحيحة. */
export function StepExplain({ question, correctAnswer, myAnswer, subject, auto }: {
  question: string; correctAnswer: string; myAnswer?: string; subject?: string; auto?: boolean;
}) {
  const { token, requireAuth } = useApp();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const started = useRef(false);
  const explain = useMutation({
    mutationFn: () => api.aiChat({
      token: token ?? undefined, mode: "solve", subject: subject ?? "", style: "masri",
      message: `اشرح حل السؤال ده خطوة بخطوة لطالب ثالثة إعدادي، ووضّح ليه الإجابة الصحيحة هي الصح وليه إجابتي غلط لو مذكورة.\n\nالسؤال: ${question}\nالإجابة الصحيحة: ${correctAnswer}${myAnswer ? `\nإجابتي: ${myAnswer}` : ""}`,
    }),
    onSuccess: (r) => setText(r.reply),
    onError: (e) => setError(errMsg(e)),
  });
  useEffect(() => {
    if (auto && token && !started.current) { started.current = true; explain.mutate(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, token]);
  if (text)
    return (
      <div className="mt-2 rounded-xl bg-[var(--surface)] px-4 py-3">
        <p className="flex items-center gap-1.5 text-xs font-black text-[var(--accent-strong)]">
          <Icon name="ai" size={16} /> شرح الحل خطوة بخطوة
        </p>
        <p className="mt-1 whitespace-pre-wrap leading-8"><MathText text={text} /></p>
      </div>
    );
  return (
    <div className="mt-2">
      <button type="button" className="chip px-4 py-2 text-sm font-black text-[var(--accent-strong)]"
        disabled={explain.isPending}
        aria-label="اشرح لي الحل خطوة بخطوة"
        onClick={() => { if (!token) { requireAuth(); return; } setError(""); explain.mutate(); }}>
        <span className="flex items-center gap-1.5">
          <Icon name="ai" size={16} />
          {explain.isPending ? "Ma3refa AI بيشرح الحل…" : token ? "اشرح لي الحل خطوة بخطوة" : "سجّل دخولك عشان يوصلك شرح الحل خطوة بخطوة"}
        </span>
      </button>
      <ErrorNote message={error} />
    </div>
  );
}

/* تصحيح الإجابة المكتوبة تلقائيًا بعد التأكيد: صح / نص ونص / غلط + شرح الحل */
export function WrittenGrade({ question, modelAnswer, studentAnswer, subject, onVerdict }: {
  question: string; modelAnswer: string; studentAnswer: string; subject?: string;
  onVerdict?: (v: "correct" | "partial" | "wrong") => void;
}) {
  const { token, requireAuth } = useApp();
  const [result, setResult] = useState<{ verdict: string; explanation: string } | null>(null);
  const [error, setError] = useState("");
  const started = useRef(false);
  const grade = useMutation({
    mutationFn: () => api.gradeWritten({
      token: token ?? undefined, question, modelAnswer, studentAnswer, subject: subject ?? "",
    }),
    onSuccess: (r) => { setResult(r); onVerdict?.(r.verdict); },
    onError: (e) => setError(errMsg(e)),
  });
  useEffect(() => {
    if (token && !started.current) { started.current = true; grade.mutate(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  const label = result?.verdict === "correct" ? "صح! إجابتك صحيحة"
    : result?.verdict === "partial" ? "نص ونص — إجابة جزئية" : "إجابتك غلط";
  const color = result?.verdict === "correct" ? "var(--good)"
    : result?.verdict === "partial" ? "var(--warn-strong)" : "var(--bad)";
  return (
    <div className="mt-3 rounded-xl border-2 px-4 py-3" style={{ borderColor: result ? color : "var(--border)" }} role="status">
      {!token ? (
        <button type="button" className="chip px-4 py-2 text-sm font-black text-[var(--accent-strong)]"
          onClick={() => requireAuth()}>
          سجّل دخولك عشان المنصة تصحح إجابتك وتشرح لك الحل
        </button>
      ) : grade.isPending && !result ? (
        <p className="flex items-center gap-2 font-black">
          <Icon name="ai" size={18} className="text-[var(--accent-strong)]" /> المنصة بتصحح إجابتك…
        </p>
      ) : result ? (
        <>
          <p className="flex items-center gap-1.5 font-black" style={{ color }}>
            <Icon name={result.verdict === "correct" ? "check" : result.verdict === "partial" ? "alert" : "x"} size={18} />
            {label}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-black text-[var(--accent-strong)]">
            <Icon name="ai" size={16} /> شرح الحل خطوة بخطوة
          </p>
          <p className="mt-1 whitespace-pre-wrap leading-8"><MathText text={result.explanation} /></p>
          <p className="mt-3 text-xs font-black text-[var(--accent-strong)]">الحل النموذجي</p>
          <p className="mt-1 whitespace-pre-wrap leading-8"><MathText text={modelAnswer} /></p>
          <button type="button" className="chip mt-3 px-4 py-2 text-sm font-black text-[var(--accent-strong)]"
            disabled={grade.isPending}
            onClick={() => { setError(""); grade.mutate(); }}>
            {grade.isPending ? "بيقيّم إجابتك الجديدة…" : "عدّلت إجابتي — قيّمها تاني"}
          </button>
        </>
      ) : (
        <button type="button" className="chip px-4 py-2 text-sm font-black text-[var(--accent-strong)]"
          onClick={() => { setError(""); grade.mutate(); }}>
          صحّح إجابتي واشرح لي الحل
        </button>
      )}
      <ErrorNote message={error} />
    </div>
  );
}

/** كرة الذكاء الاصطناعي البصرية — حالتها بتتغير مع التفكير. */
export function AiOrb({ size = 44, state = "idle" }: { size?: number; state?: "idle" | "processing" }) {
  return <span className="ai-orb" data-state={state} aria-hidden
    style={{ width: size, height: size }} />;
}

/* لون كل مادة (الدفعة التانية): يبان في كروتها وأسئلتها ضمن هوية
   الكحلي × البرتقالي، وقيمه في theme.css للنهاري والليلي. */
export function subjectColor(id: string): string {
  const known = ["arabic", "english", "math", "science", "social", "tech", "religion", "art"];
  return known.includes(id) ? `var(--subj-${id})` : "var(--accent)";
}
