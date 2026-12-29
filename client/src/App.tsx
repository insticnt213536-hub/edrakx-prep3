import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// حدود الحقول يفرضها السيرفر بنفس مخططات Zod؛ النسخة المستقلة لا تحتاج خصائص إضافية على المدخلات.
const FIELDS: any = new Proxy({}, { get: () => FIELDS });
import { api, type ApiResponse } from "./api";
import {
  arNum, Ctx, daysUntil, Empty, ErrorNote, errMsg, fmtDate,
  ProgressBar, SectionTitle, Spinner, useApp, type Route,
} from "./lib";
import { ModelList, ModelsHome, ModelSolver } from "./Models";
import { CurriculumHome, LessonView, SubjectCurriculum } from "./Curriculum";
import { AiHome, ExamsHome } from "./Ai";
import {
  Admin, Analytics, Bookmarks, Flashcards, Library, Mistakes,
  Planner, Profile, SmartSearch,
} from "./More";

type Boot = ApiResponse<typeof api, "getBootstrap">;


const NAV: { tab: Route["tab"]; label: string; icon: string }[] = [
  { tab: "home", label: "الرئيسية", icon: "🏠" },
  { tab: "models", label: "النماذج", icon: "📋" },
  { tab: "curriculum", label: "المنهج", icon: "📚" },
  { tab: "ai", label: "Edrak AI", icon: "🧠" },
  { tab: "exams", label: "امتحانات", icon: "📝" },
  { tab: "planner", label: "المخطط", icon: "🗓" },
  { tab: "more", label: "المزيد", icon: "☰" },
];

export function App() {
  const [token, setTokenState] = useState<string | null>(
    () => localStorage.getItem("edrakx-token"));
  const [route, setRoute] = useState<Route>({ tab: "home" });
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<Route | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (localStorage.getItem("edrakx-theme") as "light" | "dark") ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  const queryClient = useQueryClient();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("edrakx-theme", theme);
  }, [theme]);

  const setToken = (t: string | null) => {
    if (t) localStorage.setItem("edrakx-token", t);
    else localStorage.removeItem("edrakx-token");
    setTokenState(t);
    queryClient.invalidateQueries();
  };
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
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
            <button type="button" className="flex items-center gap-2 text-start"
              aria-label="EdrakX Prep3 — الرئيسية" onClick={() => nav({ tab: "home" })}>
              <span className="btn-grad flex h-10 w-10 items-center justify-center rounded-2xl text-xl font-black" aria-hidden>X</span>
              <span className="leading-tight">
                <span className="block font-black" dir="ltr">EdrakX <span className="text-[var(--accent)]">Prep3</span></span>
                <span className="block text-[11px] font-bold text-[var(--dim)]">افهم — اتدرّب — اختبر — اتفوّق</span>
              </span>
            </button>
            <nav className="ms-auto hidden items-center gap-1 lg:flex" aria-label="التنقل الرئيسي">
              {NAV.map((n) => (
                <button key={n.tab} type="button" aria-current={route.tab === n.tab ? "page" : undefined}
                  onClick={() => nav({ tab: n.tab } as Route)}
                  className={`rounded-full px-3.5 py-2 text-sm font-bold ${route.tab === n.tab ? "btn-grad" : "hover:bg-[var(--surface2)]"}`}>
                  {n.icon} {n.label}
                </button>
              ))}
            </nav>
            <div className="ms-auto flex items-center gap-2 lg:ms-0">
              <button type="button" className="chip flex h-10 w-10 items-center justify-center rounded-full text-lg"
                aria-label={theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                {theme === "dark" ? "☀️" : "🌙"}
              </button>
              {boot.data?.student ? (
                <button type="button" className="chip flex items-center gap-2 rounded-full px-3 py-2 text-sm font-black"
                  aria-label="ملفي الشخصي"
                  onClick={() => nav({ tab: "more", section: "profile" })}>
                  <span aria-hidden>{boot.data.student.avatar}</span>
                  <span className="hidden sm:inline">{boot.data.student.displayName}</span>
                  <span className="text-[var(--accent)]">⭐ {arNum(boot.data.student.xp)}</span>
                </button>
              ) : (
                <button type="button" className="btn-grad rounded-full px-4 py-2 text-sm font-black"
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
              <Empty icon="⚠️" title="المنصة مش متاحة دلوقتي" hint={errMsg(boot.error)}
                action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
                  onClick={() => boot.refetch()}>جرّب تاني</button>} />
            ) : (
              <Page boot={boot.data} route={route} />
            )}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur lg:hidden"
          aria-label="التنقل السفلي">
          <div className="grid grid-cols-7">
            {NAV.map((n) => (
              <button key={n.tab} type="button" aria-current={route.tab === n.tab ? "page" : undefined}
                aria-label={n.label}
                onClick={() => nav({ tab: n.tab } as Route)}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold ${
                  route.tab === n.tab ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                <span className="text-xl leading-none" aria-hidden>{n.icon}</span>
                {n.label}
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

function Page({ boot, route }: { boot: Boot; route: Route }) {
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
    case "planner": return <Planner boot={boot} />;
    case "more": return <MoreMenu boot={boot} section={route.section} />;
  }
}

function MoreMenu({ boot, section }: { boot: Boot; section?: string }) {
  const { nav } = useApp();
  if (section === "analytics") return <Analytics boot={boot} />;
  if (section === "library") return <Library />;
  if (section === "mistakes") return <Mistakes />;
  if (section === "flashcards") return <Flashcards />;
  if (section === "bookmarks") return <Bookmarks />;
  if (section === "search") return <SmartSearch boot={boot} />;
  if (section === "profile") return <Profile boot={boot} />;
  if (section === "admin") return boot.isOwner ? <><AdminLogout /><Admin /></> : <AdminLogin />;
  const items: [string, string, string, string][] = [
    ["analytics", "📊", "تحليلاتي", "مستواك في المواد وشاراتك ولوحة الصدارة"],
    ["mistakes", "📕", "دفتر الأخطاء", "كل غلطاتك متجمعة للمراجعة"],
    ["flashcards", "🃏", "بطاقات المراجعة", "تكرار متباعد يثبّت المعلومة"],
    ["library", "📚", "المكتبة الذكية", "ملفاتك وملاحظاتك وكتب الوزارة"],
    ["bookmarks", "🔖", "المحفوظات", "الدروس اللي حفظتها"],
    ["search", "🔎", "البحث الذكي", "دوّر في المنصة والويب"],
    ["profile", "👤", "ملفي الشخصي", "بياناتك وأفاتارك ونقاطك"],
  ];
  items.push(["admin", "🛠", "لوحة تحكم الإدارة", boot.isOwner ? "إعلانات ودروس وإحصاءات المنصة" : "دخول الإدارة باسم المستخدم وكلمة السر"]);
  return (
    <div>
      <h1 className="text-2xl font-black">المزيد</h1>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(([id, icon, title, hint]) => (
          <button key={id} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={title}
            onClick={() => nav({ tab: "more", section: id })}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-2xl" aria-hidden>{icon}</span>
            <span>
              <span className="block font-black">{title}</span>
              <span className="block text-sm text-[var(--dim)]">{hint}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-[var(--dim)]">
        EdrakX Prep3 — منصة مجانية لطلاب الصف الثالث الإعدادي في مصر، ٢٠٢٦/٢٠٢٧.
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
  const nextExam = boot.examSchedule.find((e) => daysUntil(e.date) >= 0);

  return (
    <div>
      <section className="hero-grad overflow-hidden rounded-3xl px-5 py-7 sm:px-8">
        <p className="text-sm font-bold opacity-90">
          {student ? `أهلًا يا ${student.displayName} 👋` : "أهلًا بيك في EdrakX Prep3 👋"}
        </p>
        <h1 className="mt-1 max-w-2xl text-3xl font-black leading-snug sm:text-4xl">
          افهم — اتدرّب — اختبر — اتفوّق
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 opacity-95 sm:text-base">
          منصة مجانية بالكامل لثالثة إعدادي: النماذج الاسترشادية الرسمية كلها مكتوبة نصيًا
          ({arNum(boot.totals.models)} نموذجًا و{arNum(boot.totals.questions)} سؤال بالحلول والتصحيح الفوري)،
          منهج الترم الأول درس درس (والترم الثاني هيتضاف بترتيب كتابه أول ما يصدر رسميًا)، ومدرس ذكاء اصطناعي يشرح ويحل معاك.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="rounded-2xl bg-white px-5 py-3 font-black text-[#0b2a63]"
            onClick={() => nav({ tab: "models" })}>
            📋 حل النماذج الرسمية
          </button>
          <button type="button" className="rounded-2xl bg-white/18 px-5 py-3 font-black text-white"
            onClick={() => nav({ tab: "ai" })}>
            🧠 اسأل Edrak AI
          </button>
          {!student && (
            <button type="button" className="rounded-2xl bg-cyan-300 px-5 py-3 font-black text-[#06324a]"
              onClick={() => requireAuth({ tab: "home" })}>
              اعمل حساب مجاني
            </button>
          )}
        </div>
        {nextExam && (
          <p className="mt-4 text-sm font-bold opacity-95">
            ⏳ أول امتحان: {nextExam.label} — {fmtDate(nextExam.date)}
            {daysUntil(nextExam.date) > 0 && <> (باقي {arNum(daysUntil(nextExam.date))} يوم)</>}
          </p>
        )}
      </section>

      {boot.announcements.length > 0 && (
        <div className="mt-4 space-y-2">
          {boot.announcements.map((a) => (
            <div key={a.id} className="card border-s-4 !border-s-[var(--accent2)] p-4" role="status">
              <p className="font-black">📣 {a.title}</p>
              {a.body && <p className="mt-1 text-sm leading-7">{a.body}</p>}
            </div>
          ))}
        </div>
      )}

      {student && d && (
        <>
          <SectionTitle>تقدمك الحقيقي</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["⭐", `${arNum(student.xp)} XP`, `مستوى ${arNum(student.level)}`],
              ["🔥", `${arNum(student.streak)} يوم`, "سلسلة المذاكرة"],
              ["📋", `${arNum(d.modelsSolved)} نموذج`, "من النماذج الرسمية"],
              ["📚", `${arNum(d.lessonsDone)}/${arNum(d.lessonsTotal)} درس`, "من منهج الترم الأول"],
            ].map(([icon, value, label]) => (
              <div key={label} className="card p-4 text-center">
                <p className="text-3xl" aria-hidden>{icon}</p>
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
                onClick={() => nav({ tab: "more", section: "analytics" })}>شوف تحليلاتك ←</button>
            </div>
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
            🌟 تحدي اليوم
          </SectionTitle>
          <div className="card p-5">
            {boot.daily.done && !dailyResult ? (
              <p className="font-black text-[var(--good)]">
                خلّصت تحدي النهاردة ✓ ارجع بكرة لتحدي جديد، أو حل نموذج كامل دلوقتي.
              </p>
            ) : (
              <>
                <p dir="auto" className="whitespace-pre-wrap font-bold leading-8">{boot.daily.text}</p>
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
                        <span dir="auto">{opt}</span>
                        {dailyResult && i === dailyResult.correctIndex ? " ✓" : ""}
                      </button>
                    );
                  })}
                </div>
                <ErrorNote message={dailyError} />
                {dailyResult ? (
                  <p className="mt-3 font-black" role="status">
                    {dailyResult.correct
                      ? `صح! 🎉 كسبت ${arNum(dailyResult.xpEarned)} نقطة XP`
                      : `مش دي الإجابة. الصح: ${dailyResult.answer}`}
                  </p>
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

      <SectionTitle sub="١٥ نموذجًا لكل مادة أساسية و١٠ لغير المضافة — بالحلول والتصحيح الفوري">
        📋 النماذج الاسترشادية الرسمية
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {boot.subjects.map((s) => (
          <button key={s.id} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
            aria-label={`نماذج ${s.name}`}
            onClick={() => nav({ tab: "models", subject: s.id })}>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl"
              style={{ background: `${s.color}22` }} aria-hidden>{s.icon}</span>
            <p className="mt-2 font-black leading-tight">{s.name}</p>
            <p className="mt-1 text-xs font-bold text-[var(--dim)]">
              {arNum(s.models)} نموذجًا — {arNum(s.questions)} سؤال
            </p>
          </button>
        ))}
      </div>

      <SectionTitle>كل اللي تحتاجه في مكان واحد</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["curriculum", "📚", "المنهج درس درس", "وحدات ودروس الترم الأول بترتيب كتاب الوزارة، مع شرح وملخص وبطاقات لكل درس."],
          ["ai", "🧠", "Edrak AI", "مدرس يشرح بالمصرية، يحل المسائل بالصور خطوة بخطوة، ويحلل نقاط ضعفك."],
          ["exams", "📝", "مركز الامتحانات", "امتحانات بمؤقّت على النماذج الرسمية وامتحانات تدريبية مولّدة لأي درس."],
          ["planner", "🗓", "مخطط المذاكرة", "خطة ذكية على حسب وقتك، وعدّاد لامتحانات يناير، ومؤقّت تركيز."],
          ["more", "📊", "تحليلات وشارات", "مستواك في كل مادة، دفتر أخطاء، بطاقات مراجعة، ونقاط ومستويات."],
          ["more", "📚", "المكتبة الذكية", "ملفاتك وملاحظاتك وكتب الوزارة الرسمية ومركز القوانين."],
        ] as [Route["tab"], string, string, string][]).map(([tab, icon, title, hint]) => (
          <button key={title} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
            aria-label={title} onClick={() => nav({ tab } as Route)}>
            <p className="text-3xl" aria-hidden>{icon}</p>
            <p className="mt-2 font-black">{title}</p>
            <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{hint}</p>
          </button>
        ))}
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
  const [avatar, setAvatar] = useState("🦉");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const register = useMutation({
    mutationFn: () => api.register({ displayName: displayName.trim(), username: username.trim(), password, avatar }),
    onSuccess: (r) => {
      setToken(r.token);
      setNotice(`أهلًا بيك في EdrakX Prep3 🎉 رمز استرداد حسابك: ${r.recoveryCode} — اكتبه في مكان آمن، هو طريقتك الوحيدة لاسترجاع كلمة السر.`);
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
    onSuccess: () => { setNotice("اتغيرت كلمة السر ✓ سجّل دخولك بيها دلوقتي."); setMode("login"); },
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
            aria-label="إغلاق" onClick={onClose}>✕</button>
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">
          الحساب بيحفظ تقدمك ونقاطك ودفتر أخطائك وخطتك. مش بنطلب غير اسم واسم مستخدم وكلمة سر.
        </p>

        {notice ? (
          <div className="mt-4">
            <p className="rounded-2xl bg-[var(--surface2)] px-4 py-4 font-bold leading-8" role="status">{notice}</p>
            <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black" onClick={onDone}>
              يلا نبدأ 🚀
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
                    {["🦉", "🦁", "🐬", "🚀", "⭐", "🎓", "🦅", "🔥"].map((a) => (
                      <button key={a} type="button" aria-pressed={avatar === a} aria-label={`أفاتار ${a}`}
                        onClick={() => setAvatar(a)}
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl text-xl ${avatar === a ? "btn-grad" : "chip"}`}>
                        {a}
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


function AdminLogin() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-black">🛠 دخول الإدارة</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        اسم المستخدم وكلمة السر اللي اتظبطوا في متغيرات Railway
        (ADMIN_USERNAME وADMIN_PASSWORD).
      </p>
      <form className="card mt-4 space-y-3 p-5" onSubmit={async (e) => {
        e.preventDefault(); setError(""); setBusy(true);
        try {
          const res = await fetch("/api/admin-login", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: username.trim(), password }),
          });
          const data = await res.json().catch(() => ({})) as { token?: string; error?: string };
          if (!res.ok || !data.token) throw new Error(data.error || "بيانات الدخول غلط.");
          localStorage.setItem("edrakx-admin-token", data.token);
          await queryClient.invalidateQueries();
        } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
      }}>
        <div>
          <label className="text-sm font-bold" htmlFor="admin-username">اسم مستخدم الإدارة</label>
          <input id="admin-username" value={username} onChange={(e) => setUsername(e.target.value)}
            autoComplete="username" dir="ltr" className="text-left" required />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="admin-password">كلمة سر الإدارة</label>
          <input id="admin-password" type="password" value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        <ErrorNote message={error} />
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={busy}>
          دخول لوحة التحكم
        </button>
      </form>
    </div>
  );
}

function AdminLogout() {
  const queryClient = useQueryClient();
  return (
    <div className="mb-3 flex justify-end">
      <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
        onClick={async () => {
          localStorage.removeItem("edrakx-admin-token");
          await queryClient.invalidateQueries();
        }}>
        خروج من الإدارة
      </button>
    </div>
  );
}
