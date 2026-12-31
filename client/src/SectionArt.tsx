import { useEffect, useId, useState, type ReactNode } from "react";
import type * as React from "react";
import { Icon } from "./icons";
import { arNum } from "./lib";

/* ══════════════════════════════════════════════════════════════════════
   رسوم الأقسام + دايرة التقدم (اختيارا عبدالعزيز ٣ و٤ — 2026-12-31)
   كل قسم ليه رسمة صغيرة مرسومة SVG بهوية مَعْرِفَة (كحلي × برتقالي)
   بدل الكلام بس، ودايرة التقدم بتتملى على حسب تقدم الطالب الحقيقي.
   الرسوم زخرفية بس (aria-hidden) وبتتحرك بهدوء وبتقف مع
   prefers-reduced-motion من theme.css.
   ══════════════════════════════════════════════════════════════════════ */

export type ArtKind =
  | "models" | "questions" | "book" | "robot" | "people" | "trophy"
  | "profile" | "rocket" | "globe" | "lab" | "podium" | "layers"
  | "flame" | "award" | "search" | "calendar" | "target" | "code"
  | "chart" | "checklist" | "star" | "library" | "cards" | "bookmark"
  | "bell" | "gear" | "swords" | "notebook" | "refresh" | "sparkles";

const O = "#f97316"; // برتقالي
const A = "#ffb020"; // كهرماني
const N = "#2b52b8"; // كحلي فاتح
const D = "#122a6b"; // كحلي غامق
const W = "#ffffff";

function Glyph({ kind }: { kind: ArtKind }) {
  switch (kind) {
    case "star":
    case "sparkles":
      return (
        <>
          <polygon points="60,18 68,42 93,42 73,57 80,82 60,67 40,82 47,57 27,42 52,42"
            fill={A} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          {kind === "sparkles" && (
            <>
              <circle cx="24" cy="24" r="3" fill={O} />
              <circle cx="98" cy="30" r="2.5" fill={A} />
              <circle cx="94" cy="70" r="3" fill={N} />
            </>
          )}
        </>
      );
    case "book":
    case "library":
      return (
        <>
          <path d="M60 30 C48 20 34 19 24 23 V72 C34 68 48 69 60 78 C72 69 86 68 96 72 V23 C86 19 72 20 60 30 Z"
            fill={D} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          <path d="M60 30 V78" stroke={A} strokeWidth="3" strokeLinecap="round" />
          <path d="M33 34 C41 32 48 33 53 36 M33 45 C41 43 48 44 53 47 M67 36 C72 33 79 32 87 34 M67 47 C72 44 79 43 87 45"
            stroke={W} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.85" />
          <polygon points="60,8 62.5,15 70,15 64,19.5 66,27 60,22.5 54,27 56,19.5 50,15 57.5,15" fill={A} />
        </>
      );
    case "models":
    case "checklist":
      return (
        <>
          <rect x="34" y="14" width="52" height="66" rx="8" fill={D} stroke={O} strokeWidth="3" />
          <rect x="48" y="8" width="24" height="12" rx="5" fill={O} />
          <path d="M44 36 l5 5 l9 -10 M44 54 l5 5 l9 -10" stroke={A} strokeWidth="4"
            strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M64 38 h14 M64 56 h14 M44 70 h34" stroke={W} strokeWidth="3.5"
            strokeLinecap="round" opacity="0.8" />
        </>
      );
    case "questions":
      return (
        <>
          <circle cx="46" cy="42" r="24" fill={D} stroke={O} strokeWidth="3" />
          <text x="46" y="54" textAnchor="middle" fontSize="34" fontWeight="900" fill={A}>؟</text>
          <circle cx="84" cy="62" r="17" fill={O} />
          <path d="M76 62 l6 6 l11 -12" stroke={W} strokeWidth="4.5" strokeLinecap="round"
            strokeLinejoin="round" fill="none" />
        </>
      );
    case "robot":
      return (
        <>
          <path d="M60 22 V12" stroke={O} strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="10" r="5" fill={A} />
          <rect x="30" y="24" width="60" height="46" rx="16" fill={D} stroke={O} strokeWidth="3" />
          <circle cx="47" cy="45" r="6" fill={A} />
          <circle cx="73" cy="45" r="6" fill={A} />
          <path d="M48 60 q12 8 24 0" stroke={W} strokeWidth="4" strokeLinecap="round" fill="none" />
          <rect x="20" y="40" width="8" height="16" rx="4" fill={O} />
          <rect x="92" y="40" width="8" height="16" rx="4" fill={O} />
        </>
      );
    case "people":
    case "profile":
      return (
        <>
          <circle cx="60" cy="34" r="15" fill={O} />
          <path d="M34 82 c2 -16 13 -24 26 -24 s24 8 26 24 Z" fill={D} stroke={O} strokeWidth="3" />
          {kind === "people" && (
            <>
              <circle cx="26" cy="44" r="10" fill={A} />
              <path d="M10 80 c1 -11 8 -17 16 -17 s15 6 16 17 Z" fill={N} />
              <circle cx="94" cy="44" r="10" fill={A} />
              <path d="M78 80 c1 -11 8 -17 16 -17 s15 6 16 17 Z" fill={N} />
            </>
          )}
          <polygon points="60,6 62,12 68,12 63,16 65,22 60,18 55,22 57,16 52,12 58,12" fill={A} />
        </>
      );
    case "trophy":
    case "award":
      return (
        <>
          <path d="M40 14 h40 v18 c0 14 -8 24 -20 24 s-20 -10 -20 -24 Z" fill={A} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          <path d="M40 20 c-12 -2 -16 4 -13 11 c2 6 8 8 14 7 M80 20 c12 -2 16 4 13 11 c-2 6 -8 8 -14 7"
            stroke={O} strokeWidth="4" fill="none" strokeLinecap="round" />
          <polygon points="60,24 63,32 71,32 65,37 67,45 60,40 53,45 55,37 49,32 57,32" fill={O} />
          <path d="M60 56 v10 M46 80 h28 M52 66 h16 l3 14 h-22 Z" fill={D} stroke={O} strokeWidth="3" strokeLinejoin="round" />
        </>
      );
    case "rocket":
      return (
        <>
          <path d="M60 6 c14 12 20 28 19 46 l-19 12 l-19 -12 c-1 -18 5 -34 19 -46 Z"
            fill={D} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="60" cy="34" r="9" fill={A} stroke={O} strokeWidth="3" />
          <path d="M42 52 c-8 4 -12 12 -13 22 l13 -6 M78 52 c8 4 12 12 13 22 l-13 -6" fill={O} />
          <path d="M52 66 c1 8 4 13 8 18 c4 -5 7 -10 8 -18 Z" fill={A} />
        </>
      );
    case "globe":
      return (
        <>
          <circle cx="60" cy="46" r="34" fill={D} stroke={O} strokeWidth="3" />
          <ellipse cx="60" cy="46" rx="16" ry="34" fill="none" stroke={A} strokeWidth="3" />
          <path d="M26 46 h68 M33 28 q27 10 54 0 M33 64 q27 -10 54 0" stroke={A} strokeWidth="3" fill="none" />
          <circle cx="92" cy="16" r="5" fill={O} />
          <ellipse cx="60" cy="46" rx="48" ry="14" fill="none" stroke={O} strokeWidth="2.5"
            strokeDasharray="5 6" transform="rotate(-18 60 46)" opacity="0.8" />
        </>
      );
    case "lab":
      return (
        <>
          <path d="M52 10 h16 M56 10 v22 l-18 34 c-3 6 1 12 8 12 h28 c7 0 11 -6 8 -12 l-18 -34 V10"
            fill={D} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 56 h32 l6 11 c2 5 -1 9 -7 9 H45 c-6 0 -9 -4 -7 -9 Z" fill={O} opacity="0.9" />
          <circle cx="54" cy="66" r="4" fill={A} />
          <circle cx="68" cy="60" r="3" fill={W} />
          <circle cx="62" cy="70" r="2.5" fill={W} />
        </>
      );
    case "podium":
      return (
        <>
          <rect x="44" y="38" width="32" height="42" rx="4" fill={O} />
          <rect x="14" y="56" width="28" height="24" rx="4" fill={D} stroke={N} strokeWidth="2.5" />
          <rect x="78" y="50" width="28" height="30" rx="4" fill={N} />
          <polygon points="60,6 64,17 76,17 66,24 70,36 60,28 50,36 54,24 44,17 56,17" fill={A} stroke={O} strokeWidth="2.5" strokeLinejoin="round" />
          <text x="60" y="68" textAnchor="middle" fontSize="20" fontWeight="900" fill={W}>1</text>
        </>
      );
    case "layers":
      return (
        <>
          <polygon points="60,12 96,32 60,52 24,32" fill={O} />
          <polygon points="24,48 60,68 96,48 96,60 60,80 24,60" fill={N} />
          <polygon points="24,64 60,84 96,64 96,74 60,92 24,74" fill={D} transform="translate(0,-8)" />
        </>
      );
    case "flame":
      return (
        <path d="M60 6 c4 16 22 24 22 44 c0 16 -10 28 -22 28 S38 66 38 50 c0 -10 5 -16 10 -24 c1 7 4 11 8 14 c-2 -12 0 -24 4 -34 Z"
          fill={O} stroke={A} strokeWidth="3" strokeLinejoin="round" />
      );
    case "search":
      return (
        <>
          <circle cx="50" cy="42" r="28" fill={D} stroke={O} strokeWidth="4" />
          <path d="M71 63 L96 84" stroke={O} strokeWidth="9" strokeLinecap="round" />
          <polygon points="50,26 54,37 66,37 56,44 60,56 50,48 40,56 44,44 34,37 46,37" fill={A} />
        </>
      );
    case "calendar":
      return (
        <>
          <rect x="24" y="18" width="72" height="62" rx="10" fill={D} stroke={O} strokeWidth="3" />
          <path d="M24 36 h72" stroke={O} strokeWidth="3" />
          <path d="M40 10 v14 M80 10 v14" stroke={A} strokeWidth="6" strokeLinecap="round" />
          <circle cx="42" cy="52" r="4" fill={A} /><circle cx="60" cy="52" r="4" fill={O} />
          <circle cx="78" cy="52" r="4" fill={W} opacity="0.8" />
          <circle cx="42" cy="68" r="4" fill={W} opacity="0.8" /><circle cx="60" cy="68" r="4" fill={A} />
        </>
      );
    case "target":
      return (
        <>
          <circle cx="54" cy="48" r="36" fill={D} stroke={O} strokeWidth="3" />
          <circle cx="54" cy="48" r="24" fill={W} opacity="0.92" />
          <circle cx="54" cy="48" r="13" fill={O} />
          <circle cx="54" cy="48" r="5" fill={A} />
          <path d="M54 48 L94 12" stroke={A} strokeWidth="5" strokeLinecap="round" />
          <polygon points="94,4 98,18 84,16" fill={O} />
        </>
      );
    case "code":
      return (
        <>
          <rect x="18" y="16" width="84" height="60" rx="10" fill={D} stroke={O} strokeWidth="3" />
          <path d="M18 30 h84" stroke={O} strokeWidth="3" />
          <circle cx="28" cy="23" r="3" fill={O} /><circle cx="39" cy="23" r="3" fill={A} />
          <text x="60" y="64" textAnchor="middle" fontSize="26" fontWeight="900" fill={A}
            fontFamily="monospace">{"</>"}</text>
        </>
      );
    case "chart":
      return (
        <>
          <rect x="26" y="52" width="14" height="28" rx="4" fill={N} />
          <rect x="48" y="38" width="14" height="42" rx="4" fill={O} />
          <rect x="70" y="24" width="14" height="56" rx="4" fill={A} />
          <path d="M24 44 L52 30 L78 16 L98 20" stroke={O} strokeWidth="4" fill="none"
            strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="98,10 100,24 86,20" fill={O} />
        </>
      );
    case "cards":
      return (
        <>
          <rect x="36" y="14" width="52" height="62" rx="9" fill={N} transform="rotate(8 62 45)" />
          <rect x="30" y="16" width="52" height="62" rx="9" fill={D} stroke={O} strokeWidth="3" transform="rotate(-6 56 47)" />
          <polygon points="56,30 60,41 72,41 62,48 66,60 56,52 46,60 50,48 40,41 52,41" fill={A} />
        </>
      );
    case "bookmark":
      return (
        <path d="M38 10 h44 v70 l-22 -16 l-22 16 Z" fill={O} stroke={A} strokeWidth="3" strokeLinejoin="round" />
      );
    case "bell":
      return (
        <>
          <path d="M60 12 a26 26 0 0 1 26 26 c0 16 5 22 9 27 H25 c4 -5 9 -11 9 -27 a26 26 0 0 1 26 -26 Z"
            fill={A} stroke={O} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="60" cy="76" r="7" fill={O} />
          <circle cx="88" cy="18" r="8" fill={O} stroke={W} strokeWidth="3" />
        </>
      );
    case "gear":
      return (
        <>
          {Array.from({ length: 8 }).map((_, i) => (
            <rect key={i} x="54" y="6" width="12" height="18" rx="4" fill={O}
              transform={`rotate(${i * 45} 60 46)`} />
          ))}
          <circle cx="60" cy="46" r="26" fill={D} stroke={O} strokeWidth="3" />
          <circle cx="60" cy="46" r="11" fill={A} />
        </>
      );
    case "swords":
      return (
        <>
          <path d="M28 14 L82 68 M92 14 L38 68" stroke={A} strokeWidth="7" strokeLinecap="round" />
          <path d="M24 62 l12 12 M96 62 l-12 12" stroke={O} strokeWidth="9" strokeLinecap="round" />
          <circle cx="60" cy="34" r="9" fill={O} stroke={W} strokeWidth="3" />
        </>
      );
    case "notebook":
      return (
        <>
          <rect x="30" y="12" width="60" height="68" rx="9" fill={D} stroke={O} strokeWidth="3" />
          <path d="M44 12 v68" stroke={A} strokeWidth="3" />
          <path d="M56 32 l14 14 M70 32 L56 46" stroke="#fa5252" strokeWidth="5" strokeLinecap="round" />
          <path d="M54 62 h24" stroke={W} strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
        </>
      );
    case "refresh":
      return (
        <>
          <path d="M88 34 a32 32 0 1 0 6 22" fill="none" stroke={O} strokeWidth="7" strokeLinecap="round" />
          <polygon points="96,18 98,40 76,34" fill={A} />
          <polygon points="60,34 64,45 76,45 66,52 70,64 60,56 50,64 54,52 44,45 56,45" fill={A} />
        </>
      );
    default:
      return null;
  }
}

/** رسمة قسم صغيرة بهوية المنصة — زخرفية، بتطفو بهدوء. */
export function SectionArt({ kind, className = "" }: { kind: ArtKind; className?: string }) {
  return (
    <svg viewBox="0 0 120 92" className={`section-art ${className}`} aria-hidden focusable="false">
      <circle cx="60" cy="46" r="42" fill="var(--accent-soft)" />
      <circle cx="60" cy="46" r="42" fill="none" stroke="var(--accent)" strokeWidth="1.6"
        strokeDasharray="4 7" opacity="0.45" />
      <circle cx="16" cy="20" r="2.4" fill={A} opacity="0.9" />
      <circle cx="106" cy="26" r="2" fill={O} opacity="0.9" />
      <circle cx="100" cy="76" r="2.4" fill={A} opacity="0.8" />
      <Glyph kind={kind} />
    </svg>
  );
}

/**
 * دايرة التقدم: حلقة ملونة بتتملى بنسبة تقدم الطالب الحقيقية
 * (pct من ٠ لـ١٠٠) وجواها مستواه، وبتتحرك بنعومة أول ما تظهر.
 */
export function ProgressRing({
  pct, size = 112, label, children,
}: {
  pct: number;
  size?: number;
  label: string;
  children?: ReactNode;
}) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const clamped = Math.min(100, Math.max(0, pct));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(clamped));
    return () => cancelAnimationFrame(raf);
  }, [clamped]);
  const r = 52;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="progress-ring relative shrink-0" style={{ width: size, height: size }}
      role="progressbar" aria-label={label}
      aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden focusable="false">
        <defs>
          <linearGradient id={`ring-${gid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffb020" />
            <stop offset="55%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ea580c" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface2)" strokeWidth="11" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={`url(#ring-${gid})`} strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
          className="progress-ring-arc" />
      </svg>
      <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   بطاقة الطالب الرقمية + احتفال الإجابة الصح + مشاركة النتيجة صورة
   (الدفعتان التانية والتالتة — 2026-12-31). كل الأرقام حقيقية من
   حساب الطالب، والزائر بيشوف شرطات بدل أرقام مخترعة.
   ══════════════════════════════════════════════════════════════════════ */
export interface StudentCardData {
  id: number; displayName: string; username: string; avatar: string;
  picture: string; academicYear: string; xp: number; level: number; streak: number;
}

export function StudentCard({ student, onClick }: {
  student: StudentCardData | null;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <span aria-hidden className="absolute -end-8 -top-10 h-36 w-36 rounded-full border-2 border-dashed border-[var(--orange-400)]/40" />
      <SectionArt kind="star" className="absolute -bottom-5 -end-3 h-24 w-32 opacity-60" />
      <span className="relative flex items-center gap-2.5">
        <span className="btn-grad logo-star flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" aria-hidden>
          <Icon name="star" size={24} />
        </span>
        <span className="leading-tight">
          <span className="block text-base font-black" dir="ltr" style={{ textAlign: "start" }}>Maarefa</span>
          <span className="block text-[11px] font-black text-[var(--orange-300)]">معرفة بلا حدود</span>
        </span>
        <span className="ms-auto rounded-full border border-[var(--orange-400)]/60 bg-white/10 px-3 py-1 text-[11px] font-black text-[var(--orange-200)]">
          بطاقة طالب رقمية
        </span>
      </span>
      <span className="relative mt-4 flex items-center gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-[var(--orange-300)] ring-[3px] ring-[var(--orange-400)]" aria-hidden>
          {student?.picture
            ? <img src={student.picture} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            : <Icon name={student?.avatar ?? "gradcap"} size={34} />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-2xl font-black leading-8">
            {student ? student.displayName : "طالب مَعْرِفَة"}
          </span>
          <span className="block text-sm font-bold leading-5 text-[var(--navy-200)]">
            {student
              ? `@${student.username} — الصف الثالث الإعدادي ${student.academicYear}`
              : "اعمل حساب مجاني وخلي بطاقتك باسمك ومستواك"}
          </span>
          <span className="mt-0.5 block text-xs font-black tracking-wider text-[var(--orange-300)]" dir="ltr" style={{ textAlign: "start" }}>
            {student ? `MA3REFA ID · ${String(student.id).padStart(4, "0")}` : "MA3REFA ID · ----"}
          </span>
        </span>
      </span>
      <span className="relative mt-4 grid grid-cols-3 gap-2 text-center">
        {([
          ["trophy", student ? arNum(student.level) : "—", "مستواك"],
          ["star", student ? arNum(student.xp) : "—", "نقطة XP"],
          ["flame", student ? arNum(student.streak) : "—", "يوم متتالي"],
        ] as const).map(([icon, value, label]) => (
          <span key={label} className="rounded-2xl border border-white/15 bg-white/10 px-1 py-2 backdrop-blur">
            <Icon name={icon} size={16} className="mx-auto text-[var(--orange-300)]" />
            <span className="mt-0.5 block text-lg font-black leading-6">{value}</span>
            <span className="block text-[10px] font-bold text-[var(--navy-200)]">{label}</span>
          </span>
        ))}
      </span>
    </>
  );
  const label = student
    ? `بطاقة الطالب الرقمية — ${student.displayName}، مستوى ${student.level}، ${student.xp} نقطة`
    : "بطاقة الطالب الرقمية — اعمل حساب مجاني";
  if (!onClick) {
    return <section aria-label={label} className="student-card block w-full p-4 sm:p-5">{inner}</section>;
  }
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="student-card block w-full p-4 text-start transition hover:-translate-y-0.5 sm:p-5">
      {inner}
    </button>
  );
}

/** نجوم صغيرة بتتناثر احتفالًا بإجابة صح — زخرفية وما بتعطّلش أي دوسة. */
export function Celebrate() {
  const stars = [
    [-120, -70, 0], [-80, -105, 60], [-35, -125, 20], [15, -130, 90],
    [65, -110, 40], [115, -75, 110], [-140, -15, 80], [140, -20, 30],
    [-95, 35, 130], [100, 40, 70], [-45, -55, 150], [45, -60, 120],
  ] as const;
  return (
    <span className="celebrate" aria-hidden>
      {stars.map(([dx, dy, delay], i) => (
        <span key={i} className="celebrate-star"
          style={{
            "--dx": `${dx}px`, "--dy": `${dy}px`, "--delay": `${delay}ms`,
            color: i % 3 === 0 ? "#ffb020" : i % 3 === 1 ? "#f97316" : "#fb923c",
          } as React.CSSProperties}>
          <Icon name="star" size={i % 2 ? 18 : 24} />
        </span>
      ))}
    </span>
  );
}

function drawShareImage(opts: {
  name: string; headline: string; level: number; xp: number; streak: number;
}): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, "#0a1a47"); bg.addColorStop(0.58, "#050d2b"); bg.addColorStop(1, "#122a6b");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1080);
  const glow = ctx.createRadialGradient(880, 140, 40, 880, 140, 520);
  glow.addColorStop(0, "rgba(249,115,22,0.55)"); glow.addColorStop(1, "rgba(249,115,22,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = "rgba(251,146,60,0.75)"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(36, 36, 1008, 1008, 56); ctx.stroke();
  // نجمة الشعار
  const star = (cx: number, cy: number, r: number, fill: string) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      const x = cx + rad * Math.cos(ang), y = cy + rad * Math.sin(ang);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  star(540, 215, 95, "#ffb020");
  star(150, 160, 26, "#f97316"); star(930, 300, 20, "#fb923c");
  star(180, 880, 22, "#fb923c"); star(905, 905, 28, "#ffb020");
  ctx.textAlign = "center"; ctx.direction = "rtl";
  const font = (w: number, s: number) => `${w} ${s}px Cairo, system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff"; ctx.font = font(900, 84);
  ctx.fillText("مَعْرِفَة | MA3REFA", 540, 405);
  ctx.fillStyle = "#fdba74"; ctx.font = font(800, 42);
  ctx.fillText("معرفة بلا حدود — الصف الثالث الإعدادي", 540, 465);
  ctx.fillStyle = "#ffffff"; ctx.font = font(900, 72);
  ctx.fillText(opts.name, 540, 590);
  const grad = ctx.createLinearGradient(240, 0, 840, 0);
  grad.addColorStop(0, "#ffb020"); grad.addColorStop(0.55, "#f97316"); grad.addColorStop(1, "#fb923c");
  ctx.fillStyle = grad; ctx.font = font(900, 92);
  ctx.fillText(opts.headline, 540, 715);
  ctx.fillStyle = "#dde6fd"; ctx.font = font(800, 48);
  ctx.fillText(`مستوى ${opts.level}  •  ${opts.xp} نقطة XP  •  ${opts.streak} يوم متتالي`, 540, 810);
  ctx.fillStyle = "#a9bce8"; ctx.font = font(700, 38);
  ctx.fillText("رحلتك نحو المعرفة تبدأ من هنا", 540, 960);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/** زرار مشاركة النتيجة: صورة بهوية معرفة فيها اسم الطالب ومستواه ونقاطه الحقيقية. */
export function ShareResultButton({ student, headline, className = "" }: {
  student: StudentCardData;
  headline: string;
  className?: string;
}) {
  const [state, setState] = useState<"" | "busy" | "done" | "error">("");
  const share = async () => {
    setState("busy");
    try {
      const blob = await drawShareImage({
        name: student.displayName, headline,
        level: student.level, xp: student.xp, streak: student.streak,
      });
      if (!blob) { setState("error"); return; }
      const file = new File([blob], "ma3refa-result.png", { type: "image/png" });
      const nav = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
        share?: (d: { files: File[]; title: string; text: string }) => Promise<void>;
      };
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({
          files: [file], title: "نتيجتي في مَعْرِفَة",
          text: `${headline} — مستوى ${student.level} و${student.xp} نقطة في منصة مَعْرِفَة`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "ma3refa-result.png"; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      setState("done");
    } catch {
      setState("error");
    }
  };
  return (
    <span className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <button type="button" onClick={() => void share()} disabled={state === "busy"}
        aria-label="شارك نتيجتك ومستواك في صورة بهوية مَعْرِفَة"
        className="btn-grad flex items-center gap-2 rounded-full px-5 py-2.5 font-black">
        <Icon name="share" size={19} />
        {state === "busy" ? "بنجهّز الصورة…" : "شارك نتيجتي"}
      </button>
      {state === "done" && <span className="text-xs font-bold text-[var(--good)]" role="status">الصورة جاهزة واتشاركت أو اتنزّلت على جهازك</span>}
      {state === "error" && <span className="text-xs font-bold text-[var(--bad)]" role="alert">المشاركة ما نفعتش من هنا، جرّب تاني</span>}
    </span>
  );
}
