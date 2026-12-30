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

/** جدول امتحانات الترم الأول + عد تنازلي حي لأقرب امتحان. */
export function ExamSchedule({ schedule }: { schedule: ExamDay[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const next = schedule.find((e) => daysUntil(e.date) >= 0);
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
        <h2 className="flex items-center gap-2 text-xl font-black sm:text-2xl">
          <Icon name="planner" size={26} />
          جدول امتحانات الصف الثالث الإعدادي — الترم الأول ٢٠٢٦/٢٠٢٧
        </h2>
        <p className="mt-1 text-sm opacity-90">
          من الخميس ١٤ يناير إلى الخميس ٢١ يناير ٢٠٢٧
        </p>
        {next ? (
          <>
            <p className="mt-4 flex items-center gap-2 font-black">
              <Icon name="hourglass" size={20} />
              العد التنازلي لأقرب امتحان: {next.label} — {weekday(next.date)} {fmtDate(next.date)}
            </p>
            <div className="mt-3 grid max-w-md grid-cols-4 gap-2" role="timer"
              aria-label={`باقي على امتحان ${next.label}: ${arNum(parts[0]?.[0] ?? 0)} يوم و${arNum(parts[1]?.[0] ?? 0)} ساعة`}>
              {parts.map(([value, label]) => (
                <div key={label} className="rounded-2xl bg-white/15 px-2 py-3 text-center">
                  <p className="text-3xl font-black tabular-nums">{arNum(value)}</p>
                  <p className="text-xs font-bold opacity-90">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white/15 px-4 py-3 font-black leading-7" role="status">
              <Icon name="megaphone" size={20} className="mt-1" />
              {dailyMessage(daysUntil(next.date), parts[0]?.[0] ?? 0)}
            </p>
          </>
        ) : (
          <p className="mt-4 font-black">امتحانات الترم الأول خلصت، بالتوفيق في النتيجة.</p>
        )}
      </div>

      <div className="card mt-3 overflow-hidden">
        <table className="w-full text-start">
          <caption className="sr-only">
            جدول امتحانات الصف الثالث الإعدادي، الترم الأول ٢٠٢٦/٢٠٢٧، من ١٤ إلى ٢١ يناير ٢٠٢٧
          </caption>
          <thead>
            <tr className="bg-[var(--surface2)] text-sm">
              <th scope="col" className="px-4 py-3 text-start font-black">اليوم</th>
              <th scope="col" className="px-4 py-3 text-start font-black">التاريخ</th>
              <th scope="col" className="px-4 py-3 text-start font-black">المادة</th>
              <th scope="col" className="px-4 py-3 text-start font-black">باقي</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((e) => {
              const d = daysUntil(e.date);
              const isNext = next?.date === e.date;
              return (
                <tr key={e.date}
                  className={`border-t border-[var(--border)] ${isNext ? "bg-[var(--surface2)] font-black" : ""} ${d < 0 ? "opacity-50" : ""}`}>
                  <td className="px-4 py-3 font-bold">{weekday(e.date)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtDate(e.date)}</td>
                  <td className="px-4 py-3 font-bold">
                    {e.label}
                    {isNext && (
                      <span className="btn-grad ms-2 rounded-full px-2.5 py-0.5 text-xs font-black">
                        الامتحان الجاي
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-bold">
                    {d < 0 ? "عدّى" : d === 0 ? "النهاردة" : d === 1 ? "بكرة"
                      : `${arNum(Math.floor((new Date(`${e.date}T00:00:00`).getTime() - now) / 86400000))} يوم`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
