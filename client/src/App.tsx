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
import scienceLab from "./assets/science-lab.webp";
import arabicCalligraphy from "./assets/arabic-calligraphy.webp";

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
/* التنقّل السفلي على شكل التصميم ٢٩: الرئيسية (كبسولة خضراء عند النشاط)،
   المسارات، زر كتاب خردلي مرتفع في النص (الأكاديمية)، المفضلة، حسابي.
   النماذج وMa3refa AI وتحدي صديق والمجتمع وكل الأقسام موجودة في
   الرئيسية والهيدر وصفحة المزيد زي ما هي. */
const MOBILE_NAV: { route: Route; label: string; en: string; icon: string; center?: boolean }[] = [
  { route: { tab: "home" }, label: "الرئيسية", en: "Home", icon: "home" },
  { route: { tab: "curriculum" }, label: "المسارات", en: "Paths", icon: "layers" },
  { route: { tab: "academy" }, label: "الأكاديمية", en: "Academy", icon: "curriculum", center: true },
  { route: { tab: "more", section: "bookmarks" }, label: "المفضلة", en: "Favorites", icon: "heart" },
  { route: { tab: "more" }, label: "حسابي", en: "Account", icon: "user" },
];
const DESKTOP_NAV = NAV.filter((n) =>
  ["home", "models", "curriculum", "ai", "exams", "academy", "code", "challenge", "ecosystem", "more"].includes(n.tab));

export function App() {
  const [token, setTokenState] = useState<string | null>(() => readStoredToken());
  const [route, setRoute] = useState<Route>({ tab: "home" });
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<Route | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("edrakx-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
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
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#052e2b" : "#fdf6ea");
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
    <Ctx.Provider value={{ theme, setTheme, token, setToken, nav, route, requireAuth }}>
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <header className="app-bar sticky top-0 z-20 pt-safe shadow-[0_10px_30px_-18px_var(--glow-navy)]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1.5 px-2 py-2.5 sm:gap-2 sm:px-3">
            <button type="button" className="flex shrink-0 items-center gap-2 text-start"
              aria-label="مَعْرِفَة | MA3REFA — الرئيسية" onClick={() => nav({ tab: "home" })}>
              <span className="btn-grad relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-lg font-black sm:h-10 sm:w-10 sm:text-xl" aria-hidden>م<span className="absolute -top-1 start-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[var(--amber)] ring-2 ring-[var(--header-bg)]" /></span>
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-sm font-black sm:text-base">مَعْرِفَة <span className="text-[var(--accent-strong)]" dir="ltr">| MA3REFA</span></span>
                <span className="hidden text-[10px] font-bold tracking-wide text-[var(--dim)] min-[420px]:block" dir="ltr">LEARN SMARTER. ACHIEVE MORE.</span>
              </span>
            </button>
            <nav className="ms-auto hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex" aria-label="التنقل الرئيسي">
              {DESKTOP_NAV.map((n) => (
                <button key={n.tab} type="button" aria-current={route.tab === n.tab ? "page" : undefined}
                  onClick={() => nav({ tab: n.tab } as Route)}
                  className="nav-link flex shrink-0 items-center gap-1 rounded-full px-2.5 py-2 text-[13px] font-bold">
                  <Icon name={n.icon} size={17} /> {lang === "en" ? n.en : n.label}
                </button>
              ))}
            </nav>
            <div className="ms-auto flex items-center gap-1.5 sm:gap-2 lg:ms-0">
              <MessagesButton />
              <button type="button" className="bar-chip hidden h-9 w-9 shrink-0 items-center justify-center text-lg min-[480px]:flex sm:h-10 sm:w-10"
                aria-label="إشعاراتي"
                onClick={() => nav({ tab: "more", section: "notifications" })}>
                <Icon name="bell" size={20} />
              </button>
              <button type="button" className="bar-chip flex h-9 shrink-0 items-center justify-center gap-1.5 px-2.5 text-xs font-black sm:h-10 sm:px-3"
                aria-label={theme === "dark" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
                aria-pressed={theme === "dark"}
                title={theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <span className="text-[var(--accent-strong)]" aria-hidden>
                  <Icon name={theme === "dark" ? "sun" : "moon"} size={19} />
                </span>
                <span className="hidden min-[560px]:inline">{theme === "dark" ? "فاتح" : "داكن"}</span>
              </button>
              {boot.data?.student ? (
                <button type="button" className="bar-chip flex items-center gap-2 px-3 py-2 text-sm font-black"
                  aria-label="ملفي الشخصي"
                  onClick={() => nav({ tab: "more", section: "profile" })}>
                  {boot.data.student.picture ? (
                    <img src={boot.data.student.picture} alt="" className="avatar-ring h-6 w-6 rounded-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-[var(--accent-strong)]" aria-hidden><Icon name={boot.data.student.avatar} size={20} /></span>
                  )}
                  <span className="hidden sm:inline">{boot.data.student.displayName}</span>
                  <span className="flex items-center gap-1 text-[var(--orange-800)]"><Icon name="star" size={16} /> {arNum(boot.data.student.xp)}</span>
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

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-4 lg:pb-12">
          {boot.isPending ? <Spinner label="بنجهّز منصتك…" />
            : boot.error || !boot.data ? (
              <Empty icon="alert" title="المنصة مش متاحة دلوقتي" hint={errMsg(boot.error)}
                action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
                  onClick={() => boot.refetch()}>جرّب تاني</button>} />
            ) : (
              <Page boot={boot.data} route={route} onSettings={(v) => { setFontScale(v.fontScale); setLang(v.lang); }} />
            )}
        </main>

        <nav className="bottom-bar fixed inset-x-3 bottom-safe-offset-3 z-20 lg:hidden"
          aria-label="التنقل السفلي">
          <div className="grid grid-cols-5 items-end px-2 pb-2 pt-1.5">
            {MOBILE_NAV.map((n) => {
              const active = route.tab === n.route.tab &&
                (n.route.tab !== "more" || route.tab !== "more" ||
                  (route.section ?? "") === (n.route.section ?? ""));
              return n.center ? (
                <button key={n.label} type="button" aria-current={active ? "page" : undefined}
                  aria-label="الأكاديمية"
                  onClick={() => nav(n.route)}
                  className="flex flex-col items-center gap-0.5 text-[10px] font-black leading-tight text-[var(--accent-strong)]">
                  <span className={`-mt-9 flex h-16 w-16 items-center justify-center rounded-full border-4 border-[var(--surface)] text-white shadow-[0_14px_26px_-10px_rgba(242,168,29,0.85)] ${active ? "ring-[3px] ring-[var(--accent)]" : ""}`}
                    style={{ background: "linear-gradient(135deg,#f7b733,#f08c00)" }} aria-hidden>
                    <Icon name="curriculum" size={32} />
                  </span>
                  {lang === "en" ? n.en : n.label}
                </button>
              ) : (
                <button key={n.label} type="button" aria-current={active ? "page" : undefined}
                  aria-label={lang === "en" ? n.en : n.label}
                  onClick={() => nav(n.route)}
                  className="nav-item flex flex-col items-center gap-0.5 rounded-full px-1 py-2 text-[11px] font-black leading-tight">
                  <span aria-hidden><Icon name={n.icon} size={23} /></span>
                  {lang === "en" ? n.en : n.label}
                </button>
              );
            })}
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
  if (section === "admin" && boot.isOwner) return <Admin />;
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
  if (boot.isOwner) items.push(["admin", "admin", "لوحة تحكم الإدارة", "إعلانات ودروس وإحصاءات المنصة"]);
  return (
    <div>
      <h1 className="text-2xl font-black">المزيد</h1>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(([id, icon, title, hint]) => (
          <button key={id} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={title}
            onClick={() => nav({ tab: "more", section: id })}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden><Icon name={icon} size={26} /></span>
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

/* كتاب مَعْرِفَة ثلاثي الأبعاد بيلف ٣٦٠° لوحده مكان صورة الهيرو،
   واسحبه يمين وشمال تلفّه بإيدك — وبيكمّل لف لوحده بعد ما تسيبه. */
function RotatingBook() {
  const bookRef = useRef<HTMLDivElement>(null);
  const spin = useRef({ angle: -24, dragging: false, lastX: 0 });

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (!spin.current.dragging && !reduced) spin.current.angle += dt * 0.036;
      if (bookRef.current) {
        bookRef.current.style.transform =
          `rotateX(-8deg) rotateY(${spin.current.angle}deg)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      role="img"
      tabIndex={0}
      aria-label="كتاب مَعْرِفَة بيلف ٣٦٠ درجة — اسحبه يمين وشمال عشان تلفّه بنفسك"
      className="book-scene absolute inset-y-0 left-0 flex w-[44%] cursor-grab items-center justify-center outline-none active:cursor-grabbing sm:w-[42%]"
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => {
        spin.current.dragging = true;
        spin.current.lastX = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!spin.current.dragging) return;
        spin.current.angle += (e.clientX - spin.current.lastX) * 0.55;
        spin.current.lastX = e.clientX;
      }}
      onPointerUp={() => { spin.current.dragging = false; }}
      onPointerCancel={() => { spin.current.dragging = false; }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") spin.current.angle -= 30;
        if (e.key === "ArrowRight") spin.current.angle += 30;
      }}
    >
      <span aria-hidden className="book-sparkle" style={{ top: "14%", insetInlineStart: "12%" }}>
        <Icon name="star" size={16} />
      </span>
      <span aria-hidden className="book-sparkle" style={{ top: "24%", insetInlineEnd: "8%", animationDelay: "0.7s" }}>
        <Icon name="star" size={12} />
      </span>
      <span aria-hidden className="book-sparkle" style={{ bottom: "20%", insetInlineStart: "6%", animationDelay: "1.3s" }}>
        <Icon name="star" size={13} />
      </span>
      <span aria-hidden className="book-shadow" />
      <div className="book-float" aria-hidden>
        <div ref={bookRef} className="book3d">
          {/* الغلاف الأمامي */}
          <div className="book-face book-front">
            <span className="book-cover-circle" />
            <span className="book-cover-frame">
              <span className="book-cover-badge">ثالثة إعدادي</span>
              <span className="book-cover-icon"><Icon name="curriculum" size={30} /></span>
              <span className="book-cover-title">مَعْرِفَة</span>
              <span className="book-cover-rule" />
              <span className="book-cover-sub">النماذج الرسمية</span>
              <span className="book-cover-count">١٤٥ نموذجًا • ٣٠٠٠ سؤال</span>
            </span>
          </div>
          {/* الغلاف الخلفي */}
          <div className="book-face book-back">
            <span className="book-cover-circle" />
            <span className="book-cover-frame">
              <span className="book-cover-icon"><Icon name="star" size={26} /></span>
              <span className="book-back-line">افهم</span>
              <span className="book-back-line">اتدرّب</span>
              <span className="book-back-line">اختبر</span>
              <span className="book-back-line">اتفوّق</span>
              <span className="book-cover-count">MA3REFA</span>
            </span>
          </div>
          {/* الكعب والصفحات والأطراف */}
          <div className="book-face book-spine"><span>مَعْرِفَة</span></div>
          <div className="book-face book-pages" />
          <div className="book-face book-top" />
          <div className="book-face book-bottom" />
        </div>
      </div>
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
      {/* ── التصميم ٢٩: تحية + بحث + هيرو تحدي + فئات دائرية + أكمل التعلم
          + دورات مميزة + هدفك اليومي ── */}
      <section aria-label="تحية" className="flex items-center gap-3 px-1 pt-1">
        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--amber-soft)] text-[var(--accent-strong)] ring-[3px] ring-[var(--amber)]" aria-hidden>
          {student?.picture
            ? <img src={student.picture} alt="" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" />
            : <Icon name={student?.avatar ?? "gradcap"} size={30} />}
          <span className="absolute -end-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg)] bg-[var(--amber)]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[var(--dim)]">
            {new Date().getHours() < 12 ? "صباح الخير،" : "مساء الخير،"}
          </p>
          <h1 className="flex items-center gap-1.5 text-xl font-black leading-snug text-[var(--accent-strong)] sm:text-2xl">
            {student ? student.displayName : "أهلًا بيك في مَعْرِفَة"}
            <Icon name="hand" size={20} className="shrink-0 text-[var(--amber)]" />
          </h1>
          <p className="text-sm font-semibold text-[var(--dim)]">
            {student ? "جاهز لمواصلة تعلّمك اليوم؟" : "جاهز نبدأ رحلة التعلم؟"}
          </p>
        </div>
        <button type="button" aria-label="إشعاراتي"
          onClick={() => nav({ tab: "more", section: "notifications" })}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-strong)] shadow-[var(--shadow-card)]">
          <Icon name="bell" size={22} />
          <span className="absolute end-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-[var(--pink)]" aria-hidden />
        </button>
      </section>

      {/* كارتا سلسلة المذاكرة وشهادة الإتمام */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button"
          aria-label={student ? `سلسلة مذاكرة ${student.streak} يوم متتالي — شوف إنجازاتك` : "المنصة مجانية بالكامل — اعمل حساب"}
          onClick={() => student ? nav({ tab: "more", section: "achievements" }) : requireAuth({ tab: "home" })}
          className="card flex items-center gap-2.5 !rounded-[1.4rem] p-3 text-start transition hover:-translate-y-0.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: "var(--flame-grad)" }} aria-hidden>
            <Icon name={student ? "flame" : "star"} size={22} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-black text-[var(--accent-strong)]">
              {student ? "سلسلة المذاكرة" : "مجاني بالكامل"}
            </span>
            <span className="block truncate text-xs font-bold text-[var(--dim)]">
              {student ? `${arNum(student.streak)} يوم متتالي` : "من غير أي اشتراك"}
            </span>
          </span>
        </button>
        <button type="button" aria-label="شهادة إتمام في نهاية كل مسار — افتح الأكاديمية"
          onClick={() => nav({ tab: "academy" })}
          className="card flex items-center gap-2.5 !rounded-[1.4rem] p-3 text-start transition hover:-translate-y-0.5">
          <span className="btn-grad flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-hidden>
            <Icon name="trophy" size={22} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-black text-[var(--accent-strong)]">شهادة إتمام</span>
            <span className="block truncate text-xs font-bold text-[var(--dim)]">في نهاية كل مسار</span>
          </span>
        </button>
      </div>

      {/* شريط البحث بزر فلاتر خردلي */}
      <button type="button" aria-label="ابحث عن درس أو نموذج أو مهارة"
        onClick={() => nav({ tab: "more", section: "search" })}
        className="card mt-4 flex w-full items-center gap-2 !rounded-[1.4rem] p-1.5 text-start">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--accent-strong)]" aria-hidden>
          <Icon name="search" size={21} />
        </span>
        <span className="flex-1 truncate px-1 text-sm font-semibold text-[var(--dim)]">
          ابحث عن درس أو نموذج أو مهارة…
        </span>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#5c3a00] shadow-[0_10px_20px_-10px_rgba(242,168,29,0.9)]"
          style={{ background: "linear-gradient(135deg,#f7b733,#f2a81d)" }} aria-hidden>
          <Icon name="filter" size={21} />
        </span>
      </button>

      {/* هيرو التحدي الأخضر */}
      <section aria-label="تحدّي النماذج الرسمية"
        className="hero-grad relative mt-4 overflow-hidden !rounded-[1.75rem]">
        <span aria-hidden className="absolute inset-0"
          style={{ background: "radial-gradient(300px 220px at 20% 50%, rgba(255,210,31,0.22), transparent 70%)" }} />
        <RotatingBook />
        <span aria-hidden className="absolute start-[38%] top-4 text-[var(--amber)] opacity-90">
          <Icon name="star" size={26} />
        </span>
        <div className="pointer-events-none relative flex min-h-[220px] flex-col justify-center px-5 py-6 sm:min-h-[270px] sm:px-8">
          <div className="max-w-[68%] sm:max-w-[58%]">
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black text-[#5c3a00]"
              style={{ background: "linear-gradient(135deg,#f7b733,#f2a81d)" }}>
              تحدي جديد
            </span>
            <h2 className="mt-2.5 text-[1.7rem] font-black leading-[1.25] sm:text-4xl">
              تحدّي <span className="text-[var(--amber)]">النماذج</span>
            </h2>
            <p className="mt-2 text-sm font-semibold leading-7 opacity-95">
              حل نموذجًا رسميًا كل يوم
              <span className="block">واجمع النقاط لتربح شارة البطل</span>
            </p>
            <button type="button" aria-label="ابدأ التحدي — تحدي صديق على النماذج الرسمية"
              onClick={() => nav({ tab: "challenge" })}
              className="pointer-events-auto mt-4 flex items-center gap-1 rounded-full bg-white px-5 py-2.5 font-black text-[var(--accent-strong)] shadow-lg transition hover:-translate-y-0.5">
              ابدأ التحدي <Icon name="chevron" size={18} />
            </button>
          </div>
          <span className="mt-5 flex items-center justify-center gap-1.5" aria-hidden>
            <span className="h-1.5 w-6 rounded-full bg-[var(--amber)]" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
          </span>
        </div>
      </section>

      {/* تصفّح حسب الفئة: دوائر باستيل */}
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <h2 className="text-xl font-black">تصفّح حسب الفئة</h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--accent-strong)]"
          onClick={() => nav({ tab: "curriculum" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-3">
        {([
          { label: "الكل", bg: "#07705f", fg: "#ffffff", icon: "layers", route: { tab: "curriculum" } as Route },
          { label: "اللغة العربية", bg: "#fde8d7", fg: "#d95f43", glyph: "أ", route: { tab: "curriculum", subject: "arabic" } as Route },
          { label: "الرياضيات", bg: "#dff2e9", fg: "#07705f", glyph: "√x", route: { tab: "curriculum", subject: "math" } as Route },
          { label: "العلوم", bg: "#e7e2f5", fg: "#6d5ba8", icon: "atom", route: { tab: "curriculum", subject: "science" } as Route },
          { label: "الإنجليزية", bg: "#dcedf7", fg: "#2f6f9f", glyph: "Aa", route: { tab: "curriculum", subject: "english" } as Route },
          { label: "الفنون", bg: "#fde3ea", fg: "#c94f78", icon: "palette", route: { tab: "curriculum", subject: "art" } as Route },
          { label: "البرمجة", bg: "#fdf0cd", fg: "#9a6a06", glyph: "</>", route: { tab: "code" } as Route },
        ]).map((c) => (
          <button key={c.label} type="button" aria-label={`فتح ${c.label}`}
            onClick={() => nav(c.route)}
            className="flex flex-col items-center gap-1.5 rounded-3xl px-0.5 py-1.5 transition hover:-translate-y-0.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-black shadow-[0_10px_20px_-12px_rgba(6,95,82,0.55)] sm:h-16 sm:w-16 sm:text-2xl"
              style={{ background: c.bg, color: c.fg }} aria-hidden>
              {c.glyph ? <span dir="ltr">{c.glyph}</span> : <Icon name={c.icon ?? "layers"} size={28} />}
            </span>
            <span className="w-full text-center text-[10px] font-black leading-tight sm:text-sm">{c.label}</span>
          </button>
        ))}
      </div>

      {/* أكمل التعلّم */}
      <section aria-label="أكمل التعلّم" className="card mt-7 !rounded-[1.75rem] p-4 sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-xl font-black">أكمل التعلّم</h2>
          {student && d ? (
            <span className="flex shrink-0 items-center gap-0.5 text-sm font-bold text-[var(--dim)]">
              <Icon name="chevron" size={16} />
              {arNum(Math.max(0, d.lessonsTotal - d.lessonsDone))} درس متبقي
            </span>
          ) : (
            <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--accent-strong)]"
              onClick={() => nav({ tab: "curriculum" })}>عرض الكل <Icon name="chevron" size={16} /></button>
          )}
        </div>
        <button type="button"
          aria-label={d?.continueLesson ? `استكمال درس ${d.continueLesson.lessonTitle}` : "ابدأ منهج الترم الأول"}
          onClick={() => d?.continueLesson
            ? nav({
                tab: "curriculum", subject: d.continueLesson.subjectId,
                lessonKey: d.continueLesson.lessonKey,
                lessonTitle: d.continueLesson.lessonTitle,
                subjectName: d.continueLesson.subjectName,
              })
            : nav({ tab: "curriculum" })}
          className="mt-3 flex w-full items-center gap-3 text-start sm:gap-4">
          <span className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl sm:w-36"
            style={{ background: "linear-gradient(160deg,#bfe6d8 0%,#7fc9a8 55%,#3d9a72 100%)" }} aria-hidden>
            <span className="absolute start-3 top-2.5 h-6 w-6 rounded-full bg-[#ffd21f]" />
            <span className="absolute -bottom-5 start-0 h-14 w-20 rounded-full bg-[#2f7d5c] opacity-70" />
            <span className="absolute -bottom-7 end-0 h-16 w-24 rounded-full bg-[#256b4e] opacity-80" />
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[var(--accent-strong)] shadow-lg">
              <Icon name="play" size={22} />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-[var(--pink-soft)] px-2.5 py-0.5 text-[11px] font-black text-[#c94f78]">
              {d?.continueLesson ? d.continueLesson.subjectName : "منهج الترم الأول"}
            </span>
            <span className="mt-1.5 block truncate font-black sm:text-lg">
              {d?.continueLesson ? d.continueLesson.lessonTitle : "ابدأ منهج الترم الأول"}
            </span>
            <span className="mt-2.5 flex items-center gap-2">
              <span className="flex-1">
                <ProgressBar pct={d?.lessonsTotal ? (d.lessonsDone / d.lessonsTotal) * 100 : 0} />
              </span>
              <span className="text-sm font-black text-[var(--accent-strong)]" dir="ltr">
                {d?.lessonsTotal ? Math.round((d.lessonsDone / d.lessonsTotal) * 100) : 0}%
              </span>
            </span>
            <span className="mt-1 block text-xs font-bold text-[var(--dim)]">
              {d ? `الدرس ${arNum(d.lessonsDone)} من ${arNum(d.lessonsTotal)}` : "سجّل حسابك عشان تقدمك يتحفظ"}
            </span>
          </span>
          <span className="btn-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-full sm:h-14 sm:w-14" aria-hidden>
            <Icon name="play" size={24} />
          </span>
        </button>
      </section>

      {/* دورات مميزة */}
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <h2 className="text-xl font-black">دورات مميزة</h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--accent-strong)]"
          onClick={() => nav({ tab: "models" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {([
          {
            subject: "science", img: scienceLab, category: "العلوم والتجارب",
            title: "العلوم الممتعة — تجارب", alt: "أدوات معمل علوم ونبتة في دورق",
          },
          {
            subject: "arabic", img: arabicCalligraphy, category: "اللغة العربية",
            title: "النحو من الأساسيات", alt: "خط عربي بكلمة لغتي على خلفية خضراء مزرقّة",
          },
        ]).map((c) => {
          const meta = boot.subjects.find((x) => x.id === c.subject);
          return (
            <div key={c.subject} className="card relative overflow-hidden !rounded-[1.75rem] p-0">
              <button type="button" aria-label="المفضلة — محفوظاتك"
                onClick={() => nav({ tab: "more", section: "bookmarks" })}
                className="absolute start-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#c94f78] shadow">
                <Icon name="heart" size={18} />
              </button>
              <button type="button"
                aria-label={`${c.title} — نماذج ${meta?.name ?? ""} الرسمية`}
                onClick={() => nav({ tab: "models", subject: c.subject })}
                className="block w-full text-start transition hover:-translate-y-0.5">
                <span className="relative block">
                  <img src={c.img} alt={c.alt} className="h-28 w-full object-cover sm:h-40" loading="lazy" />
                  <span className="absolute bottom-3 end-3 rounded-full px-2.5 py-1 text-[11px] font-black text-[#5c3a00] shadow"
                    style={{ background: "linear-gradient(135deg,#f7b733,#f2a81d)" }}>
                    نماذج رسمية
                  </span>
                </span>
                <span className="block px-4 pt-3 text-xs font-black text-[var(--accent-strong)]">{c.category}</span>
                <span className="block px-4 pt-0.5 font-black leading-snug">{c.title}</span>
                <span className="flex items-center gap-1 px-4 pt-1.5 text-xs font-bold text-[var(--dim)]">
                  <Icon name="star" size={14} className="text-[var(--amber)]" />
                  {meta ? `${arNum(meta.models)} نموذجًا رسميًا • ${arNum(meta.questions)} سؤالًا بالحلول` : ""}
                </span>
                <span className="flex items-center justify-between px-4 pb-4 pt-2">
                  <span className="font-black text-[var(--accent-strong)]">مجانًا</span>
                  <span className="flex -space-x-1.5" aria-hidden>
                    <span className="h-5 w-5 rounded-full bg-[#fde8d7] ring-2 ring-[var(--surface)]" />
                    <span className="h-5 w-5 rounded-full bg-[#dff2e9] ring-2 ring-[var(--surface)]" />
                    <span className="h-5 w-5 rounded-full bg-[#fdf0cd] ring-2 ring-[var(--surface)]" />
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* هدفك اليومي */}
      <section aria-label="هدفك اليومي"
        className="mt-5 flex items-center gap-3 overflow-hidden rounded-[1.75rem] p-4 shadow-[var(--shadow-card)] sm:gap-4 sm:p-5"
        style={{ background: "var(--yellow-banner)" }}>
        <span className="relative flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center" aria-hidden>
          <svg viewBox="0 0 72 72" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="36" cy="36" r="31" fill="rgba(255,255,255,0.55)" stroke="rgba(255,255,255,0.8)" strokeWidth="7" />
            <circle cx="36" cy="36" r="31" fill="none" stroke="#07705f" strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 31}
              strokeDashoffset={2 * Math.PI * 31 * (1 - (student && d && d.todayTasks > 0 ? d.todayTasksDone / d.todayTasks : 0))} />
          </svg>
          <span className="relative text-base font-black text-[var(--accent-strong)]" dir="ltr">
            {student && d && d.todayTasks > 0 ? Math.round((d.todayTasksDone / d.todayTasks) * 100) : 0}%
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-black leading-snug">هدفك اليومي</h2>
          <p className="text-sm font-semibold text-[var(--dim)]">
            {student && d
              ? d.todayTasks > 0
                ? `أكملت ${arNum(d.todayTasksDone)} من ${arNum(d.todayTasks)} مهمة اليوم`
                : "لسه ما عندكش مهام النهاردة — ضيف أول مهمة"
              : "سجّل حسابك وحط هدفك اليومي"}
          </p>
          <span className="mt-1 flex items-center gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <Icon key={i} name="flame" size={17}
                className={student && d && d.todayTasks > 0 && i < Math.round((d.todayTasksDone / d.todayTasks) * 3)
                  ? "text-[#f08c00]" : "text-[var(--dot-inactive)]"} />
            ))}
          </span>
        </div>
        <button type="button" aria-label="أكمل الآن — مخطط المذاكرة"
          onClick={() => {
            if (!student) { requireAuth({ tab: "planner" }); return; }
            nav({ tab: "planner" });
          }}
          className="btn-grad flex shrink-0 items-center gap-1 rounded-full px-4 py-2.5 font-black shadow transition hover:-translate-y-0.5">
          أكمل الآن <Icon name="chevron" size={17} />
        </button>
      </section>

      {/* كارت الهدف */}
      <section aria-label="هدفك" className="hero-grad relative mt-5 overflow-hidden rounded-[1.75rem] px-5 py-5 sm:px-7">
        <span aria-hidden className="absolute -start-6 -top-10 h-32 w-32 rounded-full bg-[var(--orange-500)] opacity-25" />
        <div className="relative flex items-center gap-4">
          <span className="relative hidden h-24 w-24 shrink-0 items-center justify-center sm:flex" aria-hidden>
            <Icon name="curriculum" size={76} className="text-[var(--orange-300)]" />
            <Icon name="rocket" size={44} className="absolute -top-1 end-0 text-[var(--orange-400)]" />
            <Icon name="trophy" size={30} className="absolute bottom-0 start-0 text-[var(--orange-200)]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-bold opacity-95">
              <Icon name="target" size={17} className="text-[var(--orange-300)]" />
              {student ? "هدفك الجاي" : "هدف المنصة ليك"}
            </p>
            {student ? (
              <>
                <p className="mt-1 text-2xl font-black">
                  اجمع <span className="text-[var(--orange-300)]">{arNum(student.level * student.level * 100)}</span> نقطة
                  <span className="text-base font-bold opacity-90"> ووصل للمستوى {arNum(student.level + 1)}</span>
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-[var(--purple-dark)]">
                    {arNum(Math.min(100, Math.round(((student.xp - (student.level - 1) ** 2 * 100) / Math.max(1, student.level ** 2 * 100 - (student.level - 1) ** 2 * 100)) * 100)))}٪
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/25" role="progressbar"
                    aria-valuenow={Math.min(100, Math.round(((student.xp - (student.level - 1) ** 2 * 100) / Math.max(1, student.level ** 2 * 100 - (student.level - 1) ** 2 * 100)) * 100))}
                    aria-valuemin={0} aria-valuemax={100} aria-label="تقدمك للمستوى الجاي">
                    <div className="h-full rounded-full bg-[var(--orange-300)]"
                      style={{ width: `${Math.min(100, ((student.xp - (student.level - 1) ** 2 * 100) / Math.max(1, student.level ** 2 * 100 - (student.level - 1) ** 2 * 100)) * 100)}%` }} />
                  </div>
                </div>
                <p className="mt-1.5 text-xs font-bold opacity-90">
                  {arNum(student.xp)} / {arNum(student.level * student.level * 100)} نقطة — مستوى {arNum(student.level)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-2xl font-black">
                  حل <span className="text-[var(--orange-300)]">{arNum(boot.totals.models)}</span> نموذج رسمي
                  <span className="text-base font-bold opacity-90"> — {arNum(boot.totals.questions)} سؤال بالحلول</span>
                </p>
                <button type="button" className="mt-3 rounded-full bg-white px-5 py-2.5 font-black text-[var(--navy-800)] shadow-lg"
                  onClick={() => requireAuth({ tab: "home" })}>
                  اعمل حساب مجاني وابدأ
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* اختصارات كل الأقسام */}
      <div className="mt-4 flex flex-wrap gap-2">
        {([
          ["models", "models", "النماذج الرسمية"], ["ai", "ai", "Ma3refa AI"],
          ["code", "code", "أكاديمية البرمجة"], ["academy", "academy", "الأكاديمية"],
          ["ecosystem", "globe", "المنظومة"], ["focus", "focus", "التركيز"],
          ["exams", "exams", "امتحانات"], ["challenge", "challenge", "تحدي صديق"],
        ] as const).map(([tab, icon, label]) => (
          <button key={tab} type="button" className="chip flex items-center gap-1.5 px-3.5 py-2 text-sm font-black"
            aria-label={`فتح قسم ${label}`} onClick={() => nav({ tab } as Route)}>
            <Icon name={icon} size={17} className="text-[var(--accent-strong)]" /> {label}
          </button>
        ))}
      </div>

      {/* تحديات اليوم */}
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-xl font-black">
          <Icon name="zap" size={22} className="text-[var(--accent-strong)]" /> تحديات اليوم
        </h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--navy-700)]"
          onClick={() => nav({ tab: "challenge" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" aria-label="تحدي اليوم — سؤال من النماذج الرسمية"
          onClick={() => document.getElementById("daily-challenge")?.scrollIntoView({ behavior: "smooth" })}
          className="relative overflow-hidden rounded-[1.75rem] bg-[var(--grad-orange)] p-4 text-start text-[#4a2f00] shadow-[0_14px_28px_-14px_rgba(242,168,29,0.9)] transition hover:-translate-y-0.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/40" aria-hidden>
            <Icon name="trophy" size={26} />
          </span>
          <span className="mt-2 block text-lg font-black leading-snug">تحدي اليوم</span>
          <span className="block text-sm font-bold opacity-90">
            {boot.daily ? `سؤال ${boot.daily.subjectName} من النماذج الرسمية` : "سؤال جديد كل يوم"}
          </span>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-[var(--navy-900)] px-3 py-1 text-xs font-black text-white">
            <Icon name="star" size={14} /> {arNum(15)} نقطة لو صح
          </span>
        </button>
        <button type="button" aria-label="تحدي صديق على نفس النموذج الرسمي"
          onClick={() => nav({ tab: "challenge" })}
          className="hero-grad relative overflow-hidden rounded-[1.75rem] p-4 text-start transition hover:-translate-y-0.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-[var(--orange-300)]" aria-hidden>
            <Icon name="target" size={26} />
          </span>
          <span className="mt-2 block text-lg font-black leading-snug">تحدي صديق</span>
          <span className="block text-sm font-bold opacity-90">نافس صاحبك على نفس النموذج الرسمي</span>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-black text-[var(--navy-800)]">
            <Icon name="challenge" size={14} /> ابدأ التحدي
          </span>
        </button>
      </div>

      <HomeLeaderboard boot={boot} />

      <ExamSchedule schedule={boot.examSchedule} />

      {boot.announcements.length > 0 && (
        <div className="mt-4 space-y-2">
          {boot.announcements.map((a) => (
            <div key={a.id} className="card border-s-4 !border-s-[var(--accent2)] p-4" role="status">
              <p className="flex items-center gap-2 font-black"><Icon name="megaphone" size={19} className="text-[var(--accent-strong)]" /> {a.title}</p>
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
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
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
                <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name={icon ?? ""} size={30} /></p>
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
              <button type="button" className="chip px-3 py-1.5 text-[var(--accent-strong)]"
                onClick={() => nav({ tab: "more", section: "analytics" })}>شوف تحليلاتك <Icon name="forward" size={16} /></button>
            </div>
          </div>
          <div className="card mt-3 border-s-4 !border-s-[var(--accent2)] p-4" role="status">
            <p className="flex items-center gap-2 font-black">
              <Icon name="sparkles" size={19} className="text-[var(--accent-strong)]" /> توصية Ma3refa AI ليك النهاردة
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
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                  <Icon name="play" size={26} />
                </span>
                <span className="flex-1">
                  <span className="block font-black">{d.continueLesson.lessonTitle}</span>
                  <span className="block text-sm text-[var(--dim)]">{d.continueLesson.subjectName} — الترم الأول</span>
                </span>
                <span className="font-black text-[var(--accent-strong)]">كمّل <Icon name="forward" size={16} /></span>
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
                    <span className="text-[var(--accent-strong)]" aria-hidden><Icon name="planner" size={22} /></span>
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
          <div id="daily-challenge" className="scroll-mt-24" />
          <SectionTitle sub={`سؤال حقيقي من النماذج الرسمية — ${boot.daily.subjectName}، النموذج ${arNum(boot.daily.modelIndex + 1)}`}>
            <Icon name="sparkles" size={24} className="text-[var(--accent-strong)]" /> تحدي اليوم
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
            <Icon name={n.icon} size={19} className="text-[var(--accent-strong)]" /> {n.label}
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
    <div className="fixed inset-0 z-30 flex items-end justify-center modal-overlay p-0 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label="تسجيل الدخول أو إنشاء حساب">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto modal-panel rounded-t-3xl p-6 pb-safe sm:rounded-3xl">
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
              <button type="button" className="text-[var(--accent-strong)]" onClick={() => { setMode("login"); setError(""); }}>
                عندي حساب، دخول
              </button>
            )}
            {mode !== "register" && (
              <button type="button" className="text-[var(--accent-strong)]" onClick={() => { setMode("register"); setError(""); }}>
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
      className="bar-chip relative flex h-9 w-9 shrink-0 items-center justify-center text-lg sm:h-10 sm:w-10"
      aria-label={pending > 0 ? `الرسائل — ${pending} طلب مستني ردك` : "الرسائل"}
      onClick={() => {
        if (!token) { requireAuth({ tab: "ecosystem", section: "messages" }); return; }
        nav({ tab: "ecosystem", section: "messages" });
      }}>
      <Icon name="mail" size={20} />
      {pending > 0 && (
        <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center badge-count px-1 text-[11px]" aria-hidden>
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
  return (
    <section aria-label="ترتيب الطلبة">
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-xl font-black">
          <Icon name="crown" size={23} className="text-[var(--accent-strong)]" /> لوحة الشرف
        </h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--accent-strong)]"
          onClick={() => nav({ tab: "more", section: "achievements" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      {boot.student && board.data && (
        <div className="hero-grad mb-3 flex flex-wrap items-center gap-3 rounded-3xl px-5 py-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl on-navy-chip" aria-hidden>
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
            <button type="button" className="btn-on-navy rounded-2xl px-4 py-2.5 font-black"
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
          <>
            {/* منصة التتويج: الأول في النص وأعلى، والتاني والتالت جنبه */}
            <div className="card !rounded-[1.75rem] px-3 pb-0 pt-5">
              <div className="grid grid-cols-3 items-end gap-2">
                {[rows[1], rows[0], rows[2]].map((r, i) => r ? (
                  <div key={r.rank} className="flex flex-col items-center text-center"
                    aria-label={`الترتيب ${r.rank}: ${r.displayName} — ${r.xp} نقطة${r.isMe ? " (ده انت)" : ""}`}>
                    {r.rank === 1 && <Icon name="crown" size={26} className="mb-0.5 text-[var(--accent-strong)]" />}
                    <span className={`flex items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] ring-4 ${r.rank === 1 ? "h-16 w-16 ring-[var(--orange-300)]" : "h-12 w-12 ring-[var(--navy-100)]"}`} aria-hidden>
                      <Icon name={r.avatar} size={r.rank === 1 ? 34 : 28} />
                    </span>
                    <span className={`mt-2 flex w-full flex-col items-center rounded-t-3xl px-1 pb-3 pt-2 ${r.rank === 1 ? "bg-[var(--grad-orange)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}
                      style={{ minHeight: r.rank === 1 ? 118 : i === 0 ? 92 : 78 }}>
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-black ${r.rank === 1 ? "bg-white text-[var(--accent-strong)]" : "bg-[var(--navy-800)] text-white"}`}>
                        {arNum(r.rank)}
                      </span>
                      <span className="mt-1 w-full truncate text-sm font-black">{r.displayName}{r.isMe ? " (انت)" : ""}</span>
                      <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-black ${r.rank === 1 ? "bg-[var(--navy-900)] text-white" : "bg-[var(--surface)] text-[var(--accent-strong)]"}`}>
                        <Icon name="star" size={13} /> {arNum(r.xp)}
                      </span>
                    </span>
                  </div>
                ) : <div key={i} aria-hidden />)}
              </div>
            </div>
            {rows.length > 3 && (
              <ol className="card mt-3 divide-y divide-[var(--border)] overflow-hidden !rounded-[1.75rem]">
                {rows.slice(3).map((r) => (
                  <li key={r.rank}
                    className={`flex items-center gap-3 px-4 py-3 ${r.isMe ? "bg-[var(--accent-soft)]" : ""}`}
                    aria-label={`الترتيب ${r.rank}: ${r.displayName} — ${r.xp} نقطة${r.isMe ? " (ده انت)" : ""}`}>
                    <span className="flex w-9 shrink-0 items-center justify-center text-lg font-black text-[var(--dim)]">{arNum(r.rank)}</span>
                    <span className="text-[var(--accent-strong)]" aria-hidden><Icon name={r.avatar} size={26} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-black">{r.displayName}{r.isMe ? " (انت)" : ""}</span>
                      <span className="block text-xs font-bold text-[var(--dim)]">مستوى {arNum(r.level)}</span>
                    </span>
                    <span className="flex items-center gap-1 font-black text-[var(--accent-strong)]">
                      <Icon name="star" size={18} /> {arNum(r.xp)} XP
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      <button type="button" className="mt-2 flex items-center gap-1 text-sm font-black text-[var(--accent-strong)]"
        onClick={() => nav({ tab: "more", section: "achievements" })}>
        شوف الترتيب الكامل وإنجازاتك <Icon name="forward" size={16} />
      </button>
    </section>
  );
}
