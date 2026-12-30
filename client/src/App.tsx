import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { setFailureNoticeText } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { api, type ApiResponse } from "./api";
import {
  arNum, Ctx, Empty, ErrorNote, errMsg,
  ProgressBar, SectionTitle, Spinner, useApp, type Route, MathText, StepExplain,
} from "./lib";
import { ModelList, ModelsHome, ModelSolver } from "./Models";
import { CurriculumHome, LessonView, SubjectCurriculum } from "./Curriculum";
import { AiHome, ExamsHome } from "./Ai";
import {
  Admin, Analytics, Bookmarks, Flashcards, Library, Mistakes,
  Planner, Profile, SmartSearch,
} from "./More";
import { AVATARS, Icon } from "./icons";
import { ExamSchedule } from "./Schedule";
import { persistToken, readStoredToken, restoreTokenFromBackup } from "./session";
import { QuestionFigure, hasFigure } from "./Figures";
import { ChallengeHome } from "./Challenge";
import { EcosystemHome } from "./Ecosystem";
import { AcademyHome, CodeHome } from "./Academy";
import { Achievements, FocusMode, Notifications, RevisionCenter, SettingsPage } from "./Extra";

type Boot = ApiResponse<typeof api, "getBootstrap">;

setFailureNoticeText(() => "حصلت مشكلة في الاتصال، جرّب تاني.");

const NAV: { tab: Route["tab"]; label: string; en: string; icon: string }[] = [
  { tab: "home", label: "الرئيسية", en: "Home", icon: "home" },
  { tab: "models", label: "النماذج", en: "Models", icon: "models" },
  { tab: "curriculum", label: "المنهج", en: "Curriculum", icon: "curriculum" },
  { tab: "ai", label: "Ma3refa AI", en: "Ma3refa AI", icon: "ai" },
  { tab: "exams", label: "امتحانات", en: "Exams", icon: "exams" },
  { tab: "academy", label: "الأكاديمية", en: "Academy", icon: "academy" },
  { tab: "code", label: "البرمجة", en: "Code", icon: "code" },
  { tab: "challenge", label: "تحدي صديق", en: "Challenge", icon: "challenge" },
  { tab: "ecosystem", label: "المنظومة", en: "Ecosystem", icon: "globe" },
  { tab: "planner", label: "المخطط", en: "Planner", icon: "planner" },
  { tab: "focus", label: "التركيز", en: "Focus", icon: "focus" },
  { tab: "more", label: "المزيد", en: "More", icon: "more" },
];
const MOBILE_NAV = NAV.filter((n) =>
  ["home", "models", "curriculum", "ai", "ecosystem", "academy", "code", "more"].includes(n.tab));
const DESKTOP_NAV = NAV.filter((n) =>
  ["home", "models", "curriculum", "ai", "exams", "academy", "code", "challenge", "ecosystem", "more"].includes(n.tab));

export function App() {
  const [token, setTokenState] = useState<string | null>(() => readStoredToken());
  const [route, setRoute] = useState<Route>({ tab: "home" });
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<Route | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("edrakx-theme") as "light" | "dark") ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  const queryClient = useQueryClient();
  const [lang, setLang] = useState<string>(() => localStorage.getItem("edrakx-lang") ?? "ar");
  const [fontScale, setFontScale] = useState<number>(
    () => Number(localStorage.getItem("edrakx-font") ?? 100));

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "ar";
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    document.documentElement.style.fontSize = `${(fontScale / 100) * 16}px`;
    localStorage.setItem("edrakx-lang", lang);
    localStorage.setItem("edrakx-font", String(fontScale));
  }, [lang, fontScale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("edrakx-theme", theme);
  }, [theme]);

  const setToken = (t: string | null) => {
    persistToken(t);
    setTokenState(t);
    queryClient.invalidateQueries();
  };

  /* تسجيل الدخول مرة واحدة: الجلسة محفوظة على الجهاز وترجع لوحدها عند
     فتح المنصة، وتفضل شغالة لحد تسجيل الخروج. */
  useEffect(() => {
    if (token) { persistToken(token); return; }
    let alive = true;
    void restoreTokenFromBackup().then((saved) => {
      if (alive && saved) { persistToken(saved); setTokenState(saved); }
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const nav = (r: Route) => { setRoute(r); window.scrollTo({ top: 0 }); };
  const requireAuth = (next?: Route) => {
    if (token) return true;
    setPendingRoute(next ?? null);
    setAuthOpen(true);
    return false;
  };

  const boot = useQuery({
    queryKey: ["bootstrap", token],
    queryFn: () => api.getBootstrap({ token: token ?? undefined }),
  });

  return (
    <Ctx.Provider value={{ token, setToken, nav, route, requireAuth }}>
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/92 pt-safe backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1.5 px-2 py-2.5 sm:gap-2 sm:px-3">
            <button type="button" className="flex shrink-0 items-center gap-2 text-start"
              aria-label="مَعْرِفَة | MA3REFA — الرئيسية" onClick={() => nav({ tab: "home" })}>
              <span className="btn-grad flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-lg font-black sm:h-10 sm:w-10 sm:text-xl" aria-hidden>م</span>
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-sm font-black sm:text-base">مَعْرِفَة <span className="text-[var(--accent)]" dir="ltr">| MA3REFA</span></span>
                <span className="hidden text-[10px] font-bold tracking-wide text-[var(--dim)] min-[420px]:block" dir="ltr">LEARN SMARTER. ACHIEVE MORE.</span>
              </span>
            </button>
            <nav className="ms-auto hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex" aria-label="التنقل الرئيسي">
              {DESKTOP_NAV.map((n) => (
                <button key={n.tab} type="button" aria-current={route.tab === n.tab ? "page" : undefined}
                  onClick={() => nav({ tab: n.tab } as Route)}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-2 text-[13px] font-bold ${route.tab === n.tab ? "btn-grad" : "hover:bg-[var(--surface2)]"}`}>
                  <Icon name={n.icon} size={17} /> {lang === "en" ? n.en : n.label}
                </button>
              ))}
            </nav>
            <div className="ms-auto flex items-center gap-1.5 sm:gap-2 lg:ms-0">
              <MessagesButton />
              <button type="button" className="chip hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg min-[480px]:flex sm:h-10 sm:w-10"
                aria-label="إشعاراتي"
                onClick={() => nav({ tab: "more", section: "notifications" })}>
                <Icon name="bell" size={20} />
              </button>
              <button type="button" className="chip flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg sm:h-10 sm:w-10"
                aria-label={theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <Icon name={theme === "dark" ? "sun" : "moon"} size={20} />
              </button>
              {boot.data?.student ? (
                <button type="button" className="chip flex items-center gap-2 rounded-full px-3 py-2 text-sm font-black"
                  aria-label="ملفي الشخصي"
                  onClick={() => nav({ tab: "more", section: "profile" })}>
                  {boot.data.student.picture ? (
                    <img src={boot.data.student.picture} alt="" className="h-6 w-6 rounded-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-[var(--accent)]" aria-hidden><Icon name={boot.data.student.avatar} size={20} /></span>
                  )}
                  <span className="hidden sm:inline">{boot.data.student.displayName}</span>
                  <span className="flex items-center gap-1 text-[var(--accent)]"><Icon name="star" size={16} /> {arNum(boot.data.student.xp)}</span>
                </button>
              ) : (
                <button type="button" className="btn-grad shrink-0 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-black sm:px-4 sm:text-sm"
                  onClick={() => setAuthOpen(true)}>
                  دخول / حساب جديد
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 lg:pb-12">
          {boot.isPending ? <Spinner label="بنجهّز منصتك…" />
            : boot.error || !boot.data ? (
              <Empty icon="alert" title="المنصة مش متاحة دلوقتي" hint={errMsg(boot.error)}
                action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
                  onClick={() => boot.refetch()}>جرّب تاني</button>} />
            ) : (
              <Page boot={boot.data} route={route} onSettings={(v) => { setFontScale(v.fontScale); setLang(v.lang); }} />
            )}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur lg:hidden"
          aria-label="التنقل السفلي">
          <div className="grid grid-cols-8">
            {MOBILE_NAV.map((n) => (
              <button key={n.tab} type="button" aria-current={route.tab === n.tab ? "page" : undefined}
                aria-label={lang === "en" ? n.en : n.label}
                onClick={() => nav({ tab: n.tab } as Route)}
                className={`flex flex-col items-center gap-0.5 px-0.5 py-2 text-[10px] font-bold leading-tight ${
                  route.tab === n.tab ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                <span aria-hidden><Icon name={n.icon} size={22} /></span>
                {lang === "en" ? n.en : n.label}
              </button>
            ))}
          </div>
        </nav>

        {authOpen && (
          <AuthModal
            onClose={() => setAuthOpen(false)}
            onDone={() => {
              setAuthOpen(false);
              if (pendingRoute) nav(pendingRoute);
              setPendingRoute(null);
            }}
          />
        )}
      </div>
    </Ctx.Provider>
  );
}

function Page({ boot, route, onSettings }: { boot: Boot; route: Route; onSettings: (v: { fontScale: number; lang: string }) => void }) {
  switch (route.tab) {
    case "home": return <Home boot={boot} />;
    case "models":
      if (route.subject && route.index !== undefined)
        return <ModelSolver subjectId={route.subject} index={route.index} mode={route.mode ?? "practice"} />;
      if (route.subject) return <ModelList boot={boot} subjectId={route.subject} />;
      return <ModelsHome boot={boot} />;
    case "curriculum":
      if (route.subject && route.lessonKey)
        return <LessonView subjectId={route.subject} lessonKey={route.lessonKey}
          lessonTitle={route.lessonTitle ?? ""} subjectName={route.subjectName ?? ""} />;
      if (route.subject) return <SubjectCurriculum subjectId={route.subject} />;
      return <CurriculumHome />;
    case "ai": return <AiHome boot={boot} preset={route.preset} subject={route.subject} />;
    case "exams": return <ExamsHome boot={boot} />;
    case "challenge": return <ChallengeHome boot={boot} />;
    case "planner": return <Planner boot={boot} />;
    case "academy": return <AcademyHome boot={boot} courseKey={route.course} />;
    case "code": return <CodeHome boot={boot} trackKey={route.track} />;
    case "focus": return <FocusMode />;
    case "ecosystem": return <EcosystemHome section={route.section} />;
    case "more": return <MoreMenu boot={boot} section={route.section} onSettings={onSettings} />;
  }
}

function MoreMenu({ boot, section, onSettings }: { boot: Boot; section?: string; onSettings: (v: { fontScale: number; lang: string }) => void }) {
  const { nav } = useApp();
  if (section === "analytics") return <Analytics boot={boot} />;
  if (section === "library") return <Library />;
  if (section === "mistakes") return <Mistakes />;
  if (section === "flashcards") return <Flashcards />;
  if (section === "bookmarks") return <Bookmarks />;
  if (section === "search") return <SmartSearch boot={boot} />;
  if (section === "profile") return <Profile boot={boot} />;
  if (section === "revision") return <RevisionCenter boot={boot} />;
  if (section === "achievements") return <Achievements boot={boot} />;
  if (section === "notifications") return <Notifications />;
  if (section === "settings") return <SettingsPage boot={boot} onSettings={onSettings} />;
  if (section === "focus") return <FocusMode />;
  if (section === "challenge") return <ChallengeHome boot={boot} />;
  if (section === "planner") return <Planner boot={boot} />;
  if (section === "ecosystem") return <EcosystemHome />;
  if (section === "admin") return <Admin />;
  const items: [string, string, string, string][] = [
    ["analytics", "analytics", "تحليلاتي", "مستواك في المواد وشاراتك ولوحة الصدارة"],
    ["mistakes", "mistakes", "دفتر الأخطاء", "كل غلطاتك متجمعة للمراجعة"],
    ["flashcards", "flashcards", "بطاقات المراجعة", "تكرار متباعد يثبّت المعلومة"],
    ["library", "library", "المكتبة الذكية", "ملفاتك وملاحظاتك وكتب الوزارة"],
    ["bookmarks", "bookmark", "المحفوظات", "الدروس اللي حفظتها"],
    ["search", "search", "البحث الذكي", "دوّر في المنصة والويب"],
    ["profile", "user", "ملفي الشخصي", "بياناتك وأفاتارك ونقاطك"],
    ["revision", "revision", "المراجعة الذكية", "أخطاؤك وبطاقاتك وقوانينك بأولوية أدائك"],
    ["achievements", "trophy", "إنجازاتي", "شاراتك وتقريرك الأسبوعي ولوحة الصدارة"],
    ["focus", "focus", "وضع التركيز", "جلسات مذاكرة بمؤقّت وهدف واحد"],
    ["challenge", "challenge", "تحدي صديق", "نافس صاحبك على نفس النموذج الرسمي"],
    ["planner", "planner", "مخطط المذاكرة", "مهامك وجدولك وخطة Ma3refa AI"],
    ["ecosystem", "globe", "منظومة مَعْرِفَة", "أكاديميات ومشاريع ومجتمع وأصدقاء ورسائل"],
    ["notifications", "bell", "إشعاراتي", "مهام وبطاقات وامتحانات قادمة"],
    ["settings", "settings", "الإعدادات", "الخط واللغة والإشعارات والخصوصية"],
  ];
  items.push(["admin", "admin", "لوحة تحكم الإدارة", "إعلانات ودروس وإحصاءات المنصة — دخول الإدارة بس"]);
  return (
    <div>
      <h1 className="text-2xl font-black">المزيد</h1>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(([id, icon, title, hint]) => (
          <button key={id} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={title}
            onClick={() => nav({ tab: "more", section: id })}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent)]" aria-hidden><Icon name={icon} size={26} /></span>
            <span>
              <span className="block font-black">{title}</span>
              <span className="block text-sm text-[var(--dim)]">{hint}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-[var(--dim)]">
        مَعْرِفَة | MA3REFA — منصة مجانية لطلاب الصف الثالث الإعدادي في مصر، ٢٠٢٦/٢٠٢٧.
      </p>
    </div>
  );
}

function Home({ boot }: { boot: Boot }) {
  const { nav, token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [dailyChoice, setDailyChoice] = useState<number | null>(null);
  const [dailyResult, setDailyResult] = useState<null | { correct: boolean; correctIndex: number; answer: string; xpEarned: number }>(null);
  const [dailyError, setDailyError] = useState("");
  const answerDaily = useMutation({
    mutationFn: (chosen: number) => api.answerDaily({ token: token ?? undefined, chosen }),
    onSuccess: (r) => {
      setDailyResult(r);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setDailyError(errMsg(e)),
  });
  const student = boot.student;
  const d = boot.dashboard;

  return (
    <div>
      <section className="hero-grad overflow-hidden rounded-3xl px-5 py-7 sm:px-8">
        <p className="text-sm font-bold opacity-90">
          {student ? `أهلًا يا ${student.displayName}` : "أهلًا بيك في مَعْرِفَة | MA3REFA"}
        </p>
        <h1 className="mt-1 max-w-2xl text-3xl font-black leading-snug sm:text-4xl">
          افهم — اتدرّب — اختبر — اتفوّق
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 opacity-95 sm:text-base">
          منصة مجانية بالكامل لثالثة إعدادي: النماذج الاسترشادية الرسمية كلها مكتوبة نصيًا
          ({arNum(boot.totals.models)} نموذجًا و{arNum(boot.totals.questions)} سؤال بالحلول والتصحيح الفوري)،
          منهج الترم الأول درس درس (والترم الثاني هيتضاف بترتيب كتابه أول ما يصدر رسميًا)، ومدرس ذكاء اصطناعي يشرح ويحل معاك،
          وأكاديمية مهارات وبرمجة من الصفر — كل الأقسام مجانية بالكامل من غير أي باقات مدفوعة.
        </p>
        <p className="mt-2 text-xs font-black tracking-widest opacity-90" dir="ltr">LEARN SMARTER. ACHIEVE MORE.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-black text-[#0b2a63]"
            onClick={() => nav({ tab: "models" })}>
            <Icon name="models" size={20} /> حل النماذج الرسمية
          </button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "ai" })}>
            <Icon name="ai" size={20} /> اسأل Ma3refa AI
          </button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "challenge" })}>
            <Icon name="challenge" size={20} /> تحدّي صاحبك
          </button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "code" })}>
            <Icon name="code" size={20} /> أكاديمية البرمجة
          </button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "ecosystem" })}>
            <Icon name="globe" size={20} /> منظومة مَعْرِفَة
          </button>
          <button type="button" className="flex items-center gap-2 rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "focus" })}>
            <Icon name="focus" size={20} /> وضع التركيز
          </button>
          {!student && (
            <button type="button" className="rounded-2xl bg-cyan-300 px-5 py-3 font-black text-[#06324a]"
              onClick={() => requireAuth({ tab: "home" })}>
              اعمل حساب مجاني
            </button>
          )}
        </div>
      </section>

      <HomeLeaderboard boot={boot} />

      <ExamSchedule schedule={boot.examSchedule} />

      {boot.announcements.length > 0 && (
        <div className="mt-4 space-y-2">
          {boot.announcements.map((a) => (
            <div key={a.id} className="card border-s-4 !border-s-[var(--accent2)] p-4" role="status">
              <p className="flex items-center gap-2 font-black"><Icon name="megaphone" size={19} className="text-[var(--accent)]" /> {a.title}</p>
              {a.body && <p className="mt-1 text-sm leading-7">{a.body}</p>}
            </div>
          ))}
        </div>
      )}

      {!student && (
        <>
          <SectionTitle sub="كلها مجانية — سجّل حسابًا عشان تقدمك يتحفظ">أقسام المنصة</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ["academy", "academy", "Ma3refa Academy", "مهارات دراسة وتفكير وإنجليزية وذكاء اصطناعي بشهادات"],
              ["code", "code", "Code Academy", "٨٩ لغة وتقنية من الصفر ومكان تجربة أكواد بيشتغل ويطلع نتيجة ومدرس AI"],
              ["focus", "focus", "وضع التركيز", "جلسات مذاكرة بمؤقّت وهدف واحد"],
            ] as const).map(([tab, icon, title, hint]) => (
              <button key={tab} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`فتح ${title}`}
                onClick={() => nav({ tab } as Route)}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent)]" aria-hidden>
                  <Icon name={icon} size={26} />
                </span>
                <span className="mt-2 block font-black">{title}</span>
                <span className="block text-sm text-[var(--dim)]">{hint}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {student && d && (
        <>
          <SectionTitle>تقدمك الحقيقي</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["star", `${arNum(student.xp)} XP`, `مستوى ${arNum(student.level)}`],
              ["flame", `${arNum(student.streak)} يوم`, "سلسلة المذاكرة"],
              ["models", `${arNum(d.modelsSolved)} نموذج`, "من النماذج الرسمية"],
              ["curriculum", `${arNum(d.lessonsDone)}/${arNum(d.lessonsTotal)} درس`, "من منهج الترم الأول"],
            ].map(([icon, value, label]) => (
              <div key={label} className="card p-4 text-center">
                <p className="flex justify-center text-[var(--accent)]" aria-hidden><Icon name={icon ?? ""} size={30} /></p>
                <p className="mt-1 text-xl font-black">{value}</p>
                <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
              </div>
            ))}
          </div>
          <div className="card mt-3 p-4">
            <div className="flex justify-between text-sm font-bold">
              <span>إنجاز منهج الترم الأول</span>
              <span>{d.lessonsTotal ? arNum(Math.round((d.lessonsDone / d.lessonsTotal) * 100)) : arNum(0)}٪</span>
            </div>
            <div className="mt-2">
              <ProgressBar pct={d.lessonsTotal ? (d.lessonsDone / d.lessonsTotal) * 100 : 0} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
              <span className="chip px-3 py-1.5">مهام النهاردة: {arNum(d.todayTasksDone)}/{arNum(d.todayTasks)}</span>
              <span className="chip px-3 py-1.5">أخطاء محتاجة مراجعة: {arNum(d.mistakesOpen)}</span>
              <button type="button" className="chip px-3 py-1.5 text-[var(--accent)]"
                onClick={() => nav({ tab: "more", section: "analytics" })}>شوف تحليلاتك <Icon name="forward" size={16} /></button>
            </div>
          </div>
          <div className="card mt-3 border-s-4 !border-s-[var(--accent2)] p-4" role="status">
            <p className="flex items-center gap-2 font-black">
              <Icon name="sparkles" size={19} className="text-[var(--accent)]" /> توصية Ma3refa AI ليك النهاردة
            </p>
            <p className="mt-1 text-sm leading-7">{d.recommendation}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
              <span className="chip px-3 py-1.5">آخر ٧ أيام: {arNum(d.weekAttempts)} محاولة — متوسط {arNum(d.weekAvg)}٪</span>
              <span className="chip px-3 py-1.5">تركيز: {arNum(d.focusMinutes)} دقيقة</span>
              <span className="chip px-3 py-1.5">شهادات أكاديمية: {arNum(d.certificates)}</span>
            </div>
          </div>
          {d.continueLesson && (
            <>
              <SectionTitle>استكمل من حيث توقفت</SectionTitle>
              <button type="button" className="card flex w-full items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`استكمال درس ${d.continueLesson.lessonTitle}`}
                onClick={() => nav({
                  tab: "curriculum", subject: d.continueLesson!.subjectId,
                  lessonKey: d.continueLesson!.lessonKey,
                  lessonTitle: d.continueLesson!.lessonTitle,
                  subjectName: d.continueLesson!.subjectName,
                })}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent)]" aria-hidden>
                  <Icon name="play" size={26} />
                </span>
                <span className="flex-1">
                  <span className="block font-black">{d.continueLesson.lessonTitle}</span>
                  <span className="block text-sm text-[var(--dim)]">{d.continueLesson.subjectName} — الترم الأول</span>
                </span>
                <span className="font-black text-[var(--accent)]">كمّل <Icon name="forward" size={16} /></span>
              </button>
            </>
          )}
          {d.nextTasks.length > 0 && (
            <>
              <SectionTitle>مهامك القادمة</SectionTitle>
              <div className="space-y-2">
                {d.nextTasks.map((t) => (
                  <button key={t.id} type="button" className="card flex w-full items-center gap-3 p-3 text-start"
                    aria-label={`مهمة ${t.title} في المخطط`}
                    onClick={() => nav({ tab: "planner" })}>
                    <span className="text-[var(--accent)]" aria-hidden><Icon name="planner" size={22} /></span>
                    <span className="flex-1">
                      <span className="block font-bold leading-tight">{t.title}</span>
                      {t.subject && <span className="block text-xs text-[var(--dim)]">{t.subject}</span>}
                    </span>
                    <span className="text-sm font-bold text-[var(--dim)]">
                      {new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" }).format(new Date(`${t.date}T00:00:00`))}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          <SectionTitle sub="اختصارات موادك الأساسية">موادك</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {boot.subjects.filter((x) => x.added).slice(0, 7).map((x) => (
              <button key={x.id} type="button" className="chip flex items-center gap-2 px-4 py-2.5 font-black"
                aria-label={`منهج ${x.name}`}
                onClick={() => nav({ tab: "curriculum", subject: x.id === "mathen" ? "math" : x.id === "scienceen" ? "science" : x.id })}>
                <span style={{ color: x.color }} aria-hidden><Icon name={x.icon} size={19} /></span> {x.name}
              </button>
            ))}
          </div>
          {d.recentAttempts.length > 0 && (
            <>
              <SectionTitle>آخر محاولاتك</SectionTitle>
              <div className="space-y-2">
                {d.recentAttempts.map((a) => (
                  <div key={a.id} className="card flex items-center gap-3 p-3">
                    <div className="flex-1">
                      <p className="font-bold leading-tight">{a.title}</p>
                      <p className="text-xs text-[var(--dim)]">{a.subject}</p>
                    </div>
                    <span className={`font-black ${a.scorePct >= 65 ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
                      {arNum(a.scorePct)}٪
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {boot.daily && (
        <>
          <SectionTitle sub={`سؤال حقيقي من النماذج الرسمية — ${boot.daily.subjectName}، النموذج ${arNum(boot.daily.modelIndex + 1)}`}>
            <Icon name="sparkles" size={24} className="text-[var(--accent)]" /> تحدي اليوم
          </SectionTitle>
          <div className="card p-5">
            {boot.daily.done && !dailyResult ? (
              <p className="font-black text-[var(--good)]">
                خلّصت تحدي النهاردة، ارجع بكرة لتحدي جديد، أو حل نموذج كامل دلوقتي.
              </p>
            ) : (
              <>
                <p dir="auto" className="whitespace-pre-wrap font-bold leading-8"><MathText text={boot.daily.text} /></p>
                {hasFigure(boot.daily.subject, boot.daily.modelIndex, boot.daily.num) && (
                  <QuestionFigure subject={boot.daily.subject} model={boot.daily.modelIndex} num={boot.daily.num} />
                )}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {boot.daily.options.map((opt, i) => {
                    let cls = "chip";
                    if (dailyResult && i === dailyResult.correctIndex)
                      cls = "border-2 border-[var(--good)] bg-[var(--surface)]";
                    else if (dailyResult && dailyChoice === i)
                      cls = "border-2 border-[var(--bad)] bg-[var(--surface)]";
                    else if (dailyChoice === i) cls = "btn-grad";
                    return (
                      <button key={i} type="button" disabled={!!dailyResult}
                        aria-pressed={dailyChoice === i}
                        onClick={() => setDailyChoice(i)}
                        className={`${cls} rounded-xl px-4 py-3 text-start font-semibold`}>
                        <span dir="auto"><MathText text={opt} /></span>
                        {dailyResult && i === dailyResult.correctIndex && <Icon name="check" size={17} className="ms-1 text-[var(--good)]" />}
                      </button>
                    );
                  })}
                </div>
                <ErrorNote message={dailyError} />
                {dailyResult ? (
                  <div className="mt-3" role="status">
                    <p className="font-black">
                      {dailyResult.correct
                        ? `صح! كسبت ${arNum(dailyResult.xpEarned)} نقطة XP`
                        : `إجابتك غلط. الإجابة الصحيحة: ${dailyResult.answer}`}
                    </p>
                    {!dailyResult.correct && (
                      <StepExplain auto question={boot.daily.text} correctAnswer={dailyResult.answer}
                        myAnswer={dailyChoice !== null ? boot.daily.options[dailyChoice] : undefined}
                        subject={boot.daily.subjectName} />
                    )}
                  </div>
                ) : (
                  <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black"
                    disabled={answerDaily.isPending}
                    onClick={() => {
                      if (dailyChoice === null) { setDailyError("اختر إجابة الأول."); return; }
                      if (!token) { requireAuth({ tab: "home" }); return; }
                      answerDaily.mutate(dailyChoice);
                    }}>
                    أكّد الإجابة
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
      <SectionTitle sub="كل قسم له تابه الخاص فوق، افتح اللي تحتاجه على طول">
        روح لقسمك
      </SectionTitle>
      <div className="flex flex-wrap gap-2">
        {NAV.filter((n) => n.tab !== "home").map((n) => (
          <button key={n.tab} type="button" className="chip flex items-center gap-2 px-4 py-2.5 font-black"
            aria-label={`فتح قسم ${n.label}`}
            onClick={() => nav({ tab: n.tab } as Route)}>
            <Icon name={n.icon} size={19} className="text-[var(--accent)]" /> {n.label}
          </button>
        ))}
      </div>
    </div>
  );
}


/* تسجيل الدخول بجوجل: زرار جوجل الرسمي بيفتح قائمة اختيار الحساب،
   وبعد الاختيار الاسم والبريد والصورة بيتمّلوا من حساب جوجل تلقائيًا.
   لو صاحب المنصة لسه ما حطش GOOGLE_CLIENT_ID، مفيش زرار وهمي —
   بيظهر تنبيه صريح بكده. */
interface GoogleAccountsId {
  initialize: (opts: {
    client_id: string; callback: (r: { credential?: string }) => void;
    ux_mode?: string; auto_select?: boolean;
  }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

function GoogleSignIn({ onDone, onError }: {
  onDone: (notice: string) => void; onError: (msg: string) => void;
}) {
  const { setToken } = useApp();
  const buttonRef = useRef<HTMLDivElement>(null);
  const config = useQuery({
    queryKey: ["google-config"],
    queryFn: () => api.getGoogleConfig({}),
    staleTime: 5 * 60_000,
  });
  const clientId = config.data?.clientId ?? "";
  const [busy, setBusy] = useState(false);
  const callbackRef = useRef<(credential: string) => void>(() => undefined);
  callbackRef.current = (credential: string) => {
    setBusy(true);
    api.googleLogin({ credential })
      .then((r) => {
        setToken(r.token);
        onDone(
          `أهلًا يا ${r.student.displayName} — دخلت بحساب جوجل (${r.student.email}) ` +
          `واتملت بياناتك تلقائيًا: الاسم والبريد والصورة من حساب جوجل. ` +
          (r.isNew ? "اتعملك حساب جديد في مَعْرِفَة | MA3REFA." : "رجعت لحسابك وتقدمك زي ما هو."));
      })
      .catch((e) => onError(errMsg(e)))
      .finally(() => setBusy(false));
  };

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;
    let cancelled = false;
    const render = () => {
      if (cancelled || !buttonRef.current) return;
      const google = (window as unknown as {
        google?: { accounts: { id: GoogleAccountsId } };
      }).google;
      if (!google) { onError("ما قدرناش نحمّل تسجيل جوجل، جرّب تاني."); return; }
      google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        auto_select: false,
        callback: (r) => {
          if (r.credential) callbackRef.current(r.credential);
          else onError("ما اخترتش حساب جوجل، جرّب تاني.");
        },
      });
      buttonRef.current.innerHTML = "";
      google.accounts.id.renderButton(buttonRef.current, {
        type: "standard", theme: "outline", size: "large",
        text: "continue_with", shape: "pill", logo_alignment: "center",
        locale: "ar", width: 320,
      });
    };
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      if ((window as unknown as { google?: unknown }).google) render();
      else existing.addEventListener("load", render, { once: true });
    } else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = render;
      script.onerror = () => { if (!cancelled) onError("ما قدرناش نحمّل تسجيل جوجل، جرّب تاني."); };
      document.head.appendChild(script);
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  if (config.isPending) return null;
  if (!clientId) {
    return (
      <p className="mt-4 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-center text-sm font-bold leading-7" role="note">
        تسجيل الدخول بجوجل محتاج Google Client ID من صاحب المنصة عشان يشتغل،
        ولسه ما اتظبطش — سجّل باسم المستخدم وكلمة السر تحت دلوقتي.
      </p>
    );
  }
  return (
    <div className="mt-4">
      <div ref={buttonRef} className="flex min-h-11 justify-center" aria-label="تسجيل الدخول بجوجل" />
      {busy && <p className="mt-2 text-center text-sm font-bold text-[var(--dim)]" role="status">بنأكد حساب جوجل…</p>}
      <div className="my-4 flex items-center gap-3 text-xs font-black text-[var(--dim)]" aria-hidden>
        <span className="h-px flex-1 bg-[var(--border)]" /> أو باسم المستخدم <span className="h-px flex-1 bg-[var(--border)]" />
      </div>
    </div>
  );
}

function AuthModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { setToken } = useApp();
  const [mode, setMode] = useState<"login" | "register" | "reset">("register");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [avatar, setAvatar] = useState<string>("bird");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const register = useMutation({
    mutationFn: () => api.register({ displayName: displayName.trim(), username: username.trim(), password, avatar }),
    onSuccess: (r) => {
      setToken(r.token);
      setNotice(`أهلًا بيك في مَعْرِفَة | MA3REFA. رمز استرداد حسابك: ${r.recoveryCode} — اكتبه في مكان آمن، هو طريقتك الوحيدة لاسترجاع كلمة السر.`);
    },
    onError: (e) => setError(errMsg(e)),
  });
  const login = useMutation({
    mutationFn: () => api.login({ username: username.trim(), password }),
    onSuccess: (r) => { setToken(r.token); onDone(); },
    onError: (e) => setError(errMsg(e)),
  });
  const reset = useMutation({
    mutationFn: () => api.resetPassword({ username: username.trim(), recoveryCode, newPassword }),
    onSuccess: () => { setNotice("اتغيرت كلمة السر، سجّل دخولك بيها دلوقتي."); setMode("login"); },
    onError: (e) => setError(errMsg(e)),
  });

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label="تسجيل الدخول أو إنشاء حساب">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-6 pb-safe sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">
            {mode === "register" ? "اعمل حسابك المجاني" : mode === "login" ? "تسجيل الدخول" : "استرداد كلمة السر"}
          </h2>
          <button type="button" className="chip flex h-9 w-9 items-center justify-center rounded-full font-black"
            aria-label="إغلاق" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          الحساب بيحفظ تقدمك ونقاطك ودفتر أخطائك وخطتك. سجّل مرة واحدة وهتفضل مسجل على الجهاز ده على طول لحد ما تعمل تسجيل خروج بنفسك.
        </p>

        {!notice && (
          <GoogleSignIn
            onDone={(msg) => { setError(""); setNotice(msg); }}
            onError={(msg) => setError(msg)}
          />
        )}
        {notice ? (
          <div className="mt-4">
            <p className="rounded-2xl bg-[var(--surface2)] px-4 py-4 font-bold leading-8" role="status">{notice}</p>
            <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black" onClick={onDone}>
              يلا نبدأ
            </button>
          </div>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={(e) => {
            e.preventDefault(); setError("");
            if (mode === "register") register.mutate();
            else if (mode === "login") login.mutate();
            else reset.mutate();
          }}>
            {mode === "register" && (
              <>
                <div>
                  <label className="text-sm font-bold" htmlFor="auth-name">اسمك</label>
                  <input {...FIELDS.register.displayName} id="auth-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="مثال: أحمد محمد" autoComplete="name" />
                </div>
                <div>
                  <p className="text-sm font-bold" id="auth-avatar-label">اختر أفاتارك</p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="auth-avatar-label">
                    {AVATARS.map((a) => (
                      <button key={a} type="button" aria-pressed={avatar === a} aria-label="اختيار أفاتار"
                        onClick={() => setAvatar(a)}
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${avatar === a ? "btn-grad" : "chip"}`}>
                        <Icon name={a} size={22} />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="text-sm font-bold" htmlFor="auth-username">اسم المستخدم (بالإنجليزي)</label>
              <input {...FIELDS.register.username} id="auth-username" value={username} onChange={(e) => setUsername(e.target.value)}
                placeholder="ahmed2027" autoComplete="username" dir="ltr" className="text-left" />
            </div>
            {mode !== "reset" && (
              <div>
                <label className="text-sm font-bold" htmlFor="auth-password">كلمة السر</label>
                <input {...FIELDS.register.password} id="auth-password" type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="٦ حروف أو أرقام على الأقل"
                  autoComplete={mode === "register" ? "new-password" : "current-password"} />
              </div>
            )}
            {mode === "reset" && (
              <>
                <div>
                  <label className="text-sm font-bold" htmlFor="auth-recovery">رمز الاسترداد</label>
                  <input {...FIELDS.resetPassword.recoveryCode} id="auth-recovery" value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)} dir="ltr" className="text-left" />
                </div>
                <div>
                  <label className="text-sm font-bold" htmlFor="auth-new-password">كلمة السر الجديدة</label>
                  <input {...FIELDS.resetPassword.newPassword} id="auth-new-password" type="password" value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                </div>
              </>
            )}
            <ErrorNote message={error} />
            <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3.5 text-lg font-black"
              disabled={register.isPending || login.isPending || reset.isPending}>
              {mode === "register" ? "اعمل الحساب" : mode === "login" ? "دخول" : "غيّر كلمة السر"}
            </button>
          </form>
        )}

        {!notice && (
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm font-bold">
            {mode !== "login" && (
              <button type="button" className="text-[var(--accent)]" onClick={() => { setMode("login"); setError(""); }}>
                عندي حساب، دخول
              </button>
            )}
            {mode !== "register" && (
              <button type="button" className="text-[var(--accent)]" onClick={() => { setMode("register"); setError(""); }}>
                حساب جديد
              </button>
            )}
            {mode !== "reset" && (
              <button type="button" className="text-[var(--dim)]" onClick={() => { setMode("reset"); setError(""); }}>
                نسيت كلمة السر
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MessagesButton() {
  const { token, nav, requireAuth } = useApp();
  const inbox = useQuery({
    queryKey: ["inbox", token],
    queryFn: () => api.listInbox({ token: token ?? undefined }),
    enabled: !!token, refetchInterval: 15000,
  });
  const pending = inbox.data?.pendingCount ?? 0;
  return (
    <button type="button"
      className="chip relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg sm:h-10 sm:w-10"
      aria-label={pending > 0 ? `الرسائل — ${pending} طلب مستني ردك` : "الرسائل"}
      onClick={() => {
        if (!token) { requireAuth({ tab: "ecosystem", section: "messages" }); return; }
        nav({ tab: "ecosystem", section: "messages" });
      }}>
      <Icon name="mail" size={20} />
      {pending > 0 && (
        <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--bad)] px-1 text-[11px] font-black text-white" aria-hidden>
          {arNum(pending)}
        </span>
      )}
    </button>
  );
}

/* ترتيب الطلبة في أول شاشة: مرتب بالنقاط، وترتيب الطالب نفسه ونقاطه باينين */
function HomeLeaderboard({ boot }: { boot: Boot }) {
  const { token, nav, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const board = useQuery({
    queryKey: ["leaderboard", token],
    queryFn: () => api.getLeaderboard({ token: token ?? undefined }),
  });
  const optIn = useMutation({
    mutationFn: () => api.updateProfile({
      token: token ?? undefined,
      displayName: boot.student?.displayName ?? "",
      avatar: boot.student?.avatar ?? "bird",
      academicYear: boot.student?.academicYear ?? "2026/2027",
      leaderboardOptIn: true,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const rows = (board.data?.rows ?? []).slice(0, 10);
  const medal = (rank: number) =>
    rank === 1 ? "text-[#d4a017]" : rank === 2 ? "text-[#8a94a6]" : rank === 3 ? "text-[#b87333]" : "text-[var(--dim)]";
  return (
    <section aria-label="ترتيب الطلبة">
      <SectionTitle sub="مرتب بالنقاط XP — كل ما تحل وتتعلم أكتر، ترتيبك يعلى">ترتيب الطلبة</SectionTitle>
      {boot.student && board.data && (
        <div className="hero-grad mb-3 flex flex-wrap items-center gap-3 rounded-3xl px-5 py-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/18" aria-hidden>
            <Icon name="trophy" size={26} />
          </span>
          <span className="flex-1">
            <span className="block text-lg font-black">
              ترتيبك: {board.data.myRank > 0 ? arNum(board.data.myRank) : "—"}
              {board.data.totalStudents > 0 && ` من ${arNum(board.data.totalStudents)} طالب`}
            </span>
            <span className="block text-sm font-bold opacity-90">
              نقاطك: {arNum(board.data.myXp)} XP — مستوى {arNum(boot.student.level)}
            </span>
          </span>
          {!board.data.optedIn && (
            <button type="button" className="rounded-2xl bg-white px-4 py-2.5 font-black text-[#0b2a63]"
              disabled={optIn.isPending} onClick={() => { setError(""); optIn.mutate(); }}>
              اظهر اسمي في الترتيب
            </button>
          )}
        </div>
      )}
      <ErrorNote message={error} />
      {board.isPending ? <Spinner label="بنجهّز ترتيب الطلبة…" />
        : rows.length === 0 ? (
          <Empty icon="trophy" title="لسه ما فيش طلبة ظاهرين في الترتيب"
            hint={boot.student
              ? "دوس «اظهر اسمي في الترتيب» وكن أول اسم، وكل نقطة هتكسبها هتعلّي ترتيبك."
              : "اعمل حساب مجاني وابدأ اجمع نقاط، واسمك هيظهر هنا بترتيبك."}
            action={!boot.student ? (
              <button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
                onClick={() => requireAuth({ tab: "home" })}>اعمل حساب وابدأ</button>
            ) : undefined} />
        ) : (
          <ol className="card divide-y divide-[var(--border)] overflow-hidden">
            {rows.map((r) => (
              <li key={r.rank}
                className={`flex items-center gap-3 px-4 py-3 ${r.isMe ? "bg-[var(--surface2)]" : ""}`}
                aria-label={`الترتيب ${r.rank}: ${r.displayName} — ${r.xp} نقطة${r.isMe ? " (ده انت)" : ""}`}>
                <span className={`flex w-9 shrink-0 items-center justify-center gap-0.5 text-lg font-black ${medal(r.rank)}`}>
                  {r.rank <= 3 ? <Icon name="trophy" size={20} /> : null}{arNum(r.rank)}
                </span>
                <span className="text-[var(--accent)]" aria-hidden><Icon name={r.avatar} size={26} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-black">{r.displayName}{r.isMe ? " (انت)" : ""}</span>
                  <span className="block text-xs font-bold text-[var(--dim)]">مستوى {arNum(r.level)}</span>
                </span>
                <span className="flex items-center gap-1 font-black text-[var(--accent)]">
                  <Icon name="star" size={18} /> {arNum(r.xp)} XP
                </span>
              </li>
            ))}
          </ol>
        )}
      <button type="button" className="mt-2 flex items-center gap-1 text-sm font-black text-[var(--accent)]"
        onClick={() => nav({ tab: "more", section: "achievements" })}>
        شوف الترتيب الكامل وإنجازاتك <Icon name="forward" size={16} />
      </button>
    </section>
  );
}
