import { storage } from "./storage";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { setFailureNoticeText } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { api, isSingleFileMode, MA3REFA_LIVE_ORIGIN, type ApiResponse } from "./api";
import {
  arNum, Ctx, daysUntil, Empty, ErrorNote, errMsg, fmtDate,
  ProgressBar, SectionTitle, Spinner, subjectColor, useApp, type Route, MathText, StepExplain,
AvatarImg } from "./lib";
import { ModelList, ModelsHome, ModelSolver } from "./Models";
import { CurriculumHome, LessonView, SubjectCurriculum } from "./Curriculum";
import { AiHome, ExamsHome } from "./Ai";
import {
  Admin, Analytics, Bookmarks, Flashcards, Library, Mistakes,
  Planner, Profile, SmartSearch,
} from "./More";
import { AVATARS, Icon } from "./icons";
import { ExamSchedule } from "./Schedule";
import { PersonalTeacher } from "./Teacher";
import { AssessmentsHome } from "./Assessments";
import { persistToken, readStoredToken, restoreTokenFromBackup } from "./session";
import { QuestionFigure, hasFigure } from "./Figures";
import { ChallengeHome } from "./Challenge";
import { EcosystemHome } from "./Ecosystem";
import { AcademyHome, CodeHome } from "./Academy";
import { Achievements, FocusMode, Notifications, RevisionCenter, SettingsPage } from "./Extra";
import scienceLab from "./assets/science-lab.webp";
import arabicCalligraphy from "./assets/arabic-calligraphy.webp";
import heroStudent from "./assets/hero-student.webp";
import { Celebrate, ProgressRing, SectionArt, ShareResultButton, StudentCard, type ArtKind } from "./SectionArt";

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
/* التنقّل السفلي على شكل التصميم ٣٠: شريط أبيض فيه الرئيسية، النماذج،
   التحدي، الأكاديمية، حسابي — والنشط برتقالي. باقي الأقسام موجودة في
   الرئيسية والهيدر وصفحة المزيد زي ما هي. */
const MOBILE_NAV: { route: Route; label: string; en: string; icon: string }[] = [
  { route: { tab: "home" }, label: "الرئيسية", en: "Home", icon: "home" },
  { route: { tab: "models" }, label: "النماذج", en: "Models", icon: "models" },
  { route: { tab: "challenge" }, label: "التحدي", en: "Challenge", icon: "challenge" },
  { route: { tab: "academy" }, label: "الأكاديمية", en: "Academy", icon: "academy" },
  { route: { tab: "more" }, label: "حسابي", en: "Account", icon: "user" },
];
/* الشريط الجانبي: عائم ثابت على الشاشات الكبيرة، ومنزلق من الجنب على
   التليفون بزرار «القائمة» في الهيدر. كل قسم هنا بيودّي لصفحته الحقيقية،
   والقسم الحالي بيبان مميّز بالبرتقالي. لوحة الإدارة للمالك بس. */
type SidebarItem = {
  label: string; icon: string; route: Route;
  active: (r: Route) => boolean; ownerOnly?: boolean; ltr?: boolean;
};
const SIDEBAR: SidebarItem[] = [
  { label: "الرئيسية", icon: "home", route: { tab: "home" }, active: (r) => r.tab === "home" },
  { label: "المدرس الشخصي", icon: "teacher", route: { tab: "ai" }, active: (r) => r.tab === "ai" },
  { label: "النماذج", icon: "models", route: { tab: "models" }, active: (r) => r.tab === "models" },
  { label: "كتب التقييمات", icon: "book", route: { tab: "more", section: "assessments" },
    active: (r) => r.tab === "more" && r.section === "assessments" },
  { label: "الأكاديمية", icon: "academy", route: { tab: "academy" }, active: (r) => r.tab === "academy" },
  { label: "البرمجة", icon: "code", route: { tab: "code" }, active: (r) => r.tab === "code" },
  { label: "عالم المعرفة", icon: "globe", route: { tab: "ecosystem", section: "universe" },
    active: (r) => r.tab === "ecosystem" && r.section === "universe" },
  { label: "مختبر الابتكار", icon: "lightbulb", route: { tab: "ecosystem", section: "lab" },
    active: (r) => r.tab === "ecosystem" && r.section === "lab" },
  { label: "الأبطال", icon: "trophy", route: { tab: "ecosystem", section: "champions" },
    active: (r) => r.tab === "ecosystem" && r.section === "champions" },
  { label: "المجتمع", icon: "users", route: { tab: "ecosystem", section: "community" },
    active: (r) => r.tab === "ecosystem" && r.section === "community" },
  { label: "المكتبة", icon: "library", route: { tab: "more", section: "library" },
    active: (r) => r.tab === "more" && r.section === "library" },
  { label: "مساحة العمل", icon: "layers", route: { tab: "ecosystem", section: "workspace" },
    active: (r) => r.tab === "ecosystem" && r.section === "workspace" },
  { label: "Developer", icon: "terminal", route: { tab: "more", section: "developer" }, ltr: true,
    active: (r) => r.tab === "more" && r.section === "developer" },
  { label: "الإعدادات", icon: "settings", route: { tab: "more", section: "settings" },
    active: (r) => r.tab === "more" && r.section === "settings" },
  { label: "لوحة الإدارة", icon: "admin", route: { tab: "more", section: "admin" }, ownerOnly: true,
    active: (r) => r.tab === "more" && r.section === "admin" },
];

/* المظهر التلقائي: نهاري من ٦ الصبح لحد ٧ بالليل، وليلي بعد كده. */
function themeByHour(): "light" | "dark" {
  const h = new Date().getHours();
  return h >= 6 && h < 19 ? "light" : "dark";
}

/* شاشة ترحيب: نجمة معرفة واسم المنصة لحظة أول ما تفتح وتختفي،
   وما بتعطّلش الدخول (pointer-events مقفولة وبتتشال لوحدها). */
function SplashScreen() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(() => setGone(true), reduced ? 350 : 1700);
    return () => window.clearTimeout(id);
  }, []);
  if (gone) return null;
  return (
    <div className="splash-screen" aria-hidden>
      <span className="btn-grad logo-star splash-star flex h-24 w-24 items-center justify-center rounded-[2rem]">
        <Icon name="star" size={56} />
      </span>
      <p className="grad-title text-4xl font-black leading-tight">مَعْرِفَة</p>
      <p className="text-lg font-black tracking-wide" dir="ltr">MA3REFA</p>
      <p className="text-sm font-bold text-[var(--navy-200)]">معرفة بلا حدود — رحلتك نحو المعرفة تبدأ من هنا</p>
    </div>
  );
}

export function App() {
  const [token, setTokenState] = useState<string | null>(() => readStoredToken());
  const [route, setRoute] = useState<Route>({ tab: "home" });
  const [authOpen, setAuthOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /* الشريط الجانبي: على التليفون منزلق بيتفتح بزرار «القائمة»، وعلى
     الشاشات الكبيرة ثابت عائم وبيتطوي لأيقونات بس واختيارك بيتحفظ. */
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return storage.getItem("ma3refa-sidebar") === "collapsed"; }
    catch { return false; }
  });
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((v) => {
      try { storage.setItem("ma3refa-sidebar", v ? "expanded" : "collapsed"); }
      catch { /* التخزين مش متاح — الطي يفضل شغال في الجلسة دي */ }
      return !v;
    });
  };
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [sidebarOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [pendingRoute, setPendingRoute] = useState<Route | null>(null);
  /* نهاري وليلي تلقائي حسب وقت اليوم (٦ الصبح لـ٧ بالليل نهاري)،
     والطالب يقدر يغيّر بنفسه واختياره اليدوي بيتحفظ وبيتقدم على التلقائي. */
  const [themeMode, setThemeModeState] = useState<"auto" | "light" | "dark">(() => {
    try {
      const mode = localStorage.getItem("ma3refa-theme-mode");
      if (mode === "auto" || mode === "light" || mode === "dark") return mode;
      /* قيمة edrakx-theme القديمة كانت بتتحفظ تلقائيًا فمش اختيار يدوي،
         فبنسيبها والتلقائي يشتغل للكل لحد ما الطالب يختار بنفسه. */
    } catch { /* التخزين مش متاح — التلقائي يشتغل في الجلسة دي */ }
    return "auto";
  });
  const [autoTheme, setAutoTheme] = useState<"light" | "dark">(() => themeByHour());
  useEffect(() => {
    const tick = () => setAutoTheme(themeByHour());
    const id = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const theme: "light" | "dark" = themeMode === "auto" ? autoTheme : themeMode;
  const setThemeMode = (m: "auto" | "light" | "dark") => {
    setThemeModeState(m);
    try {
      localStorage.setItem("ma3refa-theme-mode", m);
      if (m !== "auto") localStorage.setItem("edrakx-theme", m);
    } catch { /* التخزين مش متاح */ }
  };
  const setTheme = (t: "light" | "dark") => setThemeMode(t);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const queryClient = useQueryClient();
  const [lang, setLang] = useState<string>(() => storage.getItem("edrakx-lang") ?? "ar");
  const [fontScale, setFontScale] = useState<number>(
    () => Number(storage.getItem("edrakx-font") ?? 100));
  const [term, setTermState] = useState<1 | 2>(
    () => storage.getItem("ma3refa-term") === "2" ? 2 : 1);
  const setTerm = (t: 1 | 2) => {
    setTermState(t);
    storage.setItem("ma3refa-term", String(t));
  };

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "ar";
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    document.documentElement.style.fontSize = `${(fontScale / 100) * 16}px`;
    storage.setItem("edrakx-lang", lang);
    storage.setItem("edrakx-font", String(fontScale));
  }, [lang, fontScale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#03081f" : "#ffffff");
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
  const nav = (r: Route) => {
    setSidebarOpen(false);
    setRoute(r);
    window.scrollTo({ top: 0 });
  };
  const requireAuth = (next?: Route) => {
    if (token) return true;
    setPendingRoute(next ?? null);
    setAuthOpen(true);
    return false;
  };

  const savedSettings = useQuery({
    queryKey: ["settings", token],
    queryFn: () => api.getSettings({ token: token ?? undefined }),
    enabled: !!token,
  });
  useEffect(() => {
    if (savedSettings.data) setTerm(savedSettings.data.term === 2 ? 2 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedSettings.data?.term]);

  const boot = useQuery({
    queryKey: ["bootstrap", token],
    queryFn: () => api.getBootstrap({ token: token ?? undefined }),
  });

  return (
    <Ctx.Provider value={{ theme, setTheme, themeMode, setThemeMode, token, setToken, nav, route, requireAuth, term, setTerm }}>
      <div className="min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
        <SplashScreen />
        <header className="app-bar sticky top-0 z-20 pt-safe shadow-[0_10px_30px_-18px_var(--glow-navy)]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 px-1.5 py-2.5 sm:gap-2 sm:px-3">
            {/* زرار القائمة: بيفتح الشريط الجانبي المنزلق على التليفون والتابلت */}
            <button type="button"
              className="btn-grad flex h-11 w-[52px] shrink-0 flex-col items-center justify-center gap-0 rounded-2xl leading-none lg:hidden"
              aria-label="فتح الشريط الجانبي — القائمة"
              aria-expanded={sidebarOpen}
              aria-controls="ma3refa-sidebar-drawer"
              onClick={() => setSidebarOpen(true)}>
              <Icon name="menu" size={21} />
              <span className="mt-0.5 text-[10.5px] font-black">القائمة</span>
            </button>
            <button type="button" className="flex shrink-0 items-center gap-2 text-start"
              aria-label="مَعْرِفَة | MA3REFA — الرئيسية" onClick={() => nav({ tab: "home" })}>
              <span className="btn-grad logo-star relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl shadow-[var(--shadow-accent)] sm:h-10 sm:w-10" aria-hidden><Icon name="star" size={21} /><span className="absolute -top-1 start-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[var(--amber)] ring-2 ring-[var(--header-bg)]" /></span>
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-sm font-black sm:text-base">مَعْرِفَة <span className="hidden text-[var(--accent-strong)] min-[400px]:inline" dir="ltr">| MA3REFA</span></span>
                <span className="hidden text-[10px] font-bold tracking-wide text-[var(--dim)] min-[420px]:block" dir="ltr">LEARN SMARTER. ACHIEVE MORE.</span>
              </span>
            </button>
            <div className="ms-auto flex items-center gap-1 sm:gap-2">
              <button type="button" className="bar-chip flex h-9 w-9 shrink-0 items-center justify-center sm:h-10 sm:w-10"
                aria-label="بحث شامل في المنصة (Ctrl+K)"
                title="بحث شامل — Ctrl+K"
                onClick={() => setPaletteOpen(true)}>
                <Icon name="search" size={20} />
              </button>
              <MessagesButton />
              <button type="button" className="bar-chip hidden h-9 w-9 shrink-0 items-center justify-center text-lg min-[480px]:flex sm:h-10 sm:w-10"
                aria-label="إشعاراتي"
                onClick={() => nav({ tab: "more", section: "notifications" })}>
                <Icon name="bell" size={20} />
              </button>
              <button type="button" className="bar-chip flex h-9 shrink-0 items-center justify-center gap-1.5 px-2.5 text-xs font-black sm:h-10 sm:px-3"
                aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
                aria-pressed={theme === "dark"}
                title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <span className="text-[var(--accent-strong)]" aria-hidden>
                  <Icon name={theme === "dark" ? "sun" : "moon"} size={19} />
                </span>
                <span className="hidden sm:inline">{theme === "dark" ? "نهاري" : "ليلي"}</span>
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
                  <span className="hidden items-center gap-1 text-[var(--orange-300)] min-[430px]:flex"><Icon name="star" size={16} /> {arNum(boot.data.student.xp)}</span>
                </button>
              ) : (
                <button type="button" className="btn-grad shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-xs font-black sm:px-4 sm:text-sm"
                  aria-label="دخول / حساب جديد"
                  onClick={() => setAuthOpen(true)}>
                  <span className="sm:hidden">دخول</span>
                  <span className="hidden sm:inline">دخول / حساب جديد</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* الشريط الجانبي العائم الثابت على الشاشات الكبيرة */}
        <aside aria-label="الشريط الجانبي"
          className={`sidebar-panel sidebar-desktop fixed bottom-4 start-3 z-30 hidden flex-col rounded-[26px] p-2.5 lg:flex ${sidebarCollapsed ? "sidebar-collapsed w-[84px]" : "w-[252px]"}`}>
          <SidebarContent
            route={route}
            isOwner={boot.data?.isOwner === true}
            collapsed={sidebarCollapsed}
            theme={theme}
            onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
            onNav={nav}
            headerAction={(
              <button type="button" className="chip flex h-9 w-9 shrink-0 items-center justify-center"
                aria-label={sidebarCollapsed ? "توسيع الشريط الجانبي" : "طي الشريط الجانبي"}
                aria-expanded={!sidebarCollapsed}
                title={sidebarCollapsed ? "توسيع الشريط الجانبي" : "طي الشريط الجانبي"}
                onClick={toggleSidebarCollapsed}>
                <Icon name={sidebarCollapsed ? "expand" : "collapse"} size={19} />
              </button>
            )} />
        </aside>

        {/* الشريط الجانبي المنزلق على التليفون والتابلت */}
        <div className={`fixed inset-0 z-40 lg:hidden ${sidebarOpen ? "" : "pointer-events-none"}`}
          aria-hidden={!sidebarOpen}>
          <button type="button" tabIndex={sidebarOpen ? 0 : -1}
            className={`sidebar-overlay modal-overlay absolute inset-0 h-full w-full ${sidebarOpen ? "" : "sidebar-overlay-closed"}`}
            aria-label="قفل الشريط الجانبي"
            onClick={() => setSidebarOpen(false)} />
          <aside id="ma3refa-sidebar-drawer" role="dialog" aria-modal="true" aria-label="الشريط الجانبي"
            className={`sidebar-panel sidebar-drawer absolute inset-y-0 start-0 flex w-[min(84vw,320px)] flex-col rounded-e-[26px] p-3 pt-safe ${sidebarOpen ? "" : "sidebar-drawer-closed"}`}>
            <SidebarContent
              route={route}
              isOwner={boot.data?.isOwner === true}
              collapsed={false}
              theme={theme}
              onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
              onNav={nav}
              headerAction={(
                <button type="button" className="chip flex h-10 w-10 shrink-0 items-center justify-center"
                  aria-label="قفل الشريط الجانبي"
                  onClick={() => setSidebarOpen(false)}>
                  <Icon name="x" size={20} />
                </button>
              )} />
          </aside>
        </div>

        <div className={`transition-[padding] duration-200 ${sidebarCollapsed ? "lg:ps-[108px]" : "lg:ps-[276px]"}`}>
        <main className="mx-auto w-full max-w-6xl px-3 pb-32 pt-3 sm:px-4 sm:pt-4 lg:pb-12">
          {boot.isPending ? <Spinner label="بنجهّز منصتك…" />
            : boot.error || !boot.data ? (
              <Empty icon="alert" title="المنصة مش متاحة دلوقتي" hint={errMsg(boot.error)}
                action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
                  onClick={() => boot.refetch()}>جرّب تاني</button>} />
            ) : (
              <div key={`${route.tab}-${(route as { section?: string }).section ?? ""}`}
                className="page-enter">
                <Page boot={boot.data} route={route} onSettings={(v) => { setFontScale(v.fontScale); setLang(v.lang); }} />
              </div>
            )}
        </main>
        </div>

        <nav className="bottom-bar fixed inset-x-3 bottom-safe-offset-3 z-20 lg:hidden"
          aria-label="التنقل السفلي">
          <div className="grid grid-cols-5 px-1.5 py-1.5">
            {MOBILE_NAV.map((n) => {
              const active = route.tab === n.route.tab &&
                (n.route.tab !== "more" || route.tab !== "more" ||
                  (route.section ?? "") === (n.route.section ?? ""));
              return (
                <button key={n.label} type="button" aria-current={active ? "page" : undefined}
                  aria-label={lang === "en" ? n.en : n.label}
                  onClick={() => nav(n.route)}
                  className="nav-item flex min-w-0 flex-col items-center gap-0.5 rounded-3xl px-0.5 py-2 text-[11px] font-black leading-tight">
                  <span aria-hidden><Icon name={n.icon} size={24} /></span>
                  <span className="max-w-full truncate">{lang === "en" ? n.en : n.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* زرار المدرس العائم: نجمة ثابتة تحت في كل الأقسام بما فيها
            الرئيسية، دوس عليها وكلم مدرسك الشخصي من أي مكان */}
        <button type="button" aria-label="كلّم مدرسك الشخصي"
          aria-haspopup="dialog" aria-expanded={teacherOpen}
          onClick={() => setTeacherOpen(true)}
          className="btn-grad logo-star teacher-fab fixed bottom-safe-offset-24 end-3 z-30 flex h-12 w-12 flex-col items-center justify-center gap-0 rounded-full leading-none lg:bottom-6 lg:end-6 lg:h-14 lg:w-14">
          <Icon name="star" size={21} />
          <span className="mt-0.5 text-[9px] font-black">المدرس</span>
        </button>
        {teacherOpen && (
          <div className="modal-overlay fixed inset-0 z-40 flex items-end justify-center p-3 pb-safe sm:items-center"
            role="dialog" aria-modal="true" aria-label="مدرسك الشخصي">
            <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto">
              <div className="mb-2 flex justify-end">
                <button type="button" aria-label="اقفل المدرس الشخصي"
                  onClick={() => setTeacherOpen(false)}
                  className="chip flex h-10 w-10 items-center justify-center rounded-full">
                  <Icon name="x" size={20} />
                </button>
              </div>
              <PersonalTeacher compact />
            </div>
          </div>
        )}

        {paletteOpen && boot.data && (
          <CommandPalette boot={boot.data} onClose={() => setPaletteOpen(false)}
            onNav={(r) => { setPaletteOpen(false); nav(r); }} />
        )}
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

/* محتوى الشريط الجانبي نفسه — بيتركّب مرتين: ثابت عائم على الشاشات
   الكبيرة (قابل للطي لأيقونات) ومنزلق على التليفون. */
function SidebarContent({ route, isOwner, collapsed, theme, onToggleTheme, onNav, headerAction }: {
  route: Route;
  isOwner: boolean;
  collapsed: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNav: (r: Route) => void;
  headerAction: ReactNode;
}) {
  const items = SIDEBAR.filter((i) => !i.ownerOnly || isOwner);
  return (
    <>
      <div className={`flex items-center gap-2 px-1.5 pb-2.5 pt-1 ${collapsed ? "flex-col" : ""}`}>
        <span className="btn-grad logo-star flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-[var(--shadow-accent)]" aria-hidden><Icon name="star" size={22} /></span>
        {!collapsed && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block whitespace-nowrap text-[15px] font-black">مَعْرِفَة <span className="text-[var(--accent-strong)]" dir="ltr">| MA3REFA</span></span>
          </span>
        )}
        {headerAction}
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto pe-0.5" aria-label="أقسام المنصة">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = item.active(route);
            return (
              <li key={item.label}>
                <button type="button" className="sidebar-item"
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  onClick={() => onNav(item.route)}>
                  <span className="sidebar-item-icon" aria-hidden><Icon name={item.icon} size={20} /></span>
                  {!collapsed && (
                    <span className="min-w-0 flex-1 truncate" dir={item.ltr ? "ltr" : undefined}
                      style={item.ltr ? { textAlign: "start" } : undefined}>{item.label}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-[var(--border)] px-1.5 pt-2.5">
        <button type="button" className="sidebar-item"
          aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}
          aria-pressed={theme === "dark"}
          title={collapsed ? (theme === "dark" ? "الوضع النهاري" : "الوضع الليلي") : undefined}
          onClick={onToggleTheme}>
          <span className="sidebar-item-icon" aria-hidden>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={20} />
          </span>
          {!collapsed && <span className="min-w-0 flex-1 truncate">{theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}</span>}
        </button>
      </div>
    </>
  );
}

/* مركز الأوامر Command Palette: بحث شامل في أقسام المنصة وموادها
   من مكان واحد، باختصار Ctrl+K وتنقّل بالكيبورد. */
function CommandPalette({ boot, onClose, onNav }: {
  boot: Boot; onClose: () => void; onNav: (r: Route) => void;
}) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => {
    try { return JSON.parse(storage.getItem("ma3refa-recent-search") ?? "[]") as string[]; }
    catch { return []; }
  });
  const items: { label: string; hint: string; icon: string; route: Route }[] = [
    { label: "الرئيسية", hint: "لوحة تحكمك اليومية", icon: "home", route: { tab: "home" } },
    { label: "النماذج الاسترشادية الرسمية", hint: "حل النماذج بتصحيح فوري", icon: "models", route: { tab: "models" } },
    { label: "المنهج والدروس", hint: "دروس ثالثة إعدادي بالترم", icon: "curriculum", route: { tab: "curriculum" } },
    { label: "Ma3refa AI — المدرس الذكي", hint: "شرح وحل مسائل وصوت", icon: "ai", route: { tab: "ai" } },
    { label: "مركز الامتحانات", hint: "امتحانات مولدة ومحاكاة", icon: "exams", route: { tab: "exams" } },
    { label: "الأكاديمية والكورسات", hint: "كورسات بشهادات إتمام", icon: "academy", route: { tab: "academy" } },
    { label: "البرمجة وتجربة الأكواد", hint: "مسارات لغات ومحرر أكواد", icon: "code", route: { tab: "code" } },
    { label: "تحدي صديق", hint: "منافسة بعدد ووقت من اختيارك", icon: "challenge", route: { tab: "challenge" } },
    { label: "عالم المعرفة", hint: "خريطة مجالات وماذا لو ومهارات المستقبل", icon: "globe", route: { tab: "ecosystem", section: "universe" } },
    { label: "مختبر الابتكار", hint: "فكرتك تتحول لمشروع ومهام", icon: "rocket", route: { tab: "ecosystem", section: "lab" } },
    { label: "الأبطال Champions", hint: "ترتيب أسبوعي وشهري", icon: "trophy", route: { tab: "ecosystem", section: "champions" } },
    { label: "مساحة عملي", hint: "نشاطك ومشاريعك", icon: "layers", route: { tab: "ecosystem", section: "workspace" } },
    { label: "المجتمع", hint: "أسئلة ومشاريع الطلاب", icon: "users", route: { tab: "ecosystem", section: "community" } },
    { label: "المخطط والمهام", hint: "مهام مذاكرتك بالأيام", icon: "planner", route: { tab: "planner" } },
    { label: "وضع التركيز", hint: "مؤقت تركيز ونقاط", icon: "focus", route: { tab: "focus" } },
    { label: "كتب التقييمات", hint: "حل وتقييم AI لإجابتك", icon: "book", route: { tab: "more", section: "assessments" } },
    { label: "المكتبة الذكية", hint: "ملفاتك وملاحظاتك", icon: "library", route: { tab: "more", section: "library" } },
    { label: "دفتر الأخطاء", hint: "غلطاتك للمراجعة", icon: "mistakes", route: { tab: "more", section: "mistakes" } },
    { label: "بطاقات المراجعة", hint: "تكرار متباعد", icon: "flashcards", route: { tab: "more", section: "flashcards" } },
    { label: "ملفي وجواز المعرفة", hint: "Maarefa ID ومهاراتك وشهاداتك", icon: "user", route: { tab: "more", section: "profile" } },
    { label: "مركز الإشعارات", hint: "تنبيهاتك مصنفة", icon: "bell", route: { tab: "more", section: "notifications" } },
    { label: "الإعدادات", hint: "الترم واللغة والمظهر", icon: "settings", route: { tab: "more", section: "settings" } },
    ...boot.subjects.map((sub) => ({
      label: `نماذج ${sub.name}`, hint: `${sub.models} نموذج رسمي`,
      icon: "models", route: { tab: "models", subject: sub.id } as Route,
    })),
  ];
  const q = query.trim();
  const shown = q
    ? items.filter((i) => i.label.includes(q) || i.hint.includes(q))
    : items;
  const choose = (item: (typeof items)[number]) => {
    if (q) {
      const next = [q, ...recent.filter((r) => r !== q)].slice(0, 6);
      setRecent(next);
      storage.setItem("ma3refa-recent-search", JSON.stringify(next));
    }
    onNav(item.route);
  };
  return (
    <div className="modal-overlay fixed inset-0 z-40 flex items-start justify-center p-3 pt-[8vh]"
      role="dialog" aria-modal="true" aria-label="مركز الأوامر والبحث الشامل"
      onClick={onClose}>
      <div className="modal-panel w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[var(--border)] p-3">
          <Icon name="search" size={22} className="shrink-0 text-[var(--accent-strong)]" />
          <input autoFocus value={query} aria-label="دوّر في المنصة كلها"
            placeholder="دوّر في المنصة كلها… (أسهم للتنقل، Enter للفتح، Esc للإغلاق)"
            className="!border-0 !bg-transparent !p-1 !shadow-none"
            onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, shown.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
              else if (e.key === "Enter" && shown[cursor]) choose(shown[cursor]);
            }} />
          <button type="button" className="chip shrink-0 rounded-full px-3 py-1.5 text-sm font-black"
            aria-label="إغلاق البحث" onClick={onClose}>إغلاق</button>
        </div>
        {!q && recent.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3">
            <span className="text-xs font-black text-[var(--dim)]">بحثت قبل كده:</span>
            {recent.map((r) => (
              <button key={r} type="button" className="chip rounded-full px-2.5 py-1 text-xs font-bold"
                onClick={() => setQuery(r)}>{r}</button>
            ))}
          </div>
        )}
        <div className="max-h-[55vh] overflow-y-auto p-2" role="listbox" aria-label="نتائج البحث">
          {shown.length === 0 ? (
            <p className="p-4 text-center text-sm font-bold text-[var(--dim)]">
              مفيش قسم بالاسم ده — جرّب كلمة تانية أو اسأل Ma3refa AI.
            </p>
          ) : shown.map((item, i) => (
            <button key={item.label} type="button" role="option" aria-selected={i === cursor}
              className={`flex w-full items-center gap-3 rounded-2xl p-3 text-start ${
                i === cursor ? "bg-[var(--accent-soft)]" : ""}`}
              onMouseEnter={() => setCursor(i)}
              onClick={() => choose(item)}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                <Icon name={item.icon} size={20} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-black">{item.label}</span>
                <span className="block truncate text-xs font-bold text-[var(--dim)]">{item.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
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
    case "ai": return <AiHome boot={boot} preset={route.preset} subject={route.subject} initialMode={route.mode} />;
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

function DeveloperSection() {
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="code" size={28} className="text-[var(--accent-strong)]" />
        المطوّر <span className="text-[var(--dim)]" dir="ltr">Developer</span>
      </h1>
      <section aria-label="بيانات المطوّر" className="card mt-4 p-6 text-center">
        <span className="btn-grad mx-auto flex h-20 w-20 items-center justify-center rounded-full text-4xl font-black" aria-hidden>ع</span>
        <p className="mt-4 text-3xl font-black">عبدالعزيز</p>
        <p className="mt-1 font-bold text-[var(--dim)]">
          <span dir="ltr">Full-Stack Developer</span> — مطوّر ويب متكامل
        </p>
        <p className="mx-auto mt-3 max-w-md leading-8 text-[var(--dim)]">
          صاحب منصة مَعْرِفَة ومطوّرها. لو عندك ملحوظة على المنصة أو عايز موقع
          أو منصة تعليمية، كلّمه واتساب على طول.
        </p>
        <a href="https://wa.me/201287310252" target="_blank" rel="noreferrer"
          aria-label="افتح واتساب عبدالعزيز على رقم 01287310252"
          className="btn-grad mx-auto mt-5 flex w-fit items-center gap-2 rounded-full px-7 py-3.5 text-lg font-black">
          <Icon name="message" size={22} />
          واتساب <span dir="ltr">01287310252</span>
        </a>
      </section>
    </div>
  );
}

function MoreMenu({ boot, section, onSettings }: { boot: Boot; section?: string; onSettings: (v: { fontScale: number; lang: string }) => void }) {
  const { nav } = useApp();
  if (section === "assessments") return <AssessmentsHome boot={boot} />;
  if (section === "developer") return <DeveloperSection />;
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
  const items: [string, ArtKind, string, string][] = [
    ["assessments", "checklist", "كتب التقييمات", "حل كتاب الأداءات والتقييمات وتقييم AI لإجابتك"],
    ["developer", "code", "المطوّر", "Developer — صاحب المنصة والتواصل واتساب"],
    ["analytics", "chart", "تحليلاتي", "مستواك في المواد وشاراتك ولوحة الصدارة"],
    ["mistakes", "notebook", "دفتر الأخطاء", "كل غلطاتك متجمعة للمراجعة"],
    ["flashcards", "cards", "بطاقات المراجعة", "تكرار متباعد يثبّت المعلومة"],
    ["library", "library", "المكتبة الذكية", "ملفاتك وملاحظاتك وكتب الوزارة"],
    ["bookmarks", "bookmark", "المحفوظات", "الدروس اللي حفظتها"],
    ["search", "search", "البحث الذكي", "دوّر في المنصة والويب"],
    ["profile", "profile", "ملفي الشخصي", "بياناتك وأفاتارك ونقاطك"],
    ["revision", "refresh", "المراجعة الذكية", "أخطاؤك وبطاقاتك وقوانينك بأولوية أدائك"],
    ["achievements", "trophy", "إنجازاتي", "شاراتك وتقريرك الأسبوعي ولوحة الصدارة"],
    ["focus", "target", "وضع التركيز", "جلسات مذاكرة بمؤقّت وهدف واحد"],
    ["challenge", "swords", "تحدي صديق", "نافس صاحبك على نفس النموذج الرسمي"],
    ["planner", "calendar", "مخطط المذاكرة", "مهامك وجدولك وخطة Ma3refa AI"],
    ["ecosystem", "globe", "منظومة مَعْرِفَة", "أكاديميات ومشاريع ومجتمع وأصدقاء ورسائل"],
    ["notifications", "bell", "إشعاراتي", "مهام وبطاقات وامتحانات قادمة"],
    ["settings", "gear", "الإعدادات", "الخط واللغة والإشعارات والخصوصية"],
  ];
  if (boot.isOwner) items.push(["admin", "gear", "لوحة تحكم الإدارة", "مقفولة بباسورد — إعلانات ودروس وإحصاءات المنصة"]);
  return (
    <div>
      <h1 className="text-2xl font-black">المزيد</h1>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(([id, art, title, hint]) => (
          <button key={id} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={title}
            onClick={() => nav({ tab: "more", section: id })}>
            <SectionArt kind={art} className="h-14 w-[4.4rem] shrink-0" />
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
  /* تقدم الطالب الحقيقي جوه مستواه الحالي (نفس معادلة النقاط في هدفك) */
  const levelPct = student
    ? Math.min(100, Math.max(0, ((student.xp - (student.level - 1) ** 2 * 100)
        / Math.max(1, student.level ** 2 * 100 - (student.level - 1) ** 2 * 100)) * 100))
    : 0;

  return (
    <div>
      {/* ── التصميم ٣٠: تحية + هيرو النماذج الاسترشادية بالكتاب 360° +
          إحصائيات + مواد دائرية + ترتيب الطلاب والعد التنازلي ── */}
      <section aria-label="تحية" className="flex items-center gap-3 px-1 pt-1">
        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--accent-strong)] ring-[3px] ring-[var(--accent)] sm:h-16 sm:w-16" aria-hidden>
          {student?.picture
            ? <img src={student.picture} alt="" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" />
            : <Icon name={student?.avatar ?? "gradcap"} size={32} />}
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <h1 className="flex items-center gap-1.5 text-xl font-black leading-snug sm:text-2xl">
            أهلًا بك
            <Icon name="hand" size={21} className="shrink-0 text-[var(--amber)]" />
          </h1>
          <p className="truncate text-sm font-semibold text-[var(--dim)]">
            {student ? `${student.displayName}، يا بطل استعد للتفوق` : "يا بطل، استعد للتفوق"}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-black text-[var(--accent-strong)]">
            <Icon name="gradcap" size={15} /> الصف الثالث الإعدادي
          </span>
        </div>
        <button type="button" aria-label="إشعاراتي"
          onClick={() => nav({ tab: "more", section: "notifications" })}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
          <Icon name="bell" size={22} />
          <span className="absolute end-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-[var(--accent)]" aria-hidden />
        </button>
      </section>

      {/* مدرسك الشخصي في أول الشاشة (طلب عبدالعزيز) */}
      <PersonalTeacher />

      {/* كتب التقييمات */}
      <button type="button" aria-label="افتح كتب التقييمات وحلها"
        onClick={() => nav({ tab: "more", section: "assessments" })}
        className="card mt-3 flex w-full items-center gap-3 !rounded-[1.5rem] p-4 text-start transition hover:-translate-y-0.5">
        <span className="btn-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" aria-hidden>
          <Icon name="book" size={26} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-black">كتب التقييمات</span>
          <span className="block text-sm font-semibold text-[var(--dim)]">
            حل أسئلة كتاب الأداءات والتقييمات بنفسك، والذكاء الاصطناعي يقيّم إجابتك ويشرح لك لو غلطت
          </span>
        </span>
        <SectionArt kind="book" className="hidden h-16 w-20 shrink-0 min-[430px]:block" />
        <Icon name="chevron" size={20} className="shrink-0 text-[var(--accent-strong)]" />
      </button>

      {/* هيرو صورة عبدالعزيز (2026-12-31): طالب ونجمة برتقالية متوهجة
          على كحلي غامق، وشعار Maarefa معرفة، وحدود برتقالية مضيئة.
          الأرقام اللي تحت العنوان حقيقية من بيانات المنصة بس. */}
      <section aria-label="رحلتك نحو المعرفة تبدأ من هنا"
        className="hero-grad relative mt-4 overflow-hidden !rounded-[1.75rem]">
        <img src={heroStudent} alt="طالب يحمل كتاب مَعْرِفَة أمام نجمة برتقالية متوهجة"
          className="absolute inset-0 h-full w-full object-cover object-[22%_center]" />
        <span aria-hidden className="absolute inset-0"
          style={{ background: "linear-gradient(to left, rgba(5,13,43,0.92) 30%, rgba(5,13,43,0.55) 58%, rgba(5,13,43,0.05) 82%)" }} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1"
          style={{ background: "linear-gradient(to left, transparent, #f97316, #ffb020, transparent)" }} />
        <div className="relative flex min-h-[252px] flex-col justify-center px-4 py-5 sm:min-h-[320px] sm:px-8 sm:py-7">
          <div className="max-w-[72%] sm:max-w-[58%]">
            <span className="flex items-center gap-2" aria-label="Maarefa معرفة — معرفة بلا حدود">
              <span className="btn-grad logo-star flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-lg" aria-hidden>
                <Icon name="star" size={22} />
              </span>
              <span className="leading-tight">
                <span className="block text-lg font-black" dir="ltr" style={{ textAlign: "start" }}>Maarefa</span>
                <span className="block text-[11px] font-black text-[var(--orange-300)]">معرفة بلا حدود</span>
              </span>
            </span>
            <h2 className="mt-3 text-[1.7rem] font-black leading-[1.35] sm:text-5xl sm:leading-[1.3]">
              رحلتك نحو المعرفة
              <span className="grad-title block">تبدأ من هنا</span>
            </h2>
            <p className="mt-1.5 text-[13px] font-bold leading-6 text-[var(--navy-100)] sm:text-base">
              تعلّم • اكتشف • تطوّر • تفوّق
              <span className="block text-[12px] font-semibold text-[var(--navy-200)] sm:text-sm">
                {arNum(boot.totals.models)} نموذجًا رسميًا و{arNum(boot.totals.questions)} سؤال بالحلول لثالثة إعدادي
              </span>
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button type="button" aria-label="ابدأ الآن — النماذج الاسترشادية الرسمية"
                onClick={() => nav({ tab: "models" })}
                className="btn-grad flex items-center gap-2 rounded-full px-5 py-2.5 font-black shadow-lg transition hover:-translate-y-0.5 sm:px-7 sm:py-3">
                ابدأ الآن
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[var(--orange-700)]" aria-hidden>
                  <Icon name="chevron" size={15} />
                </span>
              </button>
              <button type="button" aria-label="اسأل المساعد الذكي"
                onClick={() => nav({ tab: "ai" })}
                className="on-navy-chip flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-black backdrop-blur transition hover:-translate-y-0.5">
                <Icon name="bot" size={18} className="text-[var(--orange-300)]" /> المساعد الذكي
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* إحصائيات النماذج والأسئلة */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" aria-label={`${arNum(boot.totals.models)} نموذجًا استرشاديًا رسميًا — افتح النماذج`}
          onClick={() => nav({ tab: "models" })}
          className="card flex items-center gap-3 !rounded-[1.5rem] p-3.5 text-start transition hover:-translate-y-0.5 sm:p-4">
          <SectionArt kind="models" className="h-14 w-[4.4rem] shrink-0 sm:h-16 sm:w-20" />
          <span className="min-w-0">
            <span className="block text-2xl font-black leading-8 sm:text-3xl" dir="ltr">{boot.totals.models}</span>
            <span className="block text-sm font-black text-[var(--accent-strong)]">نموذجًا</span>
            <span className="block text-[11px] font-bold leading-4 text-[var(--dim)] sm:text-xs">نماذج استرشادية</span>
          </span>
        </button>
        <button type="button" aria-label={`${arNum(boot.totals.questions)} سؤال تدريبي متنوع بالحلول — افتح النماذج`}
          onClick={() => nav({ tab: "models" })}
          className="card flex items-center gap-3 !rounded-[1.5rem] p-3.5 text-start transition hover:-translate-y-0.5 sm:p-4">
          <SectionArt kind="questions" className="h-14 w-[4.4rem] shrink-0 sm:h-16 sm:w-20" />
          <span className="min-w-0">
            <span className="block text-2xl font-black leading-8 sm:text-3xl" dir="ltr">{boot.totals.questions}</span>
            <span className="block text-sm font-black text-[var(--accent-strong)]">سؤال</span>
            <span className="block text-[11px] font-bold leading-4 text-[var(--dim)] sm:text-xs">سؤال تدريبي متنوع</span>
          </span>
        </button>
      </div>

      {/* بطاقة الطالب الرقمية باسمه ومستواه ونقاطه الحقيقية + مشاركة نتيجته */}
      <div className="mt-3">
        <StudentCard student={student}
          onClick={() => student ? nav({ tab: "more", section: "profile" }) : requireAuth({ tab: "home" })} />
        {student && (
          <div className="mt-2.5 flex justify-center">
            <ShareResultButton student={student}
              headline={`وصلت للمستوى ${arNum(student.level)} في مَعْرِفَة`} />
          </div>
        )}
      </div>

      {/* لوحة Bento زي صورة التصميم: تقدم تعلم حقيقي، مساعد ذكي بروبوت،
          مجتمع معرفة، جوائز، ملف شخصي، إعدادات وإشعارات وإجراءات سريعة.
          كل رقم هنا من حساب الطالب الفعلي أو بيانات المنصة الحقيقية. */}
      <section aria-label="لوحة متابعتك" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card relative col-span-2 overflow-hidden !rounded-[1.5rem] p-4">
          <SectionArt kind="rocket" className="absolute -top-2 end-1 h-14 w-[4.4rem] opacity-70" />
          <div className="relative flex items-center gap-3.5">
            <ProgressRing pct={levelPct} size={104}
              label={student
                ? `مستواك ${student.level} وتقدمك للمستوى الجاي ${Math.round(levelPct)}٪`
                : "دايرة تقدمك — اعمل حساب عشان تبدأ رحلتك"}>
              {student ? (
                <>
                  <span className="text-[10px] font-black leading-3 text-[var(--dim)]">مستوى</span>
                  <span className="grad-title text-[2rem] font-black leading-9">{arNum(student.level)}</span>
                  <span className="text-[11px] font-black leading-3 text-[var(--accent-strong)]">{arNum(Math.round(levelPct))}٪ للمستوى الجاي</span>
                </>
              ) : (
                <>
                  <Icon name="star" size={30} className="text-[var(--accent-strong)]" />
                  <span className="mt-0.5 text-[11px] font-black leading-3 text-[var(--dim)]">ابدأ رحلتك</span>
                </>
              )}
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="grad-title flex items-center gap-1.5 text-lg font-black">
                  <Icon name="rocket" size={19} className="text-[var(--accent-strong)]" /> رحلة التعلم
                </h2>
                <span className="text-sm font-black text-[var(--accent-strong)]" dir="ltr">
                  {d?.lessonsTotal ? Math.round((d.lessonsDone / d.lessonsTotal) * 100) : 0}%
                </span>
              </div>
              <div className="mt-2.5"><ProgressBar pct={d?.lessonsTotal ? (d.lessonsDone / d.lessonsTotal) * 100 : 0} /></div>
              <p className="mt-2 text-xs font-bold leading-5 text-[var(--dim)]">
                {student
                  ? `${arNum(student.xp)} من ${arNum(student.level * student.level * 100)} نقطة — باقي ${arNum(Math.max(0, student.level * student.level * 100 - student.xp))} نقطة على المستوى ${arNum(student.level + 1)}`
                  : "دايرة تقدمك هتتملى بنقاطك ومستواك أول ما تعمل حساب وتبدأ تحل"}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {([
              ["flame", student ? arNum(student.streak) : "—", "يوم متتالي"],
              ["star", student ? arNum(student.xp) : "—", "نقطة XP"],
              ["models", d ? arNum(d.modelsSolved) : "—", "نموذج محلول"],
              ["trophy", student ? arNum(student.level) : "—", "مستواك"],
            ] as const).map(([icon, value, label]) => (
              <span key={label} className="rounded-2xl bg-[var(--surface2)] px-1 py-2">
                <Icon name={icon} size={17} className="mx-auto text-[var(--accent-strong)]" />
                <span className="mt-0.5 block text-base font-black leading-5">{value}</span>
                <span className="block text-[10px] font-bold leading-4 text-[var(--dim)]">{label}</span>
              </span>
            ))}
          </div>
          {!student && (
            <button type="button" className="btn-grad mt-3 w-full rounded-full py-2.5 text-sm font-black"
              aria-label="اعمل حساب مجاني عشان رحلة تعلمك تتحفظ"
              onClick={() => requireAuth({ tab: "home" })}>
              اعمل حساب مجاني وخلي تقدمك يتحفظ
            </button>
          )}
        </div>

        <button type="button" aria-label="المساعد الذكي — اسأل واشرح وحل"
          onClick={() => nav({ tab: "ai" })}
          className="card relative overflow-hidden !rounded-[1.5rem] p-4 text-start transition hover:-translate-y-0.5">
          <SectionArt kind="robot" className="absolute -bottom-3 -end-2 h-[4.6rem] w-24 opacity-90" />
          <span className="relative flex items-center gap-2.5">
            <span className="ai-orb flex h-14 w-14 items-center justify-center text-white" aria-hidden>
              <Icon name="bot" size={30} />
            </span>
            <span>
              <span className="block font-black">المساعد الذكي</span>
              <span className="block text-xs font-bold leading-5 text-[var(--dim)]">اسأل، اشرح، وحل أي مسألة خطوة بخطوة</span>
            </span>
          </span>
          <span className="btn-grad mt-3 inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-black">
            ابدأ المحادثة <Icon name="chevron" size={14} />
          </span>
        </button>

        <button type="button" aria-label="مجتمع معرفة — أسئلة ومشاريع الطلاب"
          onClick={() => nav({ tab: "ecosystem", section: "community" })}
          className="card relative overflow-hidden !rounded-[1.5rem] p-4 text-start transition hover:-translate-y-0.5">
          <SectionArt kind="people" className="absolute -bottom-3 -end-2 h-[4.6rem] w-24 opacity-90" />
          <span className="relative flex items-center gap-2.5">
            <span className="btn-grad flex h-14 w-14 shrink-0 items-center justify-center rounded-full" aria-hidden>
              <Icon name="users" size={28} />
            </span>
            <span>
              <span className="block font-black">مجتمع معرفة</span>
              <span className="block text-xs font-bold leading-5 text-[var(--dim)]">أسئلة ومشاريع وتحديات مع زمايلك</span>
            </span>
          </span>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-xs font-black text-[var(--accent-strong)]">
            ادخل المجتمع <Icon name="chevron" size={14} />
          </span>
        </button>

        <button type="button" aria-label="الجوائز والإنجازات"
          onClick={() => nav({ tab: "more", section: "achievements" })}
          className="card relative overflow-hidden !rounded-[1.5rem] p-4 text-start transition hover:-translate-y-0.5">
          <SectionArt kind="trophy" className="absolute -bottom-3 -end-2 h-[4.6rem] w-24 opacity-90" />
          <span className="relative flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[var(--shadow-accent)]"
            style={{ background: "var(--flame-grad)" }} aria-hidden>
            <Icon name="trophy" size={25} />
          </span>
          <span className="mt-2 block font-black">الجوائز والإنجازات</span>
          <span className="block text-xs font-bold leading-5 text-[var(--dim)]">
            {d ? `${arNum(d.badges.filter((b) => b.earned).length)} شارة من ${arNum(d.badges.length)}` : "شاراتك وتقريرك الأسبوعي"}
          </span>
        </button>

        <button type="button" aria-label="ملفي الشخصي وجواز المعرفة"
          onClick={() => nav({ tab: "more", section: "profile" })}
          className="card relative overflow-hidden !rounded-[1.5rem] p-4 text-start transition hover:-translate-y-0.5">
          <SectionArt kind="profile" className="absolute -bottom-3 -end-2 h-[4.6rem] w-24 opacity-90" />
          <span className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[var(--surface2)] text-[var(--accent-strong)] ring-2 ring-[var(--accent)]" aria-hidden>
            {student?.picture
              ? <img src={student.picture} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              : <Icon name={student?.avatar ?? "user"} size={24} />}
          </span>
          <span className="mt-2 block truncate font-black">{student ? student.displayName : "ملفي الشخصي"}</span>
          <span className="block text-xs font-bold leading-5 text-[var(--dim)]">
            {student ? `مستوى ${arNum(student.level)} • ${arNum(student.xp)} نقطة` : "بياناتك وجواز معرفتك"}
          </span>
        </button>

        <div className="card col-span-2 !rounded-[1.5rem] p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="grad-title flex items-center gap-1.5 text-lg font-black">
              <Icon name="zap" size={19} className="text-[var(--accent-strong)]" /> إجراءات سريعة
            </h2>
            <SectionArt kind="target" className="h-12 w-16 shrink-0" />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {([
              ["models", "النماذج", { tab: "models" } as Route],
              ["code", "البرمجة", { tab: "code" } as Route],
              ["focus", "التركيز", { tab: "focus" } as Route],
              ["challenge", "التحدي", { tab: "challenge" } as Route],
              ["bell", "الإشعارات", { tab: "more", section: "notifications" } as Route],
              ["settings", "الإعدادات", { tab: "more", section: "settings" } as Route],
              ["library", "المكتبة", { tab: "more", section: "library" } as Route],
              ["academy", "الكورسات", { tab: "academy" } as Route],
            ] as const).map(([icon, label, route]) => (
              <button key={label} type="button" aria-label={`افتح ${label}`}
                onClick={() => nav(route)}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--surface2)] px-1 py-2.5 transition hover:-translate-y-0.5">
                <Icon name={icon} size={21} className="text-[var(--accent-strong)]" />
                <span className="text-[11px] font-black leading-tight">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* المواد الدراسية: دوائر نيون */}
      <div className="mb-3 mt-6 flex items-end justify-between gap-3">
        <h2 className="grad-title flex items-center gap-2 text-[1.35rem] font-black">
          <span className="h-6 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden />
          المواد الدراسية
        </h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--navy-200)]"
          onClick={() => nav({ tab: "curriculum" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-6 gap-1 sm:gap-3">
        {([
          { label: "العربية", color: "var(--subj-arabic)", icon: "arabic", route: { tab: "curriculum", subject: "arabic" } as Route },
          { label: "الرياضيات", color: "var(--subj-math)", glyph: "√x", route: { tab: "curriculum", subject: "math" } as Route },
          { label: "العلوم", color: "var(--subj-science)", icon: "science", route: { tab: "curriculum", subject: "science" } as Route },
          { label: "الإنجليزية", color: "var(--subj-english)", glyph: "Aa", route: { tab: "curriculum", subject: "english" } as Route },
          { label: "الدراسات", color: "var(--subj-social)", icon: "pin", route: { tab: "curriculum", subject: "social" } as Route },
          { label: "البرمجة", color: "var(--subj-tech)", glyph: "</>", route: { tab: "code" } as Route },
        ]).map((c) => (
          <button key={c.label} type="button" aria-label={`فتح ${c.label}`}
            onClick={() => nav(c.route)}
            className="flex min-w-0 flex-col items-center gap-1.5 rounded-3xl px-0.5 py-1 transition hover:-translate-y-0.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 bg-[var(--surface)] text-base font-black min-[400px]:h-14 min-[400px]:w-14 sm:h-[4.5rem] sm:w-[4.5rem] sm:text-2xl"
              style={{ borderColor: c.color, color: c.color, boxShadow: `0 0 18px -4px ${c.color}` }} aria-hidden>
              {c.glyph ? <span dir="ltr">{c.glyph}</span> : <Icon name={c.icon ?? "layers"} size={27} />}
            </span>
            <span className="w-full truncate text-center text-[10px] font-black leading-tight min-[400px]:text-xs sm:text-sm">{c.label}</span>
          </button>
        ))}
      </div>

      {/* ترتيب الطلاب + العد التنازلي */}
      <div className="mt-6 grid gap-3 md:grid-cols-[1.25fr_1fr]">
        <HomeLeaderboard boot={boot} compact />
        <ExamCountdown schedule={boot.examSchedule} />
      </div>

      {/* منظومة مَعْرِفَة العالمية: عالم المعرفة والابتكار والأبطال ومساحة العمل */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          { art: "globe" as ArtKind, title: "عالم المعرفة", hint: "مجالات وماذا لو", route: { tab: "ecosystem", section: "universe" } as Route },
          { art: "lab" as ArtKind, title: "مختبر الابتكار", hint: "فكرتك تبقى مشروع", route: { tab: "ecosystem", section: "lab" } as Route },
          { art: "podium" as ArtKind, title: "الأبطال", hint: "ترتيب الأسبوع والشهر", route: { tab: "ecosystem", section: "champions" } as Route },
          { art: "layers" as ArtKind, title: "مساحة عملي", hint: "نشاطك ومشاريعك", route: { tab: "ecosystem", section: "workspace" } as Route },
        ]).map((c) => (
          <button key={c.title} type="button" aria-label={`افتح ${c.title}`}
            onClick={() => nav(c.route)}
            className="card flex items-center gap-3 !rounded-[1.5rem] p-3.5 text-start transition hover:-translate-y-0.5">
            <SectionArt kind={c.art} className="h-11 w-14 shrink-0 sm:h-14 sm:w-[4.4rem]" />
            <span className="min-w-0">
              <span className="block truncate font-black">{c.title}</span>
              <span className="block truncate text-xs font-bold text-[var(--dim)]">{c.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {/* كارتا سلسلة المذاكرة وشهادة الإتمام */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button"
          aria-label={student ? `سلسلة مذاكرة ${student.streak} يوم متتالي — شوف إنجازاتك` : "المنصة مجانية بالكامل — اعمل حساب"}
          onClick={() => student ? nav({ tab: "more", section: "achievements" }) : requireAuth({ tab: "home" })}
          className="card flex items-center gap-2.5 !rounded-[1.4rem] p-3 text-start transition hover:-translate-y-0.5">
          <SectionArt kind={student ? "flame" : "star"} className="h-10 w-[3.2rem] shrink-0 sm:h-12 sm:w-16" />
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
          <SectionArt kind="award" className="h-10 w-[3.2rem] shrink-0 sm:h-12 sm:w-16" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-black text-[var(--accent-strong)]">شهادة إتمام</span>
            <span className="block truncate text-xs font-bold text-[var(--dim)]">في نهاية كل مسار</span>
          </span>
        </button>
      </div>

      {/* شريط البحث */}
      <button type="button" aria-label="ابحث عن درس أو نموذج أو مهارة"
        onClick={() => nav({ tab: "more", section: "search" })}
        className="card mt-3 flex w-full items-center gap-2 !rounded-[1.4rem] p-1.5 text-start">
        <SectionArt kind="search" className="h-11 w-14 shrink-0" />
        <span className="min-w-0 flex-1 truncate px-1 text-sm font-semibold text-[var(--dim)]">
          ابحث عن درس أو نموذج أو مهارة…
        </span>
        <span className="btn-grad flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" aria-hidden>
          <Icon name="filter" size={21} />
        </span>
      </button>

      {/* أكمل التعلّم */}
      <section aria-label="أكمل التعلّم" className="card mt-7 !rounded-[1.75rem] p-4 sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <h2 className="grad-title text-[1.35rem] font-black">أكمل التعلّم</h2>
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
            style={{ background: "linear-gradient(160deg,#122a6b 0%,#0a1a47 55%,#3d1e05 100%)" }} aria-hidden>
            <span className="absolute start-3 top-2.5 h-6 w-6 rounded-full bg-[var(--accent)]" />
            <span className="absolute -bottom-5 start-0 h-14 w-20 rounded-full bg-[#1b3a8f] opacity-70" />
            <span className="absolute -bottom-7 end-0 h-16 w-24 rounded-full bg-[#ea580c] opacity-50" />
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[var(--accent-strong)] shadow-lg">
              <Icon name="play" size={22} />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-[var(--pink-soft)] px-2.5 py-0.5 text-[11px] font-black text-[#ff8fab]">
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
        <h2 className="grad-title text-[1.35rem] font-black">دورات مميزة</h2>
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
            title: "النحو من الأساسيات", alt: "خط عربي بكلمة لغتي",
          },
        ]).map((c) => {
          const meta = boot.subjects.find((x) => x.id === c.subject);
          return (
            <div key={c.subject} className="card relative overflow-hidden !rounded-[1.75rem] p-0">
              <button type="button" aria-label="المفضلة — محفوظاتك"
                onClick={() => nav({ tab: "more", section: "bookmarks" })}
                className="absolute start-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#ff8fab] shadow">
                <Icon name="heart" size={18} />
              </button>
              <button type="button"
                aria-label={`${c.title} — نماذج ${meta?.name ?? ""} الرسمية`}
                onClick={() => nav({ tab: "models", subject: c.subject })}
                className="block w-full text-start transition hover:-translate-y-0.5">
                <span className="relative block">
                  <img src={c.img} alt={c.alt} className="h-28 w-full object-cover sm:h-40" loading="lazy" />
                  <span className="btn-grad absolute bottom-3 end-3 rounded-full px-2.5 py-1 text-[11px] font-black shadow">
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
                    <span className="h-5 w-5 rounded-full bg-[#122a6b] ring-2 ring-[var(--surface)]" />
                    <span className="h-5 w-5 rounded-full bg-[#ea580c] ring-2 ring-[var(--surface)]" />
                    <span className="h-5 w-5 rounded-full bg-[#2b52b8] ring-2 ring-[var(--surface)]" />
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
            <circle cx="36" cy="36" r="31" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" strokeWidth="7" />
            <circle cx="36" cy="36" r="31" fill="none" stroke="#f97316" strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 31}
              strokeDashoffset={2 * Math.PI * 31 * (1 - (student && d && d.todayTasks > 0 ? d.todayTasksDone / d.todayTasks : 0))} />
          </svg>
          <span className="relative text-base font-black text-[var(--accent-strong)]" dir="ltr">
            {student && d && d.todayTasks > 0 ? Math.round((d.todayTasksDone / d.todayTasks) * 100) : 0}%
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="grad-title text-lg font-black leading-snug">هدفك اليومي</h2>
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
                  ? "text-[var(--accent)]" : "text-[var(--dot-inactive)]"} />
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
        <h2 className="grad-title flex items-center gap-1.5 text-[1.35rem] font-black">
          <Icon name="zap" size={22} className="text-[var(--accent-strong)]" /> تحديات اليوم
        </h2>
        <button type="button" className="flex shrink-0 items-center gap-0.5 text-sm font-black text-[var(--navy-700)]"
          onClick={() => nav({ tab: "challenge" })}>عرض الكل <Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" aria-label="تحدي اليوم — سؤال من النماذج الرسمية"
          onClick={() => document.getElementById("daily-challenge")?.scrollIntoView({ behavior: "smooth" })}
          className="relative overflow-hidden rounded-[1.75rem] bg-[var(--grad-orange)] p-4 text-start text-white shadow-[0_14px_28px_-14px_rgba(249,115,22,0.9)] transition hover:-translate-y-0.5">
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

      <div id="exam-schedule" className="scroll-mt-24" />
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
              ["academy", "book", "Ma3refa Academy", "مهارات دراسة وتفكير وإنجليزية وذكاء اصطناعي بشهادات"],
              ["code", "code", "Code Academy", "٨٩ لغة وتقنية من الصفر ومكان تجربة أكواد بيشتغل ويطلع نتيجة ومدرس AI"],
              ["focus", "target", "وضع التركيز", "جلسات مذاكرة بمؤقّت وهدف واحد"],
            ] as const).map(([tab, art, title, hint]) => (
              <button key={tab} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`فتح ${title}`}
                onClick={() => nav({ tab } as Route)}>
                <SectionArt kind={art} className="h-16 w-20" />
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
          <div className="card subject-accent relative overflow-hidden p-5"
            style={{ "--subj": subjectColor(boot.daily.subject) } as CSSProperties}>
            {dailyResult?.correct && <Celebrate />}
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
    if (isSingleFileMode || !clientId || !buttonRef.current) return;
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

  if (isSingleFileMode) {
    return (
      <p className="mt-4 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-center text-sm font-bold leading-7" role="note">
        تسجيل الدخول بجوجل ما بيشتغلش من ملف HTML المحلي، لكنه شغال من{" "}
        <a href={MA3REFA_LIVE_ORIGIN} target="_blank" rel="noreferrer" className="font-black text-[var(--accent-strong)]">
          موقع مَعْرِفَة
        </a>
        . من الملف ده سجّل باسم المستخدم وكلمة السر تحت، وحسابك وتقدمك هيتحفظوا على السيرفر.
      </p>
    );
  }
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
function HomeLeaderboard({ boot, compact }: { boot: Boot; compact?: boolean }) {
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
      leaderboardOptIn: true, plan: boot.student?.plan ?? "FREE",
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const rows = (board.data?.rows ?? []).slice(0, 10);
  if (compact) {
    const top = rows.slice(0, 3);
    return (
      <section aria-label="ترتيب الطلاب" className="card !rounded-[1.75rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="grad-title flex items-center gap-2 text-lg font-black">
            <SectionArt kind="podium" className="h-12 w-16 shrink-0" />
            ترتيب الطلاب
          </h2>
          <button type="button" className="flex shrink-0 items-center gap-0.5 text-xs font-black text-[var(--accent-strong)]"
            onClick={() => nav({ tab: "more", section: "achievements" })}>
            الأسبوع الحالي <Icon name="chevron" size={14} />
          </button>
        </div>
        <ErrorNote message={error} />
        {board.isPending ? <Spinner label="بنجهّز ترتيب الطلاب…" />
          : top.length === 0 ? (
            <div className="mt-3 rounded-2xl bg-[var(--surface2)] px-4 py-4 text-center">
              <p className="font-black">لسه ما فيش طلبة ظاهرين في الترتيب</p>
              <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
                {boot.student ? "اظهر اسمك وكن أول اسم في الترتيب." : "اعمل حساب مجاني وابدأ اجمع نقاط، واسمك هيظهر هنا."}
              </p>
              {boot.student && board.data && !board.data.optedIn ? (
                <button type="button" className="btn-grad mt-3 rounded-full px-5 py-2.5 font-black"
                  disabled={optIn.isPending} onClick={() => { setError(""); optIn.mutate(); }}>
                  اظهر اسمي في الترتيب
                </button>
              ) : !boot.student ? (
                <button type="button" className="btn-grad mt-3 rounded-full px-5 py-2.5 font-black"
                  onClick={() => requireAuth({ tab: "home" })}>اعمل حساب وابدأ</button>
              ) : null}
            </div>
          ) : (
            <ol className="mt-3 space-y-2">
              {top.map((r) => (
                <li key={r.rank}
                  aria-label={`الترتيب ${r.rank}: ${r.displayName} — ${r.xp} نقطة${r.isMe ? " (ده انت)" : ""}`}
                  className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 ${r.rank === 1
                    ? "border border-[var(--orange-400)]/60 bg-[var(--accent-soft)]"
                    : "bg-[var(--surface2)]"}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${r.rank === 1
                    ? "btn-grad" : "bg-[var(--navy-700)] text-white"}`} aria-hidden>
                    {arNum(r.rank)}
                  </span>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--accent-strong)] ring-2 ring-[var(--accent)]" aria-hidden>
                    <AvatarImg picture={r.picture} avatar={r.avatar} size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-black leading-tight">{r.displayName}{r.isMe ? " (انت)" : ""}</span>
                    <span className="block text-xs font-bold text-[var(--dim)]">مستوى {arNum(r.level)}</span>
                  </span>
                  <span className="shrink-0 text-start">
                    <span className="flex items-center gap-1 font-black text-[var(--accent-strong)]">
                      {r.rank === 1 && <Icon name="medal" size={17} aria-hidden />}
                      {arNum(r.xp)}
                    </span>
                    <span className="block text-[11px] font-bold text-[var(--dim)]">نقطة</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        {boot.student && board.data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[var(--dim)]">
            <span>ترتيبك: <b className="text-[var(--text)]">{board.data.myRank > 0 ? arNum(board.data.myRank) : "—"}</b>
              {board.data.totalStudents > 0 && ` من ${arNum(board.data.totalStudents)} طالب`} — {arNum(board.data.myXp)} نقطة</span>
            {!board.data.optedIn && top.length > 0 && (
              <button type="button" className="font-black text-[var(--accent-strong)]"
                disabled={optIn.isPending} onClick={() => { setError(""); optIn.mutate(); }}>
                اظهر اسمي في الترتيب
              </button>
            )}
          </p>
        )}
      </section>
    );
  }
  return (
    <section aria-label="ترتيب الطلبة">
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <h2 className="grad-title flex items-center gap-1.5 text-[1.35rem] font-black">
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
                      <AvatarImg picture={r.picture} avatar={r.avatar} size={r.rank === 1 ? 40 : 34} />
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
                    <span className="text-[var(--accent-strong)]" aria-hidden><AvatarImg picture={r.picture} avatar={r.avatar} size={26} /></span>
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

/* العد التنازلي المضغوط زي صورة التصميم ٣٠ — الجدول الكامل تحت في الرئيسية. */
function ExamCountdown({ schedule }: { schedule: { date: string; label: string }[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const next = schedule.find((e) => daysUntil(e.date) >= 0);
  const diff = next ? Math.max(0, new Date(`${next.date}T00:00:00`).getTime() - now) : 0;
  const parts: [number, string][] = [
    [Math.floor(diff / 86400000), "يوم"],
    [Math.floor(diff / 3600000) % 24, "ساعة"],
    [Math.floor(diff / 60000) % 60, "دقيقة"],
    [Math.floor(diff / 1000) % 60, "ثانية"],
  ];
  return (
    <section aria-label="العد التنازلي لامتحان نهاية العام"
      className="hero-grad relative overflow-hidden rounded-[1.75rem] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <SectionArt kind="calendar" className="h-14 w-[4.4rem] shrink-0" />
        <div className="min-w-0">
          <h2 className="grad-title text-lg font-black leading-snug">العد التنازلي</h2>
          <p className="truncate text-xs font-bold text-[var(--navy-200)]">
            {next ? `لامتحان ${next.label}` : "لامتحان نهاية العام"}
          </p>
        </div>
      </div>
      {next ? (
        <>
          <div className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2" role="timer"
            aria-label={`باقي على امتحان ${next.label}: ${arNum(parts[0]?.[0] ?? 0)} يوم و${arNum(parts[1]?.[0] ?? 0)} ساعة`}>
            {parts.map(([value, label], i) => (
              <div key={label} className="on-navy-chip rounded-2xl px-1 py-2.5 text-center">
                <p className={`text-xl font-black tabular-nums leading-7 sm:text-2xl ${i === 3 ? "text-[var(--accent)]" : ""}`}>
                  {arNum(value)}
                </p>
                <p className={`text-[11px] font-black ${i === 3 ? "text-[var(--accent)]" : "text-[var(--navy-200)]"}`}>{label}</p>
              </div>
            ))}
          </div>
          <button type="button" aria-label="جدول الامتحانات الكامل"
            onClick={() => document.getElementById("exam-schedule")?.scrollIntoView({ behavior: "smooth" })}
            className="on-navy-chip mt-3 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-black">
            <Icon name="calendar" size={16} />
            {new Intl.DateTimeFormat("ar-EG", { weekday: "long" }).format(new Date(`${next.date}T00:00:00`))} {fmtDate(next.date)}
          </button>
        </>
      ) : (
        <p className="mt-4 font-black">امتحانات الترم الأول خلصت، بالتوفيق في النتيجة.</p>
      )}
    </section>
  );
}
