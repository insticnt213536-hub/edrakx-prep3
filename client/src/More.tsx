import { storage } from "./storage";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./api";
import { PdfViewer } from "./PdfViewer";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, type ApiResponse } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import {
  arNum, Empty, ErrorNote, errMsg, fmtDate, ProgressBar,
  SectionTitle, Spinner, SubTabs, todayStr, useApp, MathText } from "./lib";
import { ACADEMY, CODE_TRACKS } from "./catalog";
import { AVATARS, Icon } from "./icons";
import { KnowledgePassport } from "./Universe";

type Boot = ApiResponse<typeof api, "getBootstrap">;

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
}

/* ---------------- المخطط ---------------- */
export function Planner({ boot }: { boot: Boot }) {
  const { token, requireAuth } = useApp();
  const invalidate = useInvalidate();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState(todayStr());
  const [error, setError] = useState("");
  const [hours, setHours] = useState(3);
  const [days, setDays] = useState(7);
  const [focus, setFocus] = useState("");
  const [planSummary, setPlanSummary] = useState("");
  const [tab, setTab] = useState("tasks");

  const tasks = useQuery({
    queryKey: ["tasks", token],
    queryFn: () => api.listTasks({ token: token ?? undefined }),
    enabled: !!token,
  });
  const add = useMutation({
    mutationFn: () => api.addTask({ token: token ?? undefined, title: title.trim(), subject, date }),
    onSuccess: () => { setTitle(""); invalidate("tasks", "bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const toggle = useMutation({
    mutationFn: (v: { id: number; done: boolean }) => api.toggleTask({ token: token ?? undefined, ...v }),
    onSuccess: () => invalidate("tasks", "bootstrap"),
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteTask({ token: token ?? undefined, id }),
    onSuccess: () => invalidate("tasks", "bootstrap"),
    onError: (e) => setError(errMsg(e)),
  });
  const aiPlan = useMutation({
    mutationFn: () => api.aiPlan({ token: token ?? undefined, hoursPerDay: hours, days, focus }),
    onSuccess: (r) => { setPlanSummary(r.summary); invalidate("tasks", "bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });

  if (!token)
    return <Empty icon="planner" title="سجّل دخولك عشان تستخدم مخطط المذاكرة"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "planner" })}>تسجيل الدخول</button>} />;

  const list = tasks.data?.tasks ?? [];
  const overdue = list.filter((t) => !t.done && t.date < todayStr());
  const byDate = new Map<string, typeof list>();
  for (const t of list) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);

  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="planner" size={28} className="text-[var(--accent-strong)]" /> مخطط المذاكرة</h1>
      <SubTabs label="أقسام مخطط المذاكرة" value={tab} onChange={setTab} tabs={[
        { id: "tasks", label: "مهامي", icon: "planner" },
        { id: "plan", label: "خطة ذكية", icon: "bot" },
        { id: "timer", label: "مؤقّت التركيز", icon: "target" },
      ]} />
      {tab === "plan" && (<>
      <SectionTitle sub="Ma3refa AI هيعمل لك خطة على حسب الدروس اللي لسه ما خلصتهاش">
        <Icon name="bot" size={24} className="text-[var(--accent-strong)]" /> خطة ذكية
      </SectionTitle>
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-bold" htmlFor="plan-hours">ساعات مذاكرة في اليوم</label>
            <input {...FIELDS.aiPlan.hoursPerDay} id="plan-hours" value={hours}
              onChange={(e) => setHours(Number(e.target.value))} />
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="plan-days">عدد أيام الخطة</label>
            <input {...FIELDS.aiPlan.days} id="plan-days" value={days}
              onChange={(e) => setDays(Number(e.target.value))} />
          </div>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="plan-focus">تركيز خاص (اختياري)</label>
          <input {...FIELDS.aiPlan.focus} id="plan-focus" value={focus} onChange={(e) => setFocus(e.target.value)}
            placeholder="مثال: ضعيف في الرياضيات وعايز أركز عليها" />
        </div>
        <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          disabled={aiPlan.isPending} onClick={() => aiPlan.mutate()}>
          {aiPlan.isPending ? "بيبني الخطة…" : "ابنِ لي خطة مذاكرة"}
        </button>
        {planSummary && <p className="prose-ai rounded-xl bg-[var(--surface2)] px-4 py-3 text-sm">{planSummary}</p>}
      </div>
      </>)}

      {tab === "tasks" && (<>
      <SectionTitle><Icon name="plus" size={24} className="text-[var(--accent-strong)]" /> مهمة جديدة</SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) { setError("اكتب عنوان المهمة."); return; }
        add.mutate();
      }}>
        <div>
          <label className="text-sm font-bold" htmlFor="task-title">المهمة</label>
          <input {...FIELDS.addTask.title} id="task-title" value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: حل النموذج ٣ علوم + مراجعة الغلطات" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-bold" htmlFor="task-subject">المادة</label>
            <select id="task-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">عام</option>
              {boot.subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="task-date">التاريخ</label>
            <input id="task-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={add.isPending}>
          ضيف المهمة
        </button>
      </form>
      <ErrorNote message={error} />

      {overdue.length > 0 && (
        <p className="mt-4 rounded-xl border border-[var(--bad)] px-4 py-3 text-sm font-bold text-[var(--bad)]">
          عندك {arNum(overdue.length)} مهمة متأخرة — خلّصها أو عدّل خطتك، ومتخليهاش تتراكم
        </p>
      )}

      <SectionTitle>مهامي</SectionTitle>
      {tasks.isPending ? <Spinner />
        : list.length === 0 ? <Empty icon="planner" title="مفيش مهام لسه" hint="ضيف أول مهمة أو خلّي Ma3refa AI يعمل لك خطة." />
        : (
          <div className="space-y-5">
            {[...byDate.entries()].map(([d, items]) => (
              <div key={d}>
                <h3 className="mb-2 font-black">
                  {d === todayStr() ? "النهاردة" : fmtDate(d)}
                  <span className="ms-2 text-sm font-bold text-[var(--dim)]">
                    ({arNum(items.filter((t) => t.done).length)}/{arNum(items.length)})
                  </span>
                </h3>
                <div className="space-y-2">
                  {items.map((t) => (
                    <div key={t.id} className="card flex items-center gap-3 p-3">
                      <input type="checkbox" checked={t.done} className="h-6 w-6 shrink-0 accent-[var(--accent-dark)]"
                        aria-label={`إكمال مهمة ${t.title}`}
                        onChange={(e) => toggle.mutate({ id: t.id, done: e.target.checked })} />
                      <div className="flex-1">
                        <p className={`font-bold leading-tight ${t.done ? "text-[var(--dim)] line-through" : ""}`}>{t.title}</p>
                        {t.subject && <p className="text-xs text-[var(--dim)]">{t.subject}</p>}
                      </div>
                      <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
                        aria-label={`حذف مهمة ${t.title}`} onClick={() => del.mutate(t.id)}>حذف</button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

      </>)}
      {tab === "timer" && <FocusTimer />}
    </div>
  );
}

function FocusTimer() {
  const [minutes, setMinutes] = useState(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { setRunning(false); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [running]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div>
      <SectionTitle sub="ركّز في جلسة واحدة، وبعدها خد بريك قصير"><Icon name="target" size={24} className="text-[var(--accent-strong)]" /> مؤقّت التركيز</SectionTitle>
      <div className="card p-5 text-center">
        <p className="text-6xl font-black tabular-nums" aria-label={`الوقت المتبقي ${mm}:${ss}`}>{mm}:{ss}</p>
        {left === 0 && <p className="mt-2 font-black text-[var(--good)]">خلصت الجلسة! خد بريك ٥ دقايق</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {[15, 25, 45, 60].map((m) => (
            <button key={m} type="button" aria-pressed={minutes === m}
              className={`rounded-full px-4 py-2 font-bold ${minutes === m ? "btn-grad" : "chip"}`}
              onClick={() => { setMinutes(m); setLeft(m * 60); setRunning(false); }}>
              {arNum(m)} دقيقة
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" className="btn-grad rounded-2xl px-6 py-3 font-black"
            onClick={() => { if (left === 0) setLeft(minutes * 60); setRunning((r) => !r); }}>
            {running ? "إيقاف مؤقت" : "ابدأ التركيز"}
          </button>
          <button type="button" className="chip rounded-2xl px-6 py-3 font-black"
            onClick={() => { setRunning(false); setLeft(minutes * 60); }}>
            من الأول
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- التحليلات ---------------- */
export function Analytics({ boot }: { boot: Boot }) {
  const { token, requireAuth } = useApp();
  const [tab, setTab] = useState("stats");
  const attempts = useQuery({
    queryKey: ["attempts", token],
    queryFn: () => api.getAttempts({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token || !boot.student || !boot.dashboard)
    return <Empty icon="analytics" title="سجّل دخولك عشان تشوف تحليلاتك"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "analytics" })}>تسجيل الدخول</button>} />;
  const d = boot.dashboard;
  const list = attempts.data?.attempts ?? [];
  const chartData = [...list].reverse().slice(-15).map((a, i) => ({
    name: `${i + 1}`, score: a.scorePct,
  }));
  const weakest = [...d.subjectProgress].sort((a, b) => a.avgScore - b.avgScore)[0];
  const strongest = [...d.subjectProgress].sort((a, b) => b.avgScore - a.avgScore)[0];
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="analytics" size={28} className="text-[var(--accent-strong)]" /> تحليلاتي</h1>
      <SubTabs label="أقسام التحليلات" value={tab} onChange={setTab} tabs={[
        { id: "stats", label: "مستواي", icon: "analytics" },
        { id: "badges", label: "شاراتي ولوحة الصدارة", icon: "trophy" },
      ]} />
      {tab === "stats" && (<>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["star", "نقاط XP", arNum(boot.student.xp)],
          ["medal", "المستوى", arNum(boot.student.level)],
          ["flame", "سلسلة الأيام", `${arNum(boot.student.streak)} يوم`],
          ["models", "نماذج اتحلت", arNum(d.modelsSolved)],
          ["curriculum", "دروس خلصت", `${arNum(d.lessonsDone)}/${arNum(d.lessonsTotal)}`],
          ["exams", "محاولات", arNum(d.attemptsCount)],
          ["mistakes", "أخطاء مفتوحة", arNum(d.mistakesOpen)],
          ["check", "مهام النهاردة", `${arNum(d.todayTasksDone)}/${arNum(d.todayTasks)}`],
        ].map(([icon, label, value]) => (
          <div key={label} className="card p-4 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs font-bold text-[var(--dim)]">
              <Icon name={icon ?? ""} size={16} className="text-[var(--accent-strong)]" /> {label}
            </p>
            <p className="mt-1 text-2xl font-black">{value}</p>
          </div>
        ))}
      </div>

      {d.subjectProgress.length > 0 && (
        <>
          <SectionTitle sub="متوسط نتائجك في كل مادة من محاولاتك الفعلية">مستواك في المواد</SectionTitle>
          <div className="card p-4">
            <div dir="ltr" style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.subjectProgress.map((s) => ({ name: s.name, score: s.avgScore }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--dim)" }} interval={0} angle={-18} textAnchor="end" height={60} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--dim)" }} />
                  <Tooltip formatter={(v: number) => [`${v}٪`, "المتوسط"]} cursor={{ fill: "var(--accent-soft)" }} contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--accent)", borderRadius: 12, color: "var(--tooltip-text)", fontWeight: 800 }} labelStyle={{ color: "var(--orange-300)" }} />
                  <Bar dataKey="score" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {strongest && <p className="mt-2 flex items-center gap-2 font-bold"><Icon name="trophy" size={18} className="text-[var(--accent-strong)]" /> أقوى مادة: {strongest.name} ({arNum(strongest.avgScore)}٪)</p>}
            {weakest && weakest.subject !== strongest?.subject && (
              <p className="flex items-center gap-2 font-bold"><Icon name="target" size={18} className="text-[var(--accent-strong)]" /> محتاجة تركيز: {weakest.name} ({arNum(weakest.avgScore)}٪) — راجع دفتر أخطائك فيها وحل نماذج أكتر.</p>
            )}
          </div>
        </>
      )}

      {chartData.length > 1 && (
        <>
          <SectionTitle sub="نتائج آخر محاولاتك بالترتيب">تطورك عبر الوقت</SectionTitle>
          <div className="card p-4">
            <div dir="ltr" style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--dim)" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--dim)" }} />
                  <Tooltip formatter={(v: number) => [`${v}٪`, "النتيجة"]} cursor={{ fill: "var(--accent-soft)" }} contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--accent)", borderRadius: 12, color: "var(--tooltip-text)", fontWeight: 800 }} labelStyle={{ color: "var(--orange-300)" }} />
                  <Bar dataKey="score" fill="var(--orange-600)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      </>)}
      {tab === "badges" && (<>
      <SectionTitle><Icon name="trophy" size={24} className="text-[var(--accent-strong)]" /> شاراتي</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {d.badges.map((b) => (
          <div key={b.id} className={`card p-4 text-center ${b.earned ? "" : "opacity-55"}`}>
            <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name={b.earned ? b.icon : "lock"} size={40} /></p>
            <p className="mt-2 font-black">{b.title}</p>
            <p className="text-xs text-[var(--dim)]">{b.earned ? "اتحققت" : b.hint}</p>
          </div>
        ))}
      </div>

      <SectionTitle sub="الطلاب اللي اختاروا يظهروا هنا بنفسهم"><Icon name="medal" size={24} className="text-[var(--accent-strong)]" /> لوحة الصدارة</SectionTitle>
      {boot.leaderboard.length === 0 ? (
        <Empty icon="medal" title="لسه مفيش حد ظاهر في لوحة الصدارة"
          hint="فعّل الظهور من ملفك الشخصي لو عايز تنافس زمايلك." />
      ) : (
        <div className="space-y-2">
          {boot.leaderboard.map((s, i) => (
            <div key={i} className="card flex items-center gap-3 p-3">
              <span className="w-8 text-center text-xl font-black">{arNum(i + 1)}</span>
              <span className="text-[var(--accent-strong)]" aria-hidden><Icon name={s.avatar} size={24} /></span>
              <span className="flex-1 font-bold">{s.displayName}</span>
              <span className="text-sm text-[var(--dim)]">مستوى {arNum(s.level)}</span>
              <span className="font-black text-[var(--accent-strong)]">{arNum(s.xp)} XP</span>
            </div>
          ))}
        </div>
      )}
      </>)}
    </div>
  );
}

/* ---------------- المكتبة والملاحظات ---------------- */
export function Library() {
  const { token, requireAuth } = useApp();
  const invalidate = useInvalidate();
  const [error, setError] = useState("");
  const [openFile, setOpenFile] = useState<{ name: string; url: string; mime: string } | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("files");
  const fileRef = useRef<HTMLInputElement>(null);

  const files = useQuery({
    queryKey: ["files", token],
    queryFn: () => api.listFiles({ token: token ?? undefined }),
    enabled: !!token,
  });
  const notes = useQuery({
    queryKey: ["notes", token],
    queryFn: () => api.listNotes({ token: token ?? undefined }),
    enabled: !!token,
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return api.uploadFile({
        token: token ?? undefined, name: file.name, mime: mimeType, dataBase64,
      });
    },
    onSuccess: () => invalidate("files"),
    onError: (e) => setError(errMsg(e)),
  });
  const delFile = useMutation({
    mutationFn: (id: number) => api.deleteFile({ token: token ?? undefined, id }),
    onSuccess: () => invalidate("files"),
    onError: (e) => setError(errMsg(e)),
  });
  const saveNote = useMutation({
    mutationFn: () => api.saveNote({ token: token ?? undefined, title: noteTitle.trim(), body: noteBody }),
    onSuccess: () => { setNoteTitle(""); setNoteBody(""); invalidate("notes"); },
    onError: (e) => setError(errMsg(e)),
  });
  const delNote = useMutation({
    mutationFn: (id: number) => api.deleteNote({ token: token ?? undefined, id }),
    onSuccess: () => invalidate("notes"),
    onError: (e) => setError(errMsg(e)),
  });

  const filteredNotes = (notes.data?.notes ?? []).filter((n) =>
    !search || n.title.includes(search) || n.body.includes(search));

  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="library" size={28} className="text-[var(--accent-strong)]" /> المكتبة الذكية</h1>
      <SubTabs label="أقسام المكتبة" value={tab} onChange={setTab} tabs={[
        { id: "files", label: "ملفاتي", icon: "folder" },
        { id: "notes", label: "ملاحظاتي", icon: "revision" },
        { id: "offline", label: "دون اتصال", icon: "offline" },
      ]} />
      {tab === "files" && (<>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <a href="https://moe.gov.eg/ar/prep3" target="_blank" rel="noreferrer" className="card block p-4">
          <p className="flex items-center gap-2 font-black"><Icon name="landmark" size={20} className="text-[var(--accent-strong)]" /> موقع وزارة التربية والتعليم — الصف الثالث الإعدادي</p>
          <p className="mt-1 text-sm text-[var(--dim)]">النماذج الاسترشادية والإعلانات الرسمية من مصدرها.</p>
        </a>
        <a href="https://ellibrary.moe.gov.eg" target="_blank" rel="noreferrer" className="card block p-4">
          <p className="flex items-center gap-2 font-black"><Icon name="book" size={20} className="text-[var(--accent-strong)]" /> المكتبة الإلكترونية للوزارة</p>
          <p className="mt-1 text-sm text-[var(--dim)]">كتب الطالب الرسمية بصيغة PDF من الوزارة.</p>
        </a>
      </div>

      <SectionTitle sub="ارفع ملخصاتك وملفاتك (PDF أو صور، لحد ١٠ ميجا) وافتحها هنا">
        <Icon name="folder" size={24} className="text-[var(--accent-strong)]" /> ملفاتي
      </SectionTitle>
      {!token ? (
        <Empty icon="lock" title="سجّل دخولك عشان ترفع ملفاتك"
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={() => requireAuth({ tab: "more", section: "library" })}>تسجيل الدخول</button>} />
      ) : (
        <>
          <input ref={fileRef} type="file" accept="application/pdf,image/*" className="hidden"
            aria-label="اختيار ملف للرفع"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
            disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
            {upload.isPending ? "بيرفع…" : "ارفع ملف للمكتبة"}
          </button>
          <div className="mt-3 space-y-2">
            {(files.data?.files ?? []).map((f) => (
              <div key={f.id} className="card flex items-center gap-3 p-3">
                <span className="text-[var(--accent-strong)]" aria-hidden><Icon name={f.mime === "application/pdf" ? "mistakes" : "image"} size={26} /></span>
                <div className="flex-1">
                  <p className="font-bold leading-tight">{f.name}</p>
                  <p className="text-xs text-[var(--dim)]">{arNum(Math.round(f.size / 1024))} كيلوبايت</p>
                </div>
                <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
                  aria-label={`فتح ملف ${f.name}`}
                  onClick={() => setOpenFile(f)}>افتح</button>
                <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
                  aria-label={`حذف ملف ${f.name}`} onClick={() => delFile.mutate(f.id)}>حذف</button>
              </div>
            ))}
            {files.data && files.data.files.length === 0 && (
              <Empty icon="folder" title="مفيش ملفات لسه" hint="ارفع ملخصاتك أو صور مذاكرتك وهتلاقيها هنا دايمًا." />
            )}
          </div>
          {openFile && (
            <div className="card mt-4 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="font-black">{openFile.name}</p>
                <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
                  onClick={() => setOpenFile(null)}>اقفل</button>
              </div>
              {openFile.mime === "application/pdf" ? (
                <PdfViewer src={openFile.url} ariaLabel={`عارض ملف ${openFile.name}`}
                  labels={{
                    loading: "بيحمّل الملف…", loadError: "ما قدرناش نعرض الملف ده.",
                    pageError: "الصفحة دي ما اتعرضتش.",
                    previousPage: "الصفحة اللي قبلها", nextPage: "الصفحة اللي بعدها",
                    pageIndicator: (p: number, t: number) => `صفحة ${p} من ${t}`,
                    navigationAriaLabel: "التنقل بين صفحات الملف",
                    pageAriaLabel: (p: number, t: number) => `صفحة ${p} من ${t} في الملف`,
                  }} />
              ) : openFile.mime.startsWith("image/") ? (
                <img src={openFile.url} alt={openFile.name} className="w-full rounded-xl" />
              ) : (
                <a href={openFile.url} target="_blank" rel="noreferrer"
                  className="btn-grad inline-block rounded-xl px-5 py-2.5 font-black">افتح الملف</a>
              )}
            </div>
          )}
        </>
      )}

      </>)}
      {tab === "notes" && (<>
      <SectionTitle><Icon name="revision" size={24} className="text-[var(--accent-strong)]" /> ملاحظاتي</SectionTitle>
      {token && (
        <form className="card space-y-3 p-4" onSubmit={(e) => {
          e.preventDefault();
          if (!noteTitle.trim()) { setError("اكتب عنوان الملاحظة."); return; }
          saveNote.mutate();
        }}>
          <div>
            <label className="text-sm font-bold" htmlFor="note-title">عنوان الملاحظة</label>
            <input {...FIELDS.saveNote.title} id="note-title" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="مثال: أهم تواريخ الدراسات" />
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="note-body">الملاحظة</label>
            <textarea {...FIELDS.saveNote.body} id="note-body" rows={4} value={noteBody} onChange={(e) => setNoteBody(e.target.value)}
              placeholder="اكتب ملخصك أو النقاط المهمة هنا…" />
          </div>
          <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={saveNote.isPending}>
            احفظ الملاحظة
          </button>
        </form>
      )}
      <ErrorNote message={error} />
      {token && (
        <>
          <div className="mt-4">
            <label className="text-sm font-bold" htmlFor="note-search">دوّر في ملاحظاتي</label>
            <input id="note-search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="كلمة من العنوان أو النص…" />
          </div>
          <div className="mt-3 space-y-2">
            {filteredNotes.map((n) => (
              <div key={n.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-black">{n.title}</p>
                  <button type="button" className="chip px-3 py-1 text-sm font-bold"
                    aria-label={`حذف ملاحظة ${n.title}`} onClick={() => delNote.mutate(n.id)}>حذف</button>
                </div>
                {n.body && <p className="prose-ai mt-1 text-sm">{n.body}</p>}
              </div>
            ))}
            {notes.data && filteredNotes.length === 0 && (
              <Empty icon="revision" title="مفيش ملاحظات" hint="اكتب أول ملخص أو نقطة مهمة واحفظها هنا." />
            )}
          </div>
        </>
      )}
      </>)}
      {tab === "offline" && <OfflineLibrary />}
    </div>
  );
}

function OfflineLibrary() {
  const [items, setItems] = useState<{ key: string; subjectName: string; lessonTitle: string; text: string }[]>(() => {
    const out: { key: string; subjectName: string; lessonTitle: string; text: string }[] = [];
    for (const k of storage.keys()) {
      if (!k.startsWith("edrakx-offline-")) continue;
      try {
        const v = JSON.parse(storage.getItem(k) ?? "{}") as
          { subjectName?: string; lessonTitle?: string; text?: string };
        out.push({ key: k, subjectName: v.subjectName ?? "", lessonTitle: v.lessonTitle ?? k, text: v.text ?? "" });
      } catch { /* تجاهل */ }
    }
    return out;
  });
  return (
    <div className="mt-4">
      <p className="text-sm leading-7 text-[var(--dim)]">
        الدروس اللي حفظتها بزر «احفظ دون اتصال» من صفحة الدرس بتتخزن على جهازك وتتقرأ
        من غير إنترنت. ملفاتك وملاحظاتك في المكتبة محفوظة في حسابك وتتزامن لما ترجع أونلاين.
      </p>
      {items.length === 0 ? (
        <Empty icon="offline" title="مفيش محتوى محفوظ دون اتصال"
          hint="افتح أي درس واضغط «احفظ دون اتصال» وهتلاقيه هنا." />
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((it) => (
            <article key={it.key} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-black">{it.lessonTitle}</p>
                  <p className="text-xs text-[var(--dim)]">{it.subjectName}</p>
                </div>
                <button type="button" className="chip px-3 py-1 text-sm font-bold"
                  aria-label={`حذف ${it.lessonTitle} من دون اتصال`}
                  onClick={() => {
                    storage.removeItem(it.key);
                    setItems(items.filter((x) => x.key !== it.key));
                  }}>حذف</button>
              </div>
              {it.text
                ? <div className="prose-ai mt-2 text-sm">{it.text}</div>
                : <p className="mt-2 text-sm text-[var(--dim)]">اتحفظ عنوان الدرس؛ افتحه أونلاين مرة واطلب الشرح ثم احفظه تاني عشان النص يتخزن.</p>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- دفتر الأخطاء + البطاقات + المحفوظات ---------------- */
export function Mistakes() {
  const { token, requireAuth, nav } = useApp();
  const [tab, setTab] = useState("open");
  const invalidate = useInvalidate();
  const mistakes = useQuery({
    queryKey: ["mistakes", token],
    queryFn: () => api.listMistakes({ token: token ?? undefined }),
    enabled: !!token,
  });
  const resolve = useMutation({
    mutationFn: (v: { id: number; resolved: boolean }) =>
      api.resolveMistake({ token: token ?? undefined, ...v }),
    onSuccess: () => invalidate("mistakes", "bootstrap"),
    onError: () => {},
  });
  if (!token)
    return <Empty icon="mistakes" title="سجّل دخولك عشان تشوف دفتر أخطائك"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "mistakes" })}>تسجيل الدخول</button>} />;
  const list = mistakes.data?.mistakes ?? [];
  const open = list.filter((m) => !m.resolved);
  const done = list.filter((m) => m.resolved);
  const render = (m: (typeof list)[number]) => (
    <div key={m.id} className={`card p-4 ${m.resolved ? "opacity-60" : ""}`}>
      <p className="whitespace-pre-wrap font-bold leading-7"><MathText text={m.question} /></p>
      {m.myAnswer && <p className="mt-2 text-sm"><span className="font-black text-[var(--bad)]">إجابتك: </span>{m.myAnswer}</p>}
      <p className="mt-1 whitespace-pre-wrap text-sm leading-7">
        <span className="font-black text-[var(--good)]">الصح: </span>{m.correctAnswer}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
          aria-label={m.resolved ? "إعادة فتح الخطأ" : "تعليم الخطأ كتم فهمه"}
          onClick={() => resolve.mutate({ id: m.id, resolved: !m.resolved })}>
          {m.resolved ? "رجّعه للمراجعة" : "فهمته"}
        </button>
        <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
          onClick={() => nav({ tab: "ai", preset: `اشرح لي السؤال ده وليه إجابتي غلط: ${m.question.slice(0, 300)}` })}>
          اشرحه لي بـ AI
        </button>
      </div>
    </div>
  );
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="mistakes" size={28} className="text-[var(--accent-strong)]" /> دفتر الأخطاء</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        كل غلطة في النماذج والامتحانات بتتسجل هنا تلقائيًا عشان تراجعها وما تتكررش.
      </p>
      {mistakes.isPending ? <Spinner />
        : list.length === 0 ? (
          <Empty icon="sparkles" title="دفتر أخطائك فاضي"
            hint="حل نموذجًا استرشاديًا، وأي غلطة هتتسجل هنا لوحدها."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => nav({ tab: "models" })}>حل نموذج دلوقتي</button>} />
        ) : (
          <>
            <SubTabs label="أقسام دفتر الأخطاء" value={tab} onChange={setTab} tabs={[
              { id: "open", label: `محتاجة مراجعة (${arNum(open.length)})`, icon: "mistakes" },
              { id: "done", label: `فهمتها (${arNum(done.length)})`, icon: "check" },
            ]} />
            {tab === "open" ? (
              open.length === 0
                ? <div className="mt-5"><Empty icon="sparkles" title="مفيش أخطاء محتاجة مراجعة" hint="كل غلطاتك فهمتها، كمل كده يا بطل." /></div>
                : <div className="mt-5 space-y-3">{open.map(render)}</div>
            ) : (
              done.length === 0
                ? <div className="mt-5"><Empty icon="check" title="لسه ما علّمتش على غلطة إنك فهمتها" hint="راجع غلطاتك ودوس «فهمته» وهتتنقل هنا." /></div>
                : <div className="mt-5 space-y-3">{done.map(render)}</div>
            )}
          </>
        )}
    </div>
  );
}

export function Flashcards() {
  const { token, requireAuth } = useApp();
  const [tab, setTab] = useState("review");
  const invalidate = useInvalidate();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [error, setError] = useState("");
  const cards = useQuery({
    queryKey: ["flashcards", token],
    queryFn: () => api.listFlashcards({ token: token ?? undefined }),
    enabled: !!token,
  });
  const review = useMutation({
    mutationFn: (v: { id: number; knew: boolean }) =>
      api.reviewFlashcard({ token: token ?? undefined, ...v }),
    onSuccess: () => { setFlipped(false); setIndex((i) => i + 1); invalidate("flashcards", "bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const add = useMutation({
    mutationFn: () => api.addFlashcards({
      token: token ?? undefined, cards: [{ front: front.trim(), back: back.trim() }],
    }),
    onSuccess: () => { setFront(""); setBack(""); invalidate("flashcards"); },
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteFlashcard({ token: token ?? undefined, id }),
    onSuccess: () => invalidate("flashcards"),
    onError: (e) => setError(errMsg(e)),
  });
  if (!token)
    return <Empty icon="flashcards" title="سجّل دخولك عشان تستخدم بطاقات المراجعة"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "flashcards" })}>تسجيل الدخول</button>} />;
  const due = (cards.data?.cards ?? []).filter((c) => c.dueDate <= todayStr());
  const card = due[index % Math.max(due.length, 1)];
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="flashcards" size={28} className="text-[var(--accent-strong)]" /> بطاقات المراجعة</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        تكرار متباعد: اللي تعرفه بيبعد ميعاده، واللي تنساه بيرجع بكرة.
        عندك {arNum(cards.data?.cards.length ?? 0)} بطاقة، منها {arNum(due.length)} مستحقة النهاردة.
      </p>
      <SubTabs label="أقسام بطاقات المراجعة" value={tab} onChange={setTab} tabs={[
        { id: "review", label: "مراجعة النهاردة", icon: "flashcards" },
        { id: "add", label: "بطاقة جديدة", icon: "plus" },
        { id: "all", label: "كل بطاقاتي", icon: "folder" },
      ]} />
      {tab === "review" && (<>
      {cards.isPending ? <Spinner />
        : !card ? (
          <div className="mt-5">
            <Empty icon="sparkles" title="خلّصت بطاقات النهاردة"
              hint="اعمل بطاقات جديدة من أي درس في المنهج، أو ضيف بطاقة بنفسك من تاب «بطاقة جديدة»." />
          </div>
        ) : (
          <div className="mt-5">
            <button type="button" className="card block w-full p-8 text-center"
              aria-label={flipped ? "إخفاء الإجابة" : "إظهار إجابة البطاقة"}
              onClick={() => setFlipped((f) => !f)}>
              <p className="text-xs font-black text-[var(--accent-strong)]">
                {card.subject || "مراجعة"} — {flipped ? "الإجابة" : "السؤال (دوس عشان تشوف الإجابة)"}
              </p>
              <p className="prose-ai mt-3 text-xl font-black">
                {flipped ? card.back : card.front}
              </p>
            </button>
            {flipped && (
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn-grad flex-1 rounded-2xl px-4 py-3 font-black"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: card.id, knew: true })}>
                  عرفتها
                </button>
                <button type="button" className="chip flex-1 rounded-2xl px-4 py-3 font-black"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: card.id, knew: false })}>
                  نسيتها، رجّعها
                </button>
              </div>
            )}
          </div>
        )}
      </>)}
      <ErrorNote message={error} />
      {tab === "add" && (<>
      <SectionTitle><Icon name="plus" size={24} className="text-[var(--accent-strong)]" /> بطاقة جديدة</SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => {
        e.preventDefault();
        if (!front.trim() || !back.trim()) { setError("اكتب وش البطاقة وضهرها."); return; }
        add.mutate();
      }}>
        <div>
          <label className="text-sm font-bold" htmlFor="card-front">وش البطاقة (السؤال)</label>
          <input {...FIELDS.addFlashcards.cards.front} id="card-front" value={front} onChange={(e) => setFront(e.target.value)}
            placeholder="مثال: ما قانون أوم؟" />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="card-back">ضهر البطاقة (الإجابة)</label>
          <input {...FIELDS.addFlashcards.cards.back} id="card-back" value={back} onChange={(e) => setBack(e.target.value)}
            placeholder="شدة التيار = فرق الجهد ÷ المقاومة" />
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={add.isPending}>
          ضيف البطاقة
        </button>
      </form>
      </>)}
      {tab === "all" && (
        (cards.data?.cards.length ?? 0) === 0 ? (
          <div className="mt-5"><Empty icon="flashcards" title="مفيش بطاقات لسه" hint="ضيف أول بطاقة من تاب «بطاقة جديدة»." /></div>
        ) : (
        <>
          <SectionTitle>كل بطاقاتي</SectionTitle>
          <div className="space-y-2">
            {cards.data?.cards.map((c) => (
              <div key={c.id} className="card flex items-center gap-3 p-3">
                <div className="flex-1">
                  <p className="font-bold leading-tight">{c.front}</p>
                  <p className="text-xs text-[var(--dim)]">
                    {c.subject} — المراجعة الجاية: {c.dueDate <= todayStr() ? "النهاردة" : fmtDate(c.dueDate)}
                  </p>
                </div>
                <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
                  aria-label={`حذف بطاقة ${c.front}`} onClick={() => del.mutate(c.id)}>حذف</button>
              </div>
            ))}
          </div>
        </>
        )
      )}
    </div>
  );
}

export function Bookmarks() {
  const { token, requireAuth, nav } = useApp();
  const bookmarks = useQuery({
    queryKey: ["bookmarks", token],
    queryFn: () => api.listBookmarks({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token)
    return <Empty icon="bookmark" title="سجّل دخولك عشان تشوف محفوظاتك"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "bookmarks" })}>تسجيل الدخول</button>} />;
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="bookmark" size={28} className="text-[var(--accent-strong)]" /> المحفوظات</h1>
      {bookmarks.isPending ? <Spinner />
        : (bookmarks.data?.bookmarks.length ?? 0) === 0 ? (
          <Empty icon="bookmark" title="مفيش حاجة محفوظة لسه"
            hint="افتح أي درس في المنهج ودوس «احفظ الدرس» وهتلاقيه هنا."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => nav({ tab: "curriculum" })}>تصفح المنهج</button>} />
        ) : (
          <div className="mt-4 space-y-2">
            {bookmarks.data?.bookmarks.map((b) => (
              <div key={b.id} className="card flex items-center gap-2 p-4 font-bold"><Icon name="bookmark" size={19} className="text-[var(--accent-strong)]" /> {b.title}</div>
            ))}
          </div>
        )}
    </div>
  );
}

/* ---------------- البحث الذكي ---------------- */
export function SmartSearch({ boot: _boot }: { boot: Boot }) {
  const { nav } = useApp();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const search = useMutation({
    mutationFn: (q: string) => api.smartSearch({ query: q }),
    onError: (e) => setError(errMsg(e)),
  });
  const internal = useMutation({
    mutationFn: (q: string) => api.internalSearch({ query: q }),
    onError: (e) => setError(errMsg(e)),
  });
  const catalogHits = query.trim().length >= 2
    ? [...ACADEMY.filter((c) => c.title.includes(query.trim()) || c.cat.includes(query.trim()))
        .map((c) => ({ kind: "academy" as const, key: c.key, title: c.title, hint: `كورس أكاديمية — ${c.cat}` })),
       ...CODE_TRACKS.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase()) || t.use.includes(query.trim()))
        .map((t) => ({ kind: "code" as const, key: t.key, title: `مسار ${t.name}`, hint: t.use }))]
    : [];
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="search" size={28} className="text-[var(--accent-strong)]" /> البحث الذكي</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        دوّر في مواد المنصة، أو في الويب عن شرح ومراجع لمنهج ثالثة إعدادي بروابط مصادرها.
      </p>
      <form className="mt-4 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (query.trim().length < 2) { setError("اكتب كلمة البحث الأول."); return; }
        setError(""); internal.mutate(query.trim()); search.mutate(query.trim());
      }}>
        <input {...FIELDS.smartSearch.query} value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="كلمة البحث" placeholder="مثال: قانون أوم، الثورة العرابية، اسم الفاعل…" />
        <button type="submit" className="btn-grad shrink-0 rounded-2xl px-5 py-3 font-black"
          disabled={search.isPending}>دوّر</button>
      </form>
      <ErrorNote message={error} />
      {(internal.data || catalogHits.length > 0) && (
        <>
          <SectionTitle>في المنصة</SectionTitle>
          <div className="space-y-2">
            {internal.data?.subjects.map((s) => (
              <button key={s.id} type="button" className="card block w-full p-4 text-start font-bold"
                onClick={() => nav({ tab: "models", subject: s.id })}>
                <span className="flex items-center gap-2"><Icon name="models" size={19} className="text-[var(--accent-strong)]" /> نماذج {s.name} الاسترشادية ({arNum(s.models)} نموذجًا)</span>
              </button>
            ))}
            {internal.data?.lessons.map((l) => (
              <button key={l.lessonKey} type="button" className="card block w-full p-4 text-start"
                onClick={() => nav({
                  tab: "curriculum", subject: l.subjectId, lessonKey: l.lessonKey,
                  lessonTitle: l.lessonTitle, subjectName: l.subjectName,
                })}>
                <span className="flex items-center gap-2 font-bold"><Icon name="curriculum" size={19} className="text-[var(--accent-strong)]" /> {l.lessonTitle}</span>
                <span className="text-sm text-[var(--dim)]">درس في {l.subjectName} — الترم الأول</span>
              </button>
            ))}
            {internal.data?.formulas.map((f, i) => (
              <div key={i} className="card p-4">
                <p className="flex items-center gap-2 font-bold"><Icon name="zap" size={19} className="text-[var(--accent-strong)]" /> {f.name}</p>
                <p className="text-sm text-[var(--dim)]">{f.subject}: <span dir="auto">{f.formula}</span></p>
              </div>
            ))}
            {catalogHits.map((h) => (
              <button key={`${h.kind}-${h.key}`} type="button" className="card block w-full p-4 text-start"
                onClick={() => nav(h.kind === "academy"
                  ? { tab: "academy", course: h.key }
                  : { tab: "code", track: h.key })}>
                <span className="flex items-center gap-2 font-bold">
                  <Icon name={h.kind === "academy" ? "academy" : "code"} size={19} className="text-[var(--accent-strong)]" /> {h.title}
                </span>
                <span className="text-sm text-[var(--dim)]">{h.hint}</span>
              </button>
            ))}
            {internal.data && !internal.data.lessons.length && !internal.data.subjects.length
              && !internal.data.formulas.length && !catalogHits.length && (
              <Empty icon="search" title="مفيش نتائج جوه المنصة" hint="شوف نتائج الويب تحت أو جرّب كلمة تانية." />
            )}
          </div>
        </>
      )}
      {search.isPending && <Spinner label="بندوّر…" />}
      {search.data && (
        <>
          <SectionTitle>نتائج من الويب</SectionTitle>
          {search.data.results.length === 0
            ? <Empty icon="search" title="مفيش نتائج" hint="جرّب كلمات تانية." />
            : (
              <div className="space-y-2">
                {search.data.results.map((r) => (
                  <a key={r.url} href={r.url} target="_blank" rel="noreferrer"
                    className="card block p-4 transition hover:-translate-y-0.5">
                    <p className="font-bold leading-7">{r.title}</p>
                    <p className="mt-1 text-xs text-[var(--dim)]">{r.source}</p>
                    {r.snippet && <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{r.snippet}</p>}
                  </a>
                ))}
              </div>
            )}
        </>
      )}
    </div>
  );
}

/* ---------------- الملف الشخصي ---------------- */

export function Profile({ boot }: { boot: Boot }) {
  const { token, setToken, nav } = useApp();
  const invalidate = useInvalidate();
  const student = boot.student;
  const [displayName, setDisplayName] = useState(student?.displayName ?? "");
  const [avatar, setAvatar] = useState(student?.avatar ?? "bird");
  const [year, setYear] = useState(student?.academicYear ?? "2026/2027");
  const [optIn, setOptIn] = useState(student?.leaderboardOptIn ?? false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => api.updateProfile({
      token: token ?? undefined, displayName: displayName.trim(),
      avatar, academicYear: year, leaderboardOptIn: optIn, plan: student?.plan ?? "FREE",
    }),
    onSuccess: () => { setSaved(true); invalidate("bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const [picError, setPicError] = useState("");
  const uploadPic = useMutation({
    mutationFn: (image: { dataBase64: string; mimeType: string }) =>
      api.setProfilePicture({ token: token ?? undefined, image }),
    onSuccess: () => { setPicError(""); invalidate("bootstrap"); },
    onError: (e) => setPicError(errMsg(e)),
  });
  const removePic = useMutation({
    mutationFn: () => api.removeProfilePicture({ token: token ?? undefined }),
    onSuccess: () => invalidate("bootstrap"),
    onError: (e) => setPicError(errMsg(e)),
  });
  const onPickPicture = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPicError("الملف ده مش صورة. اختار صورة من جهازك (JPG أو PNG أو WebP).");
      return;
    }
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      uploadPic.mutate({ dataBase64: dataUrl.split(",")[1] ?? "", mimeType: "image/jpeg" });
    } catch {
      setPicError("مش قادر أقرأ الصورة دي. جرّب صورة تانية بصيغة JPG أو PNG.");
    }
  };
  const logout = useMutation({
    mutationFn: () => api.logout({ token: token ?? undefined }),
    onSuccess: () => { setToken(null); invalidate("bootstrap"); nav({ tab: "home" }); },
    onError: () => { setToken(null); nav({ tab: "home" }); },
  });
  if (!student) return <Empty icon="user" title="مش مسجل دخول" />;
  const nextLevelXp = Math.pow(student.level, 2) * 100;
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6 text-center">
        {student.picture ? (
          <img src={student.picture} alt={`صورة ${student.displayName} من حساب جوجل`}
            className="mx-auto h-20 w-20 rounded-full object-cover ring-4 ring-[var(--accent)]" referrerPolicy="no-referrer" />
        ) : (
          <p className="flex justify-center" aria-hidden><Icon name={student.avatar} size={64} /></p>
        )}
        <h1 className="mt-2 text-2xl font-black">{student.displayName}</h1>
        <p className="text-sm opacity-90">@{student.username} — ثالثة إعدادي {student.academicYear}</p>
        {student.email && (
          <p className="mt-1 text-sm font-bold opacity-90" dir="ltr">{student.email}</p>
        )}
        <div className="mx-auto mt-4 max-w-sm">
          <div className="flex justify-between text-xs font-bold">
            <span>مستوى {arNum(student.level)}</span>
            <span>{arNum(student.xp)} / {arNum(nextLevelXp)} XP</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--navy-600)]">
            <div className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${Math.min(100, (student.xp / nextLevelXp) * 100)}%` }} />
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold"><Icon name="flame" size={17} /> سلسلة مذاكرة: {arNum(student.streak)} يوم</p>
        </div>
      </div>

      <KnowledgePassport />

      <SectionTitle>تعديل بياناتي</SectionTitle>
      <form className="card space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <label className="text-sm font-bold" htmlFor="profile-name">الاسم اللي يظهر</label>
          <input {...FIELDS.updateProfile.displayName} id="profile-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <p className="text-sm font-bold" id="picture-label">صورة البروفايل</p>
          <p className="mt-1 text-xs leading-5 text-[var(--dim)]">
            اختار صورة من جهازك، هتتصغر تلقائيًا وتتحفظ مع حسابك على السيرفر
            وتظهر في حسابك والترتيب والتحديات والأصدقاء، حتى من جهاز تاني.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label htmlFor="profile-picture" className="chip cursor-pointer px-4 py-2 text-sm font-black text-[var(--accent-strong)]">
              <span className="flex items-center gap-1.5">
                <Icon name="camera" size={17} />
                {uploadPic.isPending ? "بيرفع الصورة…" : student.picture ? "غيّر صورتي" : "اختار صورة من جهازي"}
              </span>
            </label>
            <input id="profile-picture" type="file" accept="image/*" className="sr-only"
              aria-labelledby="picture-label"
              onChange={(e) => { void onPickPicture(e.target.files?.[0]); e.target.value = ""; }} />
            {student.picture && (
              <button type="button" className="chip px-4 py-2 text-sm font-black text-[var(--bad)]"
                disabled={removePic.isPending} onClick={() => removePic.mutate()}>
                شيل الصورة وارجع للافتراضية
              </button>
            )}
          </div>
          <ErrorNote message={picError} />
        </div>
        <div>
          <p className="text-sm font-bold" id="avatar-label">الأفاتار الافتراضي</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="avatar-label">
            {AVATARS.map((a) => (
              <button key={a} type="button" aria-pressed={avatar === a} aria-label="اختيار أفاتار"
                onClick={() => setAvatar(a)}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${avatar === a ? "btn-grad" : "chip"}`}>
                <Icon name={a} size={24} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="profile-year">السنة الدراسية</label>
          <select id="profile-year" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="2026/2027">٢٠٢٦/٢٠٢٧</option>
            <option value="2027/2028">٢٠٢٧/٢٠٢٨</option>
          </select>
        </div>
        <label className="flex cursor-pointer items-center gap-3 font-bold">
          <input type="checkbox" checked={optIn} className="h-6 w-6 accent-[var(--accent-dark)]"
            onChange={(e) => setOptIn(e.target.checked)} />
          اظهر اسمي ونقاطي في لوحة الصدارة
        </label>
        <ErrorNote message={error} />
        {saved && <p className="font-bold text-[var(--good)]" role="status">اتحفظت بياناتك</p>}
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={save.isPending}>
          احفظ التعديلات
        </button>
      </form>

      <button type="button" className="chip mt-4 w-full rounded-2xl px-5 py-3 font-black text-[var(--bad)]"
        onClick={() => logout.mutate()}>
        تسجيل الخروج
      </button>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">
        جلستك محفوظة على الجهاز ده، هتفتح المنصة مسجل على طول لحد ما تدوس تسجيل الخروج.
      </p>
      <p className="mt-3 text-center text-xs text-[var(--dim)]">
        مَعْرِفَة | MA3REFA مجاني بالكامل لطلاب ثالثة إعدادي — افهم، اتدرّب، اختبر، اتفوّق.
      </p>
    </div>
  );
}

/* ---------------- الإدارة ----------------
   اللوحة مقفولة بباسورد: أول مرة صاحب المنصة يعمل الباسورد، وبعدها
   كل مرة يفتح اللوحة يكتبه. جلسة الإدارة في ذاكرة الصفحة بس — الخروج
   من اللوحة أو قفلها أو انتهاء ساعتين يرجّع شاشة الباسورد. */
type AdminSession = { adminToken: string; expiresAt: number };

function AdminPasswordGate({ configured, lockedUntil, onUnlock }: {
  configured: boolean;
  lockedUntil: number;
  onUnlock: (session: AdminSession) => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const submit = useMutation({
    mutationFn: async () => configured
      ? await api.adminUnlock({ password })
      : await api.adminSetupPassword({ password, confirmPassword, setupCode }),
    onSuccess: (session) => { setPassword(""); setConfirmPassword(""); onUnlock(session); },
    onError: (e) => setError(errMsg(e)),
  });
  const lockedMinutes = lockedUntil > Date.now()
    ? Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000)) : 0;
  return (
    <div className="mx-auto max-w-md">
      <form className="card mt-6 space-y-4 p-6" onSubmit={(e) => {
        e.preventDefault();
        if (!password) { setError("اكتب باسورد الإدارة."); return; }
        if (!configured && password.length < 8) {
          setError("الباسورد لازم يكون ٨ حروف أو أرقام على الأقل."); return;
        }
        if (!configured && !setupCode.trim()) {
          setError("اكتب كود إعداد الإدارة اللي اتحط في متغيرات Railway."); return;
        }
        if (!configured && password !== confirmPassword) {
          setError("الباسورد وتأكيده مش زي بعض."); return;
        }
        setError("");
        submit.mutate();
      }}>
        <div className="text-center">
          <span className="btn-grad mx-auto flex h-16 w-16 items-center justify-center rounded-full" aria-hidden>
            <Icon name="lock" size={32} />
          </span>
          <h1 className="mt-4 text-2xl font-black">
            {configured ? "لوحة الإدارة مقفولة" : "اعمل باسورد للوحة الإدارة"}
          </h1>
          <p className="mt-2 text-sm leading-7 text-[var(--dim)]">
            {configured
              ? "اكتب باسورد الإدارة عشان تفتح لوحة التحكم."
              : "دي أول مرة تفتح اللوحة. اختار باسورد من ٨ حروف أو أرقام على الأقل، وهتكتبه كل مرة تفتح لوحة الإدارة بعد كده."}
          </p>
          {lockedMinutes > 0 && (
            <p className="alert-warning mt-3 rounded-xl px-4 py-3 text-sm font-bold">
              اللوحة مقفولة مؤقتًا بعد محاولات غلط كتير. جرّب بعد {arNum(lockedMinutes)} دقيقة.
            </p>
          )}
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="admin-password">
            {configured ? "باسورد الإدارة" : "الباسورد الجديد"}
          </label>
          <div className="mt-1 flex gap-2">
            {configured ? (
              <input {...FIELDS.adminUnlock.password}
                id="admin-password" type={show ? "text" : "password"} value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus dir="ltr" className="text-left" />
            ) : (
              <input {...FIELDS.adminSetupPassword.password}
                id="admin-password" type={show ? "text" : "password"} value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                autoFocus dir="ltr" className="text-left" />
            )}
            <button type="button" className="chip shrink-0 px-4 py-2 text-sm font-black"
              aria-label={show ? "إخفاء باسورد الإدارة" : "إظهار باسورد الإدارة"}
              aria-pressed={show} onClick={() => setShow((v) => !v)}>
              {show ? "إخفاء" : "إظهار"}
            </button>
          </div>
        </div>
        {!configured && (
          <div>
            <label className="text-sm font-bold" htmlFor="admin-setup-code">كود إعداد الإدارة</label>
            <input id="admin-setup-code" type="text" value={setupCode}
              onChange={(e) => setSetupCode(e.target.value)}
              autoComplete="off" dir="ltr" className="mt-1 text-left"
              placeholder="ADMIN_SETUP_CODE" />
            <p className="mt-1 text-xs leading-6 text-[var(--dim)]">
              الكود السري اللي صاحب المنصة حطه في متغيرات Railway، عشان محدش غيره يعمل باسورد اللوحة أول مرة.
            </p>
          </div>
        )}
        {!configured && (
          <div>
            <label className="text-sm font-bold" htmlFor="admin-confirm-password">تأكيد الباسورد</label>
            <input {...FIELDS.adminSetupPassword.confirmPassword}
              id="admin-confirm-password" type={show ? "text" : "password"}
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password" dir="ltr" className="mt-1 text-left" />
          </div>
        )}
        <ErrorNote message={error} />
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          disabled={submit.isPending}>
          {submit.isPending
            ? "بنفتح اللوحة…"
            : configured ? "افتح لوحة الإدارة" : "احفظ الباسورد وافتح اللوحة"}
        </button>
        <p className="text-center text-xs leading-6 text-[var(--dim)]">
          خمس محاولات غلط ورا بعض تقفل اللوحة ربع ساعة.
        </p>
      </form>
    </div>
  );
}

export function Admin() {
  const qc = useQueryClient();
  const [session, setSession] = useState<AdminSession | null>(null);
  const status = useQuery({
    queryKey: ["admin-password-status"],
    queryFn: () => api.adminPasswordStatus({}),
    enabled: !session,
  });
  const lockLocal = () => {
    setSession(null);
    qc.removeQueries({ queryKey: ["admin"] });
    qc.removeQueries({ queryKey: ["admin-ai"] });
    void qc.invalidateQueries({ queryKey: ["admin-password-status"] });
  };
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(lockLocal, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
    // lockLocal ثابتة المعنى: قفل محلي ومسح بيانات اللوحة من الذاكرة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  if (session)
    return <AdminPanel session={session} onSessionChange={setSession} onLock={lockLocal} />;
  if (status.isPending) return <Spinner label="بنجهّز قفل لوحة الإدارة…" />;
  if (!status.data)
    return <Empty icon="lock" title="القسم ده للإدارة بس" hint={errMsg(status.error)} />;
  return (
    <AdminPasswordGate
      configured={status.data.configured}
      lockedUntil={status.data.lockedUntil}
      onUnlock={(next) => {
        setSession(next);
        void qc.invalidateQueries({ queryKey: ["admin-password-status"] });
      }}
    />
  );
}

function AdminPanel({ session, onSessionChange, onLock }: {
  session: AdminSession;
  onSessionChange: (session: AdminSession) => void;
  onLock: () => void;
}) {
  const adminToken = session.adminToken;
  const invalidate = useInvalidate();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [lesson, setLesson] = useState({ subject: "science", term: 2, unit: "", title: "", body: "" });
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const stats = useQuery({
    queryKey: ["admin", adminToken],
    queryFn: () => api.adminStats({ adminToken }),
  });
  const googleConfig = useQuery({
    queryKey: ["google-config"], queryFn: () => api.getGoogleConfig({}),
  });
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const saveGoogle = useMutation({
    mutationFn: () => api.adminSetGoogleClientId({
      adminToken,
      clientId: (googleClientId ?? googleConfig.data?.clientId ?? "").trim(),
    }),
    onSuccess: () => invalidate("google-config"),
    onError: (e) => setError(errMsg(e)),
  });
  const ann = useMutation({
    mutationFn: (v: { action: "add" | "delete"; id?: number }) =>
      api.adminAnnouncement({ adminToken, ...v, title: annTitle, body: annBody }),
    onSuccess: () => { setAnnTitle(""); setAnnBody(""); invalidate("admin", "bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const aiPanel = useQuery({
    queryKey: ["admin-ai", adminToken],
    queryFn: () => api.adminAiPanel({ adminToken }),
  });
  const [planLimits, setPlanLimits] = useState<Record<string, string>>({});
  const [planUser, setPlanUser] = useState("");
  const [planName, setPlanName] = useState<"FREE" | "PLUS" | "EXTRA" | "PRO">("PLUS");
  const saveLimit = useMutation({
    mutationFn: (v: { plan: "FREE" | "PLUS" | "EXTRA" | "PRO"; dailyLimit: number }) =>
      api.adminSetPlanLimit({ adminToken, ...v }),
    onSuccess: () => invalidate("admin-ai"),
    onError: (e) => setError(errMsg(e)),
  });
  const setStudentPlan = useMutation({
    mutationFn: () => api.adminSetStudentPlan({ adminToken, username: planUser.trim(), plan: planName }),
    onSuccess: () => invalidate("admin-ai"),
    onError: (e) => setError(errMsg(e)),
  });
  const customLesson = useMutation({
    mutationFn: (v: { action: "add" | "delete"; id?: number }) =>
      api.adminCustomLesson({ adminToken, ...v, ...lesson }),
    onSuccess: () => { setLesson({ ...lesson, unit: "", title: "", body: "" }); invalidate("admin", "curriculum"); },
    onError: (e) => setError(errMsg(e)),
  });
  const lock = useMutation({
    mutationFn: () => api.adminLock({ adminToken }),
    onSettled: () => onLock(),
  });
  const changePassword = useMutation({
    mutationFn: () => api.adminChangePassword({
      adminToken,
      currentPassword: passwordForm.current,
      newPassword: passwordForm.next,
      confirmPassword: passwordForm.confirm,
    }),
    onSuccess: (next) => {
      onSessionChange(next);
      setPasswordForm({ current: "", next: "", confirm: "" });
      setError("");
      setNotice("اتغيّر باسورد لوحة الإدارة، والجلسات التانية اتقفلت.");
    },
    onError: (e) => { setNotice(""); setError(errMsg(e)); },
  });
  if (stats.isPending) return <Spinner />;
  if (!stats.data)
    return (
      <Empty icon="lock" title="لوحة الإدارة مقفولة" hint={errMsg(stats.error)}
        action={(
          <button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={onLock}>اكتب الباسورد تاني</button>
        )} />
    );
  const d = stats.data;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="admin" size={28} className="text-[var(--accent-strong)]" /> لوحة تحكم الإدارة</h1>
        <button type="button" className="chip flex items-center gap-2 px-4 py-2 font-black"
          aria-label="قفل لوحة تحكم الإدارة" disabled={lock.isPending}
          onClick={() => lock.mutate()}>
          <Icon name="lock" size={18} /> اقفل اللوحة
        </button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["طلاب مسجلين", d.students], ["محاولات حل", d.attempts], ["ملفات مرفوعة", d.files],
          ["تحديات أصدقاء", d.challenges], ["دقائق تركيز", d.focusMinutes],
          ["دروس أكاديمية منتهية", d.academyDone], ["شهادات صادرة", d.certificates]].map(([label, v]) => (
          <div key={String(label)} className="card p-4 text-center">
            <p className="text-3xl font-black">{arNum(Number(v))}</p>
            <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
          </div>
        ))}
      </div>
      <ErrorNote message={error} />
      {notice && (
        <p role="status" className="alert-success mt-3 rounded-xl px-4 py-3 text-sm font-bold">
          {notice}
        </p>
      )}

      <SectionTitle sub="اللوحة بتتقفل لوحدها بعد ساعتين، أو على طول بزر «اقفل اللوحة» فوق.">
        <Icon name="lock" size={24} className="text-[var(--accent-strong)]" /> باسورد لوحة الإدارة
      </SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => {
        e.preventDefault();
        if (!passwordForm.current) { setError("اكتب الباسورد الحالي."); return; }
        if (passwordForm.next.length < 8) {
          setError("الباسورد الجديد لازم يكون ٨ حروف أو أرقام على الأقل."); return;
        }
        if (passwordForm.next !== passwordForm.confirm) {
          setError("الباسورد الجديد وتأكيده مش زي بعض."); return;
        }
        setError("");
        changePassword.mutate();
      }}>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="text-sm font-bold" htmlFor="admin-current-password">الباسورد الحالي</label>
            <input {...FIELDS.adminChangePassword.currentPassword}
              id="admin-current-password" type="password" value={passwordForm.current}
              onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
              autoComplete="current-password" dir="ltr" className="mt-1 text-left" />
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="admin-new-password">الباسورد الجديد</label>
            <input {...FIELDS.adminChangePassword.newPassword}
              id="admin-new-password" type="password" value={passwordForm.next}
              onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })}
              autoComplete="new-password" dir="ltr" className="mt-1 text-left" />
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="admin-new-confirm-password">تأكيد الجديد</label>
            <input {...FIELDS.adminChangePassword.confirmPassword}
              id="admin-new-confirm-password" type="password" value={passwordForm.confirm}
              onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
              autoComplete="new-password" dir="ltr" className="mt-1 text-left" />
          </div>
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          disabled={changePassword.isPending}>
          {changePassword.isPending ? "بنغيّر الباسورد…" : "غيّر باسورد الإدارة"}
        </button>
      </form>

      <SectionTitle><Icon name="lock" size={24} className="text-[var(--accent-strong)]" /> تسجيل الدخول بجوجل</SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); saveGoogle.mutate(); }}>
        <p className="text-sm leading-7 text-[var(--dim)]">
          حط هنا Google Client ID من Google Cloud Console، وضيف دومين الموقع في
          Authorized JavaScript origins هناك، وزرار جوجل هيظهر للطلاب على طول:
          يدوسوا عليه، يختاروا الحساب، والاسم والبريد والصورة يتمّلوا تلقائيًا.
          {(googleConfig.data?.clientId ?? "") && (
            <span className="mt-1 block font-black text-[var(--good)]">تسجيل جوجل مفعّل دلوقتي.</span>
          )}
        </p>
        <div>
          <label className="text-sm font-bold" htmlFor="google-client-id">Google Client ID</label>
          <input {...FIELDS.adminSetGoogleClientId.clientId} id="google-client-id" dir="ltr" className="text-left"
            value={googleClientId ?? googleConfig.data?.clientId ?? ""}
            onChange={(e) => setGoogleClientId(e.target.value)}
            placeholder="1234567890-xxxx.apps.googleusercontent.com" autoComplete="off" />
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          disabled={saveGoogle.isPending}>
          {saveGoogle.isPending ? "بنحفظ…" : "احفظ وفعّل تسجيل جوجل"}
        </button>
      </form>

      <SectionTitle sub="حدود باقات FREE وPLUS وEXTRA وPRO واستخدام الذكاء الاصطناعي — الدفع مش مربوط، فالباقات بتتفعّل من هنا بس.">
        <Icon name="ai" size={24} className="text-[var(--accent-strong)]" /> إدارة الذكاء الاصطناعي والباقات
      </SectionTitle>
      <div className="card space-y-4 p-4">
        {aiPanel.data ? (
          <>
            <p className="text-sm font-bold leading-7">
              استخدام AI النهاردة: {arNum(aiPanel.data.usageToday)} مرة — رسائل محفوظة: {arNum(aiPanel.data.messagesTotal)} — كورسات مولّدة: {arNum(aiPanel.data.coursesTotal)}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {aiPanel.data.limits.map((l) => (
                <div key={l.plan} className="rounded-2xl bg-[var(--surface2)] p-3">
                  <p className="font-black" dir="ltr">{l.plan}
                    <span className="ms-2 text-sm text-[var(--dim)]">{arNum(l.students)} طالب</span>
                  </p>
                  <label className="mt-2 block text-sm font-bold" htmlFor={`limit-${l.plan}`}>
                    حد AI اليومي
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input id={`limit-${l.plan}`} type="number" min={1} max={5000}
                      value={planLimits[l.plan] ?? String(l.dailyLimit)}
                      onChange={(e) => setPlanLimits((v) => ({ ...v, [l.plan]: e.target.value }))} />
                    <button type="button" className="btn-grad shrink-0 rounded-xl px-4 py-2 font-black"
                      onClick={() => saveLimit.mutate({
                        plan: l.plan as "FREE" | "PLUS" | "EXTRA" | "PRO",
                        dailyLimit: Math.max(1, Number(planLimits[l.plan] ?? l.dailyLimit) || l.dailyLimit),
                      })}>احفظ</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <div>
                <label className="text-sm font-bold" htmlFor="plan-username">اسم مستخدم الطالب</label>
                <input {...FIELDS.adminSetStudentPlan.username} id="plan-username" value={planUser} onChange={(e) => setPlanUser(e.target.value)}
                  placeholder="username" dir="ltr" className="text-left" />
              </div>
              <div>
                <label className="text-sm font-bold" htmlFor="plan-name">الباقة</label>
                <select id="plan-name" value={planName}
                  onChange={(e) => setPlanName(e.target.value as typeof planName)}>
                  {["FREE", "PLUS", "EXTRA", "PRO"].map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <button type="button" className="btn-grad self-end rounded-xl px-4 py-2.5 font-black"
                disabled={!planUser.trim() || setStudentPlan.isPending}
                onClick={() => setStudentPlan.mutate()}>فعّل الباقة</button>
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--dim)]">
            {aiPanel.isPending ? "بنجهّز بيانات الذكاء الاصطناعي…" : errMsg(aiPanel.error)}
          </p>
        )}
      </div>

      <SectionTitle><Icon name="megaphone" size={24} className="text-[var(--accent-strong)]" /> إعلان جديد للطلاب</SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); ann.mutate({ action: "add" }); }}>
        <div>
          <label className="text-sm font-bold" htmlFor="ann-title">عنوان الإعلان</label>
          <input {...FIELDS.adminAnnouncement.title} id="ann-title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="ann-body">نص الإعلان</label>
          <textarea {...FIELDS.adminAnnouncement.body} id="ann-body" rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black">انشر الإعلان</button>
      </form>
      <div className="mt-3 space-y-2">
        {d.announcements.map((a) => (
          <div key={a.id} className="card flex items-center gap-3 p-3">
            <div className="flex-1">
              <p className="font-bold">{a.title}</p>
              {a.body && <p className="text-sm text-[var(--dim)]">{a.body}</p>}
            </div>
            <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
              aria-label={`حذف إعلان ${a.title}`}
              onClick={() => ann.mutate({ action: "delete", id: a.id })}>حذف</button>
          </div>
        ))}
      </div>

      <SectionTitle sub="لإضافة دروس الترم الثاني عند صدورها رسميًا أو أي درس إضافي">
        <Icon name="curriculum" size={24} className="text-[var(--accent-strong)]" /> إضافة درس للمنهج
      </SectionTitle>
      <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); customLesson.mutate({ action: "add" }); }}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-bold" htmlFor="cl-subject">المادة</label>
            <select id="cl-subject" value={lesson.subject}
              onChange={(e) => setLesson({ ...lesson, subject: e.target.value })}>
              {[["arabic", "اللغة العربية"], ["english", "اللغة الإنجليزية"], ["math", "الرياضيات"],
                ["science", "العلوم"], ["social", "الدراسات الاجتماعية"], ["tech", "الكمبيوتر وتكنولوجيا المعلومات"],
                ["religion", "التربية الدينية"], ["art", "التربية الفنية"]].map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="cl-term">الترم</label>
            <select id="cl-term" value={lesson.term}
              onChange={(e) => setLesson({ ...lesson, term: Number(e.target.value) })}>
              <option value={1}>الترم الأول</option>
              <option value={2}>الترم الثاني</option>
            </select>
          </div>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="cl-unit">الوحدة</label>
          <input {...FIELDS.adminCustomLesson.unit} id="cl-unit" value={lesson.unit} onChange={(e) => setLesson({ ...lesson, unit: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="cl-title">عنوان الدرس</label>
          <input {...FIELDS.adminCustomLesson.title} id="cl-title" value={lesson.title} onChange={(e) => setLesson({ ...lesson, title: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="cl-body">محتوى أو ملخص الدرس</label>
          <textarea {...FIELDS.adminCustomLesson.body} id="cl-body" rows={4} value={lesson.body}
            onChange={(e) => setLesson({ ...lesson, body: e.target.value })} />
        </div>
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black">ضيف الدرس</button>
      </form>
      <div className="mt-3 space-y-2">
        {d.customLessons.map((l) => (
          <div key={l.id} className="card flex items-center gap-3 p-3">
            <p className="flex-1 font-bold">{l.title}
              <span className="block text-xs font-semibold text-[var(--dim)]">
                {l.subject} — ترم {arNum(l.term)}{l.unit ? ` — ${l.unit}` : ""}
              </span>
            </p>
            <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
              aria-label={`حذف درس ${l.title}`}
              onClick={() => customLesson.mutate({ action: "delete", id: l.id })}>حذف</button>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-6 text-[var(--dim)]">
        النماذج الاسترشادية الرسمية (١٨٥ نموذجًا و٣٧٣٨ سؤالًا) ثابتة من بيانات طريق النجاح الموثقة،
        وتحديثها بيتم بإصدار جديد للمنصة عشان ما تتلعبش الحلول بالغلط. إدارة المحتوى هنا:
        الإعلانات ودروس المنهج (خصوصًا الترم الثاني عند صدوره) وإحصاءات المنصة الحقيقية،
        وهي مقفولة بباسورد الإدارة. كورسات الأكاديمية ومسارات البرمجة محتوى مكتوب داخل المنصة ويتحدث بإصدار جديد.
      </p>
    </div>
  );
}

export { ProgressBar };
