import { useEffect, useState } from "react";
import { arNum, daysUntil, fmtDate, todayStr } from "./lib";
import { Icon } from "./icons";

export interface ExamDay { date: string; label: string }

const DAILY_MESSAGES = [
  "فاضل {d} يوم على الامتحانات… مش ناوي تذاكر ولا مستني الوحي ينزل؟",
  "{d} يوم يا بطل، الكتاب مش هيذاكر نفسه، قوم افتحه بقى.",
  "الامتحانات على بعد {d} يوم، والموبايل مش هيحل مكانك في اللجنة.",
  "فاضل {d} يوم… لسه بتقول «هبدأ بكرة»؟ بكرة دي بقالها شهر.",
  "{d} يوم ويبدأ الجد، ذاكر دلوقتي عشان ما تعيّطش ليلة الامتحان.",
  "على فكرة فاضل {d} يوم بس، والمنهج مش هيصغر لو فضلت تبص له.",
  "{d} يوم يا وحش، صفحة واحدة النهاردة أحسن من ندم بعدين.",
  "الامتحان قرّب: {d} يوم. قوم اعمل شاي وافتح درس، يلا بينا.",
  "فاضل {d} يوم، صاحبك اللي بيقول «ما ذاكرتش» ده بيذاكر من وراك.",
  "{d} يوم على أول امتحان، النوم حلو بس النجاح أحلى.",
  "يا بطل، {d} يوم ويبدأ العد الحقيقي، حل نموذج واحد بس النهاردة.",
  "فاضل {d} يوم… المذاكرة مش هتوجع، بس الدرجات الوحشة بتوجع.",
  "{d} يوم، وكل يوم تأجيل بيقرّبك من جملة «ياريتني ذاكرت».",
  "الامتحانات بعد {d} يوم، خليك أذكى من الكسل وابدأ بأسهل درس.",
];

/** رسالة مذاكرة يومية باللهجة المصرية، بتتغير كل يوم. */
function dailyMessage(daysLeft: number, fullDaysLeft: number): string {
  if (daysLeft <= 0) return "النهاردة الامتحان يا بطل، ركّز وربنا معاك، إنت قدها.";
  if (daysLeft === 1) return "بكرة الامتحان! مراجعة خفيفة ونوم بدري، وسيب الباقي على ربنا.";
  if (daysLeft <= 3) return `فاضل ${arNum(daysLeft)} أيام بس، دي أيام المراجعة والحل، مش أيام النوم.`;
  const ordinal = Math.floor(new Date(`${todayStr()}T00:00:00`).getTime() / 86400000);
  const msg = DAILY_MESSAGES[ordinal % DAILY_MESSAGES.length] ?? DAILY_MESSAGES[0] ?? "";
  return msg.replace("{d}", arNum(fullDaysLeft));
}

const weekday = (iso: string) =>
  new Intl.DateTimeFormat("ar-EG", { weekday: "long" })
    .format(new Date(`${iso}T00:00:00`));

const monthName = (iso: string) =>
  new Intl.DateTimeFormat("ar-EG", { month: "long" })
    .format(new Date(`${iso}T00:00:00`));

const dayNumber = (iso: string) => arNum(Number(iso.slice(8, 10)));

/** جدول امتحانات الترم الأول + عد تنازلي حي لأقرب امتحان. */
export function ExamSchedule({ schedule }: { schedule: ExamDay[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const next = schedule.find((e) => daysUntil(e.date) >= 0);
  const doneCount = schedule.filter((e) => daysUntil(e.date) < 0).length;
  const target = next ? new Date(`${next.date}T00:00:00`).getTime() : 0;
  const diff = Math.max(0, target - now);
  const parts: [number, string][] = [
    [Math.floor(diff / 86400000), "يوم"],
    [Math.floor(diff / 3600000) % 24, "ساعة"],
    [Math.floor(diff / 60000) % 60, "دقيقة"],
    [Math.floor(diff / 1000) % 60, "ثانية"],
  ];

  return (
    <section aria-label="جدول امتحانات الصف الثالث الإعدادي" className="mt-5">
      <div className="hero-grad overflow-hidden rounded-3xl px-5 py-6 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="btn-grad grid size-12 shrink-0 place-items-center rounded-2xl">
            <Icon name="planner" size={26} />
          </span>
          <div>
            <h2 className="grad-title text-xl font-black leading-8 sm:text-2xl">
              جدول امتحانات الصف الثالث الإعدادي
            </h2>
            <p className="text-sm font-bold text-[var(--orange-300)]">
              الترم الأول ٢٠٢٦/٢٠٢٧ — من الخميس ١٤ يناير إلى الخميس ٢١ يناير ٢٠٢٧
            </p>
          </div>
        </div>
        {next ? (
          <>
            <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 font-black">
              <Icon name="hourglass" size={20} className="text-[var(--accent)]" />
              العد التنازلي لأقرب امتحان:
              <span className="text-[var(--orange-300)]">{next.label}</span>
              <span className="text-sm font-bold opacity-90">
                {weekday(next.date)} {fmtDate(next.date)}
              </span>
            </p>
            <div className="mt-3 grid max-w-md grid-cols-4 gap-2" role="timer"
              aria-label={`باقي على امتحان ${next.label}: ${arNum(parts[0]?.[0] ?? 0)} يوم و${arNum(parts[1]?.[0] ?? 0)} ساعة`}>
              {parts.map(([value, label], i) => (
                <div key={label}
                  className={`rounded-2xl border px-2 py-3 text-center backdrop-blur-sm ${
                    i === 0
                      ? "border-[var(--accent)]/60 bg-[var(--accent)]/20"
                      : "on-navy-chip"
                  }`}>
                  <p className="text-3xl font-black tabular-nums leading-9">{arNum(value)}</p>
                  <p className="text-xs font-black text-[var(--orange-300)]">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--orange-300)]/35 bg-[var(--accent)]/15 px-4 py-3 font-black leading-7" role="status">
              <Icon name="megaphone" size={20} className="mt-1 shrink-0 text-[var(--accent)]" />
              {dailyMessage(daysUntil(next.date), parts[0]?.[0] ?? 0)}
            </p>
          </>
        ) : (
          <p className="mt-4 font-black">امتحانات الترم الأول خلصت، بالتوفيق في النتيجة.</p>
        )}
      </div>

      <div className="card mt-3 overflow-hidden !rounded-3xl">
        <div className="btn-navy flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <h3 className="flex items-center gap-2 font-black text-white">
            <Icon name="calendar" size={20} className="text-[var(--accent)]" />
            أيام الامتحانات
          </h3>
          <span className="on-navy-chip rounded-full px-3 py-1 text-xs font-black">
            {doneCount > 0
              ? `خلص ${arNum(doneCount)} من ${arNum(schedule.length)}`
              : `${arNum(schedule.length)} أيام امتحان`}
          </span>
        </div>
        <ul aria-label="أيام امتحانات الترم الأول من ١٤ إلى ٢١ يناير ٢٠٢٧">
          {schedule.map((e, i) => {
            const d = daysUntil(e.date);
            const isNext = next?.date === e.date;
            const remaining = Math.floor(
              (new Date(`${e.date}T00:00:00`).getTime() - now) / 86400000,
            );
            return (
              <li key={e.date}
                className={`flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 ${
                  i > 0 ? "border-t border-[var(--border)]" : ""
                } ${isNext ? "bg-[var(--accent-soft)] shadow-[inset_-4px_0_0_var(--accent)]" : ""} ${
                  d < 0 ? "opacity-55" : ""
                }`}>
                <div
                  className={`w-14 shrink-0 rounded-2xl px-1 py-2 text-center ${
                    isNext
                      ? "btn-grad"
                      : d < 0
                        ? "bg-[var(--surface2)] text-[var(--dim)]"
                        : "btn-navy text-white"
                  }`}
                  aria-hidden="true">
                  <p className="text-2xl font-black leading-7 tabular-nums">{dayNumber(e.date)}</p>
                  <p className={`text-[11px] font-black leading-4 ${isNext || d < 0 ? "" : "text-[var(--orange-300)]"}`}>
                    {monthName(e.date)}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-black text-[var(--accent-strong)]">
                    {weekday(e.date)} {fmtDate(e.date)}
                    {isNext && (
                      <span className="btn-grad rounded-full px-2.5 py-0.5 text-[11px] font-black">
                        الامتحان الجاي
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-base font-black leading-7">{e.label}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-black whitespace-nowrap ${
                    d < 0
                      ? "bg-[var(--surface2)] text-[var(--dim)]"
                      : d === 0
                        ? "btn-grad"
                        : "bg-[var(--primary-soft)] text-[var(--text)]"
                  }`}>
                  {d < 0 ? (
                    <span className="flex items-center gap-1">
                      <Icon name="check" size={14} /> عدّى
                    </span>
                  ) : d === 0 ? "النهاردة" : d === 1 ? "بكرة" : `باقي ${arNum(remaining)} يوم`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
