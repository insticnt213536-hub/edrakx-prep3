import { storage } from "./storage";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, SubTabs, useApp, AvatarImg } from "./lib";
import { Icon } from "./icons";

type Boot = ApiResponse<typeof api, "getBootstrap">;

function NeedLogin({ title, section }: { title: string; section?: string }) {
  const { requireAuth } = useApp();
  return (
    <Empty icon="lock" title={title}
      hint="حسابك مجاني وبيحفظ تقدمك ونقاطك على كل أجهزتك."
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth(section ? { tab: "more", section } : { tab: "home" })}>
        تسجيل الدخول / حساب جديد</button>} />
  );
}

/* ---------- Focus Mode ---------- */
export function FocusMode() {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [goal, setGoal] = useState("");
  const [minutes, setMinutes] = useState(25);
  const [left, setLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const endRef = useRef(0);
  const sessionRef = useRef(0);
  const stats = useQuery({
    queryKey: ["focus", token],
    queryFn: () => api.getFocusStats({ token: token ?? undefined }),
    enabled: !!token,
  });
  const log = useMutation({
    mutationFn: () => api.logFocusSession({
      token: token ?? undefined, sessionId: sessionRef.current,
    }),
    onSuccess: (r) => {
      sessionRef.current = 0;
      setNotice(`جلسة اتسجلت (${arNum(r.creditedMinutes)} دقيقة) وكسبت ${arNum(r.xpEarned)} XP. إجمالي تركيزك ${arNum(r.totalMinutes)} دقيقة.`);
      queryClient.invalidateQueries({ queryKey: ["focus"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });

  useEffect(() => {
    if (!running || left === null) return;
    const t = setInterval(() => {
      const remain = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain === 0) {
        setRunning(false);
        setNotice("خلصت الجلسة، أحسنت. خد استراحة قصيرة وارجع.");
        if (token && sessionRef.current) log.mutate();
      }
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const startSession = useMutation({
    mutationFn: () => api.startFocusSession({
      token: token ?? undefined, goal, minutes,
    }),
    onSuccess: (r) => {
      sessionRef.current = r.sessionId;
      endRef.current = Date.now() + minutes * 60000;
      setLeft(minutes * 60);
      setRunning(true);
      setNotice(""); setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });
  const start = () => {
    if (!token) { requireAuth({ tab: "focus" }); return; }
    startSession.mutate();
  };
  const mm = String(Math.floor((left ?? minutes * 60) / 60)).padStart(2, "0");
  const ss = String((left ?? minutes * 60) % 60).padStart(2, "0");
  const pct = left === null ? 0 : 100 - (left / (minutes * 60)) * 100;

  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="focus" size={28} className="text-[var(--accent-strong)]" /> وضع التركيز
      </h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        جلسة مذاكرة من غير مشتتات: هدف واحد ومؤقّت، وبعدها استراحة. جلستك بتتسجل
        في إحصاءاتك وبتكسب XP.
      </p>
      <div className="hero-grad mt-4 rounded-3xl px-5 py-8 text-center">
        <p className="text-6xl font-black tabular-nums" dir="ltr" role="timer"
          aria-label={`الوقت المتبقي ${mm} دقيقة و${ss} ثانية`}>{mm}:{ss}</p>
        <div className="mx-auto mt-4 max-w-md"><ProgressBar pct={pct} color="var(--accent)" /></div>
        {goal && <p className="mt-3 font-bold">هدف الجلسة: {goal}</p>}
      </div>
      <div className="card mt-4 space-y-3 p-4">
        <div>
          <label className="text-sm font-bold" htmlFor="focus-goal">هدف الجلسة</label>
          <input {...FIELDS.startFocusSession.goal} id="focus-goal" value={goal} onChange={(e) => setGoal(e.target.value)}
            placeholder="مثال: أخلّص درس التيار الكهربي وأحل 5 أسئلة" />
        </div>
        <div>
          <p className="text-sm font-bold" id="focus-len-label">مدة الجلسة</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="focus-len-label">
            {[15, 25, 45, 60, 90].map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m}
                onClick={() => { setMinutes(m); if (!running) setLeft(null); }}
                className={`rounded-full px-4 py-2 font-black ${minutes === m ? "btn-grad" : "chip"}`}>
                {arNum(m)} دقيقة
              </button>
            ))}
          </div>
        </div>
        <ErrorNote message={error} />
        {notice && <p className="rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">{notice}</p>}
        <div className="flex gap-2">
          {!running ? (
            <button type="button" className="btn-grad flex-1 rounded-2xl px-5 py-3.5 text-lg font-black" onClick={start}>
              <span className="flex items-center justify-center gap-2"><Icon name="play" size={20} /> ابدأ التركيز</span>
            </button>
          ) : (
            <>
              <button type="button" className="chip flex-1 rounded-2xl px-5 py-3.5 font-black"
                onClick={() => {
                  setRunning(false);
                  if (token && sessionRef.current) log.mutate();
                  setLeft(null);
                }}>
                <span className="flex items-center justify-center gap-2"><Icon name="pause" size={19} /> إنهاء وتسجيل الجلسة</span>
              </button>
              <button type="button" className="chip rounded-2xl px-4 py-3.5 font-black"
                aria-label="إلغاء الجلسة من غير تسجيل"
                onClick={() => { setRunning(false); setLeft(null); sessionRef.current = 0; }}>
                <Icon name="reset" size={19} />
              </button>
            </>
          )}
        </div>
        <p className="text-xs text-[var(--dim)]">
          بعد الجلسة خد استراحة 5 دقائق: قوم اتحرك واشرب ماء، وبعدين جلسة جديدة بهدف جديد.
        </p>
      </div>
      {stats.data && (
        <>
          <SectionTitle><Icon name="analytics" size={24} className="text-[var(--accent-strong)]" /> إحصاءات تركيزك</SectionTitle>
          <div className="grid grid-cols-3 gap-3">
            {[
              ["timer", `${arNum(stats.data.todayMinutes)} دقيقة`, "تركيز النهاردة"],
              ["flame", `${arNum(stats.data.totalMinutes)} دقيقة`, "إجمالي التركيز"],
              ["check", arNum(stats.data.sessions), "جلسة منتهية"],
            ].map(([icon, value, label]) => (
              <div key={label} className="card p-4 text-center">
                <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name={icon ?? ""} size={26} /></p>
                <p className="mt-1 font-black">{value}</p>
                <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
              </div>
            ))}
          </div>
          {stats.data.recent.length > 0 && (
            <div className="mt-3 space-y-2">
              {stats.data.recent.map((s, i) => (
                <div key={i} className="card flex items-center gap-3 p-3">
                  <span className="text-[var(--accent-strong)]" aria-hidden><Icon name="focus" size={20} /></span>
                  <span className="flex-1 font-bold">{s.goal || "جلسة تركيز"}</span>
                  <span className="font-black">{arNum(s.minutes)} دقيقة</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- الإشعارات ---------- */
export function Notifications() {
  const { token, nav } = useApp();
  const [filter, setFilter] = useState("all");
  const [readIds, setReadIds] = useState<string[]>(() => {
    try { return JSON.parse(storage.getItem("ma3refa-notif-read") ?? "[]") as string[]; }
    catch { return []; }
  });
  const markRead = (ids: string[]) => {
    const next = [...new Set([...readIds, ...ids])].slice(-200);
    setReadIds(next);
    storage.setItem("ma3refa-notif-read", JSON.stringify(next));
  };
  const q = useQuery({
    queryKey: ["notifications", token],
    queryFn: () => api.getNotifications({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token) return <NeedLogin title="سجّل دخولك عشان تشوف إشعاراتك" section="notifications" />;
  const iconFor: Record<string, string> = {
    study: "planner", revision: "flashcards", exam: "hourglass",
    content: "megaphone", weekly: "analytics",
  };
  const labelFor: Record<string, string> = {
    study: "مذاكرة", revision: "مراجعة", exam: "امتحانات",
    content: "محتوى جديد", weekly: "تقرير أسبوعي",
  };
  const goFor: Record<string, () => void> = {
    study: () => nav({ tab: "planner" }),
    revision: () => nav({ tab: "more", section: "revision" }),
    exam: () => nav({ tab: "home" }),
    content: () => nav({ tab: "home" }),
    weekly: () => nav({ tab: "more", section: "analytics" }),
  };
  const items = q.data?.items ?? [];
  const kinds = [...new Set(items.map((n) => n.kind))];
  const shown = filter === "all" ? items : items.filter((n) => n.kind === filter);
  const unread = items.filter((n) => !readIds.includes(String(n.id))).length;
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="bell" size={28} className="text-[var(--accent-strong)]" /> مركز الإشعارات
        {unread > 0 && (
          <span className="badge-count px-2.5 py-0.5 text-xs">{arNum(unread)} جديد</span>
        )}
      </h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        تنبيهات جوه المنصة من مهامك وبطاقاتك وأخطائك وجدول الامتحانات. تحكّم فيها
        من الإعدادات. (إشعارات المتصفح الخارجية مش مفعّلة في النسخة دي.)
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="تصنيف الإشعارات">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}
          className={`rounded-full px-3.5 py-1.5 text-sm font-black ${filter === "all" ? "btn-grad" : "chip"}`}>
          الكل
        </button>
        {kinds.map((k) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-black ${filter === k ? "btn-grad" : "chip"}`}>
            {labelFor[k] ?? k}
          </button>
        ))}
        {unread > 0 && (
          <button type="button" className="chip rounded-full px-3.5 py-1.5 text-sm font-black"
            onClick={() => markRead(items.map((n) => String(n.id)))}>
            علّم الكل كمقروء
          </button>
        )}
      </div>
      {q.isPending ? <Spinner /> : shown.length === 0 ? (
        <Empty icon="bell" title="مفيش إشعارات دلوقتي" hint="كل مهامك وبطاقاتك تمام، كمّل كده." />
      ) : (
        <div className="mt-4 space-y-2">
          {shown.map((n) => {
            const isRead = readIds.includes(String(n.id));
            return (
              <button key={n.id} type="button"
                className={`card flex w-full items-start gap-3 p-4 text-start ${isRead ? "opacity-65" : ""}`}
                aria-label={`${n.title}: ${n.body}`}
                onClick={() => { markRead([String(n.id)]); goFor[n.kind]?.(); }}>
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                  <Icon name={iconFor[n.kind] ?? "bell"} size={22} />
                  {!isRead && <span className="notif-dot absolute -top-0.5 end-0 h-2.5 w-2.5 rounded-full" />}
                </span>
                <span>
                  <span className="block font-black">{n.title}</span>
                  <span className="block text-sm leading-6 text-[var(--dim)]">{n.body}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- مركز المراجعة الذكية ---------- */
export function RevisionCenter({ boot }: { boot: Boot }) {
  const { token, nav } = useApp();
  const cards = useQuery({
    queryKey: ["flashcards", token],
    queryFn: () => api.listFlashcards({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token) return <NeedLogin title="سجّل دخولك عشان تفتح مركز المراجعة" section="revision" />;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  const due = (cards.data?.cards ?? []).filter((c) => c.dueDate <= today).length;
  const d = boot.dashboard;
  const items = [
    { icon: "mistakes", title: "دفتر الأخطاء", hint: d ? `${arNum(d.mistakesOpen)} خطأ مفتوح محتاج مراجعة` : "",
      go: () => nav({ tab: "more", section: "mistakes" }) },
    { icon: "flashcards", title: "بطاقات المراجعة", hint: `${arNum(due)} بطاقة مستحقة النهاردة بالتكرار المتباعد`,
      go: () => nav({ tab: "more", section: "flashcards" }) },
    { icon: "zap", title: "مركز القوانين والتعريفات", hint: "قوانين العلوم والرياضيات في مكان واحد",
      go: () => nav({ tab: "curriculum" }) },
    { icon: "ai", title: "مراجعة ذكية مع Ma3refa AI", hint: "ملخص سريع لأي درس قبل الامتحان",
      go: () => nav({ tab: "ai", preset: "اعمل لي مراجعة سريعة مركزة في: " }) },
    { icon: "models", title: "مراجعة بالنماذج الرسمية", hint: "حل نموذج كامل بوقت الامتحان",
      go: () => nav({ tab: "models" }) },
    { icon: "bookmark", title: "محفوظاتي", hint: "الدروس والفيديوهات اللي حفظتها",
      go: () => nav({ tab: "more", section: "bookmarks" }) },
  ];
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="revision" size={28} className="text-[var(--accent-strong)]" /> المراجعة الذكية
      </h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        مراجعتك مبنية على أدائك الحقيقي: أخطاؤك وبطاقاتك المستحقة أولًا، وبعدها القوانين والنماذج.
      </p>
      {d && (
        <div className="card mt-4 border-s-4 !border-s-[var(--accent)] p-4" role="status">
          <p className="flex items-center gap-2 font-black"><Icon name="target" size={19} className="text-[var(--accent-strong)]" /> أولوية مراجعتك دلوقتي</p>
          <p className="mt-1 text-sm leading-7">{d.recommendation}</p>
        </div>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <button key={it.title} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={it.title} onClick={it.go}>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
              <Icon name={it.icon} size={26} />
            </span>
            <span>
              <span className="block font-black">{it.title}</span>
              <span className="block text-sm text-[var(--dim)]">{it.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- الإنجازات والتقرير الأسبوعي ---------- */
export function Achievements({ boot }: { boot: Boot }) {
  const { token, nav } = useApp();
  const [tab, setTab] = useState("badges");
  const weekly = useQuery({
    queryKey: ["weekly", token],
    queryFn: () => api.weeklyReport({ token: token ?? undefined }),
    enabled: !!token && tab === "weekly",
  });
  const board = useQuery({
    queryKey: ["leaderboard", token],
    queryFn: () => api.getLeaderboard({ token: token ?? undefined }),
    enabled: !!token && (tab === "board" || tab === "penalties"),
  });
  if (!token || !boot.student || !boot.dashboard)
    return <NeedLogin title="سجّل دخولك عشان تشوف إنجازاتك" section="achievements" />;
  const d = boot.dashboard;
  const s = boot.student;
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="trophy" size={28} className="text-[var(--accent-strong)]" /> إنجازاتي
      </h1>
      <div className="hero-grad mt-4 rounded-3xl px-5 py-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl on-navy-chip" aria-hidden>
            <Icon name={s.avatar} size={36} />
          </span>
          <div className="flex-1">
            <p className="text-xl font-black">{s.displayName}</p>
            <p className="text-sm opacity-90">المستوى {arNum(s.level)} — سلسلة {arNum(s.streak)} يوم مذاكرة</p>
          </div>
          <p className="flex items-center gap-1.5 text-2xl font-black"><Icon name="star" size={26} /> {arNum(s.xp)} XP</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
          <span className="rounded-full on-navy-chip px-3 py-1.5">نماذج اتحلت: {arNum(d.modelsSolved)}</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">دروس أكاديمية: {arNum(d.academyDone)}</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">شهادات: {arNum(d.certificates)}</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">تركيز: {arNum(d.focusMinutes)} دقيقة</span>
        </div>
      </div>
      <SubTabs label="أقسام الإنجازات" value={tab} onChange={setTab} tabs={[
        { id: "badges", label: "شاراتي", icon: "medal" },
        { id: "weekly", label: "تقريري الأسبوعي", icon: "analytics" },
        { id: "board", label: "لوحة الأوائل بالنقاط", icon: "trophy" },
        { id: "penalties", label: "سجل خصم الغش", icon: "shield" },
      ]} />
      {tab === "badges" && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {d.badges.map((b) => (
            <div key={b.id} className={`card p-4 text-center ${b.earned ? "" : "opacity-55"}`}>
              <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden>
                <Icon name={b.earned ? b.icon : "lock"} size={40} />
              </p>
              <p className="mt-2 font-black">{b.title}</p>
              <p className="text-xs text-[var(--dim)]">{b.earned ? "اتحققت" : b.hint}</p>
            </div>
          ))}
        </div>
      )}
      {tab === "weekly" && (
        weekly.isPending ? <Spinner label="بنجهّز تقريرك الأسبوعي…" />
        : weekly.data ? (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ["exams", arNum(weekly.data.attempts), "محاولة آخر 7 أيام"],
                ["target", `${arNum(weekly.data.avgScore)}٪`, "متوسط نتائجك"],
                ["trophy", `${arNum(weekly.data.bestScore)}٪`, "أفضل نتيجة"],
                ["check", arNum(weekly.data.tasksDone), "مهمة خلصت"],
                ["focus", `${arNum(weekly.data.focusMinutes)} دقيقة`, "جلسات تركيز"],
                ["star", `${arNum(weekly.data.xp)} XP`, "نقاط كسبتها"],
              ].map(([icon, value, label]) => (
                <div key={label} className="card p-4 text-center">
                  <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name={icon ?? ""} size={26} /></p>
                  <p className="mt-1 text-xl font-black">{value}</p>
                  <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
                </div>
              ))}
            </div>
            <SectionTitle sub="متوسط نتيجتك كل يوم آخر 7 أيام">أيام الأسبوع</SectionTitle>
            <div className="card space-y-2 p-4">
              {weekly.data.byDay.map((day) => (
                <div key={day.date} className="flex items-center gap-3 text-sm">
                  <span className="w-24 font-bold">
                    {new Intl.DateTimeFormat("ar-EG", { weekday: "long" }).format(new Date(`${day.date}T00:00:00`))}
                  </span>
                  <div className="flex-1"><ProgressBar pct={day.avgScore} /></div>
                  <span className="w-20 font-bold">
                    {day.attempts ? `${arNum(day.avgScore)}٪ (${arNum(day.attempts)})` : "راحة"}
                  </span>
                </div>
              ))}
            </div>
            <p className="card mt-3 border-s-4 !border-s-[var(--accent)] p-4 font-bold leading-7">
              {weekly.data.advice}
            </p>
          </div>
        ) : <Empty icon="analytics" title="التقرير مش متاح دلوقتي" hint={errMsg(weekly.error)} />
      )}
      {tab === "board" && (
        <div className="mt-4">
          {board.isPending ? <Spinner label="بنرتّب الأوائل بالنقاط…" />
          : board.data ? (<>
            {board.data.myRank > 0 ? (
              <p className="card border-s-4 !border-s-[var(--accent)] p-4 font-black" role="status">
                ترتيبك {arNum(board.data.myRank)} بنقاط {arNum(board.data.myXp)} XP
              </p>
            ) : (
              <p className="card p-4 text-sm font-bold">
                نقاطك {arNum(board.data.myXp)} XP — فعّل الظهور في لوحة الأوائل من ملفك الشخصي عشان ترتيبك يظهر هنا.
                <button type="button" className="chip ms-2 px-3 py-1.5 font-black"
                  onClick={() => nav({ tab: "more", section: "profile" })}>ملفي الشخصي</button>
              </p>
            )}
            {board.data.rows.length === 0 ? (
              <Empty icon="medal" title="لسه مفيش حد ظاهر في لوحة الأوائل"
                hint="فعّل الظهور من ملفك الشخصي لو عايز تنافس زمايلك — المنافسة اختيارية ومش ضاغطة." />
            ) : (
              <div className="mt-3 space-y-2">
                {board.data.rows.map((row) => (
                  <div key={row.rank}
                    className={`card flex items-center gap-3 p-3 ${row.isMe ? "border-2 !border-[var(--accent)]" : ""}`}>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-full font-black ${
                      row.rank === 1 ? "bg-[var(--accent-light)] text-[var(--on-accent)]"
                      : row.rank === 2 ? "bg-[var(--surface2)] text-[var(--dim)]"
                      : row.rank === 3 ? "bg-[var(--accent-dark)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                      {arNum(row.rank)}
                    </span>
                    <span className="text-[var(--accent-strong)]" aria-hidden><AvatarImg picture={row.picture} avatar={row.avatar} size={28} /></span>
                    <span className="flex-1 font-bold">{row.displayName}{row.isMe ? " (إنت)" : ""}</span>
                    <span className="text-sm text-[var(--dim)]">مستوى {arNum(row.level)}</span>
                    <span className="flex items-center gap-1 font-black text-[var(--accent-strong)]">
                      <Icon name="star" size={16} /> {arNum(row.xp)} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>) : <Empty icon="trophy" title="لوحة الأوائل مش متاحة دلوقتي" hint={errMsg(board.error)} />}
          <button type="button" className="chip mt-4 px-4 py-2 font-bold"
            onClick={() => nav({ tab: "challenge" })}>
            <span className="flex items-center gap-2"><Icon name="challenge" size={18} /> تحدّي صديق على نموذج رسمي</span>
          </button>
        </div>
      )}
      {tab === "penalties" && (
        <div className="mt-4">
          <p className="card border-s-4 !border-s-[var(--bad)] p-4 text-sm font-bold leading-7">
            قواعد النزاهة: فتح الحل النموذجي قبل الإجابة بيخصم ٢٠ نقطة، لصق إجابة جاهزة
            بيخصم ٣٠ نقطة، والحل بسرعة مستحيلة بيخصم ٥٠ نقطة — حتى لو علامة واحدة بس،
            وكل خصم بيظهر هنا بتحذير وسبب وتاريخ.
          </p>
          {board.isPending ? <Spinner />
          : board.data && board.data.penalties.length > 0 ? (<>
            <p className="mt-3 font-black">إجمالي النقاط المخصومة منك: {arNum(board.data.totalDeducted)} XP</p>
            <div className="mt-2 space-y-2">
              {board.data.penalties.map((pen) => (
                <div key={pen.id} className="card flex items-start gap-3 p-4">
                  <span className="text-[var(--bad)]" aria-hidden><Icon name="alert" size={24} /></span>
                  <div className="flex-1">
                    <p className="font-black">
                      {pen.kind === "open_solution" ? "فتح الحل قبل الإجابة"
                        : pen.kind === "paste_answer" ? "لصق إجابة جاهزة"
                        : "حل سريع مستحيل"}
                    </p>
                    <p className="text-sm text-[var(--dim)]">{pen.detail}{pen.context ? ` — ${pen.context}` : ""}</p>
                    <p className="text-xs text-[var(--dim)]">
                      {new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
                        .format(new Date(pen.createdAt))}
                    </p>
                  </div>
                  <span className="font-black text-[var(--bad)]">-{arNum(pen.points)} XP</span>
                </div>
              ))}
            </div>
          </>) : (
            <Empty icon="shield" title="سجل الخصم نضيف"
              hint="مفيش أي خصم نقاط غش عليك. كمّل حل بنفسك وهتفضل كده." />
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- الإعدادات والخصوصية ---------- */
export function SettingsPage({ boot, onSettings }: {
  boot: Boot;
  onSettings: (s: { fontScale: number; lang: string }) => void;
}) {
  const { token, setToken, nav, themeMode, setThemeMode, setTerm } = useApp();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [password, setPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const settings = useQuery({
    queryKey: ["settings", token],
    queryFn: () => api.getSettings({ token: token ?? undefined }),
    enabled: !!token,
  });
  const save = useMutation({
    mutationFn: (v: {
      fontScale: number; lang: "ar" | "en"; term: number;
      notifStudy: boolean; notifExam: boolean; notifWeekly: boolean; notifContent: boolean;
    }) => api.saveSettings({ token: token ?? undefined, ...v }),
    onSuccess: (_r, v) => {
      onSettings({ fontScale: v.fontScale, lang: v.lang });
      setTerm(v.term === 2 ? 2 : 1);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setNotice("اتحفظت إعداداتك.");
    },
    onError: (e) => setError(errMsg(e)),
  });
  const exportData = useMutation({
    mutationFn: () => api.exportMyData({ token: token ?? undefined }),
    onSuccess: (r) => {
      const url = URL.createObjectURL(new Blob([r.json], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = "ma3refa-my-data.json"; a.click();
      URL.revokeObjectURL(url);
      setNotice("اتنزّلت نسخة من بياناتك.");
    },
    onError: (e) => setError(errMsg(e)),
  });
  const deleteAccount = useMutation({
    mutationFn: () => api.deleteMyAccount({ token: token ?? undefined, password }),
    onSuccess: () => { setToken(null); nav({ tab: "home" }); },
    onError: (e) => setError(errMsg(e)),
  });

  if (!token) return <NeedLogin title="سجّل دخولك عشان تفتح الإعدادات" section="settings" />;
  if (settings.isPending) return <Spinner />;
  const s = settings.data ?? {
    fontScale: 100, lang: "ar", term: 1,
    notifStudy: true, notifExam: true, notifWeekly: true, notifContent: true,
  };
  const patch = (p: Partial<typeof s>) => save.mutate({
    fontScale: s.fontScale, lang: (s.lang === "en" ? "en" : "ar"), term: s.term,
    notifStudy: s.notifStudy, notifExam: s.notifExam,
    notifWeekly: s.notifWeekly, notifContent: s.notifContent, ...p,
  } as Parameters<typeof save.mutate>[0]);

  const toggles: [keyof typeof s, string, string][] = [
    ["notifStudy", "تذكير المذاكرة والمراجعة", "مهام مستحقة وبطاقات مراجعة ودفتر أخطاء"],
    ["notifExam", "تذكير الامتحانات القادمة", "أقرب امتحان في جدول الترم الأول"],
    ["notifWeekly", "التقرير الأسبوعي", "ملخص تقدمك كل أسبوع"],
    ["notifContent", "المحتوى والإعلانات الجديدة", "إعلانات إدارة المنصة"],
  ];
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="settings" size={28} className="text-[var(--accent-strong)]" /> الإعدادات
      </h1>
      <ErrorNote message={error} />
      {notice && <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">{notice}</p>}

      <SectionTitle><Icon name="moon" size={24} className="text-[var(--accent-strong)]" /> المظهر</SectionTitle>
      <div className="card p-4">
        <p className="text-sm font-bold" id="theme-label">وضع المنصة — التلقائي بيبدّل حسب وقت اليوم، واختيارك اليدوي بيتحفظ وبيتقدم عليه</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="theme-label">
          {([["auto", "تلقائي حسب الوقت", "sparkles"], ["light", "الوضع النهاري", "sun"], ["dark", "الوضع الليلي", "moon"]] as const).map(([v, label, icon]) => (
            <button key={v} type="button" aria-pressed={themeMode === v}
              onClick={() => setThemeMode(v)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-black ${themeMode === v ? "btn-grad" : "chip"}`}>
              <Icon name={icon} size={18} /> {label}
            </button>
          ))}
        </div>
      </div>

      <SectionTitle><Icon name="type" size={24} className="text-[var(--accent-strong)]" /> الخط واللغة والترم</SectionTitle>
      <div className="card space-y-4 p-4">
        <div>
          <label className="text-sm font-bold" htmlFor="font-scale">
            حجم الخط: {arNum(s.fontScale)}٪
          </label>
          <input id="font-scale" type="range" min={85} max={130} step={5} value={s.fontScale}
            onChange={(e) => patch({ fontScale: Number(e.target.value) })} />
        </div>
        <div>
          <p className="text-sm font-bold" id="lang-label">لغة الواجهة</p>
          <div className="mt-2 flex gap-2" role="group" aria-labelledby="lang-label">
            {([["ar", "العربية (RTL)"], ["en", "English (LTR)"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={s.lang === v}
                onClick={() => patch({ lang: v })}
                className={`rounded-full px-4 py-2 font-black ${s.lang === v ? "btn-grad" : "chip"}`}>{label}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            الإنجليزية بتترجم عناصر الواجهة الرئيسية؛ محتوى المنهج والنماذج يفضل بلغته الأصلية.
          </p>
        </div>
        <div>
          <p className="text-sm font-bold" id="term-label">الترم الحالي — اختيارك بيتحفظ في حسابك ويفضل بعد ما تقفل وتفتح</p>
          <div className="mt-2 flex gap-2" role="group" aria-labelledby="term-label">
            {[1, 2].map((t) => (
              <button key={t} type="button" aria-pressed={s.term === t}
                onClick={() => patch({ term: t })}
                className={`rounded-full px-4 py-2 font-black ${s.term === t ? "btn-grad" : "chip"}`}>
                الترم {t === 1 ? "الأول" : "الثاني"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <SectionTitle><Icon name="bell" size={24} className="text-[var(--accent-strong)]" /> الإشعارات داخل المنصة</SectionTitle>
      <div className="card divide-y divide-[var(--border)]">
        {toggles.map(([key, title, hint]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 p-4">
            <span className="flex-1">
              <span className="block font-black">{title}</span>
              <span className="block text-sm text-[var(--dim)]">{hint}</span>
            </span>
            <input type="checkbox" className="h-6 w-6 accent-[var(--accent-dark)]"
              checked={Boolean(s[key])} aria-label={title}
              onChange={(e) => patch({ [key]: e.target.checked })} />
          </label>
        ))}
      </div>

      <SectionTitle><Icon name="shield" size={24} className="text-[var(--accent-strong)]" /> الخصوصية وحسابك</SectionTitle>
      <div className="card space-y-3 p-4">
        <p className="text-sm leading-7">
          المنصة مجانية بالكامل ومن غير باقات مدفوعة، وبتجمع الحد الأدنى من البيانات:
          اسمك واسم المستخدم وتقدمك الدراسي بس — من غير بريد إلكتروني أو رقم موبايل.
          تسجيل الدخول بجوجل مش مفعّل في النسخة دي لأنه محتاج إعداد OAuth من صاحب المنصة؛
          حسابك الحالي باسم مستخدم وكلمة سر ورمز استرداد.
        </p>
        <button type="button" className="chip w-full rounded-2xl px-5 py-3 font-black"
          disabled={exportData.isPending} onClick={() => exportData.mutate()}>
          <span className="flex items-center justify-center gap-2"><Icon name="download" size={18} /> نزّل نسخة من كل بياناتي</span>
        </button>
        {!confirmDelete ? (
          <button type="button" className="w-full rounded-2xl border-2 border-[var(--bad)] px-5 py-3 font-black text-[var(--bad)]"
            onClick={() => setConfirmDelete(true)}>
            <span className="flex items-center justify-center gap-2"><Icon name="trash" size={18} /> حذف حسابي وكل بياناتي</span>
          </button>
        ) : (
          <div className="space-y-2">
            <label className="text-sm font-bold" htmlFor="delete-password">
              اكتب كلمة سرك لتأكيد الحذف النهائي لحساب {boot.student?.displayName}
            </label>
            <input {...FIELDS.deleteMyAccount.password} id="delete-password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <div className="flex gap-2">
              <button type="button" className="flex-1 btn-danger rounded-2xl px-5 py-3 font-black"
                disabled={deleteAccount.isPending || !password}
                onClick={() => deleteAccount.mutate()}>احذف نهائيًا</button>
              <button type="button" className="chip rounded-2xl px-5 py-3 font-black"
                onClick={() => setConfirmDelete(false)}>إلغاء</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
