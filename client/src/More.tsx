import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./api";
import { PdfViewer } from "./PdfViewer";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, type ApiResponse } from "./api";

// حدود الحقول يفرضها السيرفر بنفس مخططات Zod؛ النسخة المستقلة لا تحتاج خصائص إضافية على المدخلات.
const FIELDS: any = new Proxy({}, { get: () => FIELDS });
import {
  arNum, daysUntil, Empty, ErrorNote, errMsg, fmtDate, ProgressBar,
  SectionTitle, Spinner, todayStr, useApp,
} from "./lib";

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
    return <Empty icon="🗓" title="سجّل دخولك عشان تستخدم مخطط المذاكرة"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "planner" })}>تسجيل الدخول</button>} />;

  const list = tasks.data?.tasks ?? [];
  const overdue = list.filter((t) => !t.done && t.date < todayStr());
  const byDate = new Map<string, typeof list>();
  for (const t of list) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);

  return (
    <div>
      <h1 className="text-2xl font-black">🗓 مخطط المذاكرة</h1>
      <div className="hero-grad mt-4 rounded-3xl px-5 py-5">
        <p className="font-black">العد التنازلي لامتحانات الترم الأول</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {boot.examSchedule.map((e) => {
            const d = daysUntil(e.date);
            return (
              <div key={e.date} className="rounded-2xl bg-white/12 px-3 py-2.5">
                <p className="text-sm font-bold leading-tight">{e.label}</p>
                <p className="mt-1 text-xs opacity-90">
                  {fmtDate(e.date)} — {d > 0 ? `باقي ${arNum(d)} يوم` : d === 0 ? "النهاردة!" : "عدّى"}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <SectionTitle sub="Edrak AI هيعمل لك خطة على حسب الدروس اللي لسه ما خلصتهاش">
        🤖 خطة ذكية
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

      <SectionTitle>➕ مهمة جديدة</SectionTitle>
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
          عندك {arNum(overdue.length)} مهمة متأخرة — خلّصها أو عدّل خطتك، ومتخليهاش تتراكم 💪
        </p>
      )}

      <SectionTitle>مهامي</SectionTitle>
      {tasks.isPending ? <Spinner />
        : list.length === 0 ? <Empty icon="🗓" title="مفيش مهام لسه" hint="ضيف أول مهمة أو خلّي Edrak AI يعمل لك خطة." />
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
                      <input type="checkbox" checked={t.done} className="h-6 w-6 shrink-0 accent-[#2563eb]"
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

      <FocusTimer />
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
      <SectionTitle sub="ركّز في جلسة واحدة، وبعدها خد بريك قصير">🎯 مؤقّت التركيز</SectionTitle>
      <div className="card p-5 text-center">
        <p className="text-6xl font-black tabular-nums" aria-label={`الوقت المتبقي ${mm}:${ss}`}>{mm}:{ss}</p>
        {left === 0 && <p className="mt-2 font-black text-[var(--good)]">خلصت الجلسة! خد بريك ٥ دقايق 🎉</p>}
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
  const attempts = useQuery({
    queryKey: ["attempts", token],
    queryFn: () => api.getAttempts({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token || !boot.student || !boot.dashboard)
    return <Empty icon="📊" title="سجّل دخولك عشان تشوف تحليلاتك"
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
      <h1 className="text-2xl font-black">📊 تحليلاتي</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["⭐ نقاط XP", arNum(boot.student.xp)],
          ["🏅 المستوى", arNum(boot.student.level)],
          ["🔥 سلسلة الأيام", `${arNum(boot.student.streak)} يوم`],
          ["📋 نماذج اتحلت", arNum(d.modelsSolved)],
          ["📚 دروس خلصت", `${arNum(d.lessonsDone)}/${arNum(d.lessonsTotal)}`],
          ["📝 محاولات", arNum(d.attemptsCount)],
          ["❌ أخطاء مفتوحة", arNum(d.mistakesOpen)],
          ["✅ مهام النهاردة", `${arNum(d.todayTasksDone)}/${arNum(d.todayTasks)}`],
        ].map(([label, value]) => (
          <div key={label} className="card p-4 text-center">
            <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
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
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={60} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => [`${v}٪`, "المتوسط"]} />
                  <Bar dataKey="score" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {strongest && <p className="mt-2 font-bold">💪 أقوى مادة: {strongest.name} ({arNum(strongest.avgScore)}٪)</p>}
            {weakest && weakest.subject !== strongest?.subject && (
              <p className="font-bold">🎯 محتاجة تركيز: {weakest.name} ({arNum(weakest.avgScore)}٪) — راجع دفتر أخطائك فيها وحل نماذج أكتر.</p>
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
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => [`${v}٪`, "النتيجة"]} />
                  <Bar dataKey="score" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      <SectionTitle>🏆 شاراتي</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {d.badges.map((b) => (
          <div key={b.id} className={`card p-4 text-center ${b.earned ? "" : "opacity-55"}`}>
            <p className="text-4xl" aria-hidden>{b.earned ? b.icon : "🔒"}</p>
            <p className="mt-2 font-black">{b.title}</p>
            <p className="text-xs text-[var(--dim)]">{b.earned ? "اتحققت ✓" : b.hint}</p>
          </div>
        ))}
      </div>

      <SectionTitle sub="الطلاب اللي اختاروا يظهروا هنا بنفسهم">🏅 لوحة الصدارة</SectionTitle>
      {boot.leaderboard.length === 0 ? (
        <Empty icon="🏅" title="لسه مفيش حد ظاهر في لوحة الصدارة"
          hint="فعّل الظهور من ملفك الشخصي لو عايز تنافس زمايلك." />
      ) : (
        <div className="space-y-2">
          {boot.leaderboard.map((s, i) => (
            <div key={i} className="card flex items-center gap-3 p-3">
              <span className="w-8 text-center text-xl font-black">{arNum(i + 1)}</span>
              <span className="text-2xl" aria-hidden>{s.avatar}</span>
              <span className="flex-1 font-bold">{s.displayName}</span>
              <span className="text-sm text-[var(--dim)]">مستوى {arNum(s.level)}</span>
              <span className="font-black text-[var(--accent)]">{arNum(s.xp)} XP</span>
            </div>
          ))}
        </div>
      )}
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
      <h1 className="text-2xl font-black">📚 المكتبة الذكية</h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <a href="https://moe.gov.eg/ar/prep3" target="_blank" rel="noreferrer" className="card block p-4">
          <p className="font-black">🏛 موقع وزارة التربية والتعليم — الصف الثالث الإعدادي</p>
          <p className="mt-1 text-sm text-[var(--dim)]">النماذج الاسترشادية والإعلانات الرسمية من مصدرها.</p>
        </a>
        <a href="https://ellibrary.moe.gov.eg" target="_blank" rel="noreferrer" className="card block p-4">
          <p className="font-black">📖 المكتبة الإلكترونية للوزارة</p>
          <p className="mt-1 text-sm text-[var(--dim)]">كتب الطالب الرسمية بصيغة PDF من الوزارة.</p>
        </a>
      </div>

      <SectionTitle sub="ارفع ملخصاتك وملفاتك (PDF أو صور، لحد ١٠ ميجا) وافتحها هنا">
        🗂 ملفاتي
      </SectionTitle>
      {!token ? (
        <Empty icon="🔐" title="سجّل دخولك عشان ترفع ملفاتك"
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={() => requireAuth({ tab: "more", section: "library" })}>تسجيل الدخول</button>} />
      ) : (
        <>
          <input ref={fileRef} type="file" accept="application/pdf,image/*" className="hidden"
            aria-label="اختيار ملف للرفع"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
            disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
            {upload.isPending ? "بيرفع…" : "⬆ ارفع ملف للمكتبة"}
          </button>
          <div className="mt-3 space-y-2">
            {(files.data?.files ?? []).map((f) => (
              <div key={f.id} className="card flex items-center gap-3 p-3">
                <span className="text-2xl" aria-hidden>{f.mime === "application/pdf" ? "📕" : "🖼"}</span>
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
              <Empty icon="🗂" title="مفيش ملفات لسه" hint="ارفع ملخصاتك أو صور مذاكرتك وهتلاقيها هنا دايمًا." />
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

      <SectionTitle>✍️ ملاحظاتي</SectionTitle>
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
              <Empty icon="✍️" title="مفيش ملاحظات" hint="اكتب أول ملخص أو نقطة مهمة واحفظها هنا." />
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- دفتر الأخطاء + البطاقات + المحفوظات ---------------- */
export function Mistakes() {
  const { token, requireAuth, nav } = useApp();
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
    return <Empty icon="📕" title="سجّل دخولك عشان تشوف دفتر أخطائك"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "mistakes" })}>تسجيل الدخول</button>} />;
  const list = mistakes.data?.mistakes ?? [];
  const open = list.filter((m) => !m.resolved);
  const done = list.filter((m) => m.resolved);
  const render = (m: (typeof list)[number]) => (
    <div key={m.id} className={`card p-4 ${m.resolved ? "opacity-60" : ""}`}>
      <p className="whitespace-pre-wrap font-bold leading-7">{m.question}</p>
      {m.myAnswer && <p className="mt-2 text-sm"><span className="font-black text-[var(--bad)]">إجابتك: </span>{m.myAnswer}</p>}
      <p className="mt-1 whitespace-pre-wrap text-sm leading-7">
        <span className="font-black text-[var(--good)]">الصح: </span>{m.correctAnswer}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="chip px-3 py-1.5 text-sm font-bold"
          aria-label={m.resolved ? "إعادة فتح الخطأ" : "تعليم الخطأ كتم فهمه"}
          onClick={() => resolve.mutate({ id: m.id, resolved: !m.resolved })}>
          {m.resolved ? "رجّعه للمراجعة" : "فهمته ✓"}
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
      <h1 className="text-2xl font-black">📕 دفتر الأخطاء</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        كل غلطة في النماذج والامتحانات بتتسجل هنا تلقائيًا عشان تراجعها وما تتكررش.
      </p>
      {mistakes.isPending ? <Spinner />
        : list.length === 0 ? (
          <Empty icon="🎉" title="دفتر أخطائك فاضي"
            hint="حل نموذجًا استرشاديًا، وأي غلطة هتتسجل هنا لوحدها."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => nav({ tab: "models" })}>حل نموذج دلوقتي</button>} />
        ) : (
          <>
            <SectionTitle>محتاجة مراجعة ({arNum(open.length)})</SectionTitle>
            <div className="space-y-3">{open.map(render)}</div>
            {done.length > 0 && (
              <>
                <SectionTitle>فهمتها ({arNum(done.length)}) ✓</SectionTitle>
                <div className="space-y-3">{done.map(render)}</div>
              </>
            )}
          </>
        )}
    </div>
  );
}

export function Flashcards() {
  const { token, requireAuth } = useApp();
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
    return <Empty icon="🃏" title="سجّل دخولك عشان تستخدم بطاقات المراجعة"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "flashcards" })}>تسجيل الدخول</button>} />;
  const due = (cards.data?.cards ?? []).filter((c) => c.dueDate <= todayStr());
  const card = due[index % Math.max(due.length, 1)];
  return (
    <div>
      <h1 className="text-2xl font-black">🃏 بطاقات المراجعة</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        تكرار متباعد: اللي تعرفه بيبعد ميعاده، واللي تنساه بيرجع بكرة.
        عندك {arNum(cards.data?.cards.length ?? 0)} بطاقة، منها {arNum(due.length)} مستحقة النهاردة.
      </p>
      {cards.isPending ? <Spinner />
        : !card ? (
          <div className="mt-5">
            <Empty icon="🎉" title="خلّصت بطاقات النهاردة"
              hint="اعمل بطاقات جديدة من أي درس في المنهج، أو ضيف بطاقة بنفسك تحت." />
          </div>
        ) : (
          <div className="mt-5">
            <button type="button" className="card block w-full p-8 text-center"
              aria-label={flipped ? "إخفاء الإجابة" : "إظهار إجابة البطاقة"}
              onClick={() => setFlipped((f) => !f)}>
              <p className="text-xs font-black text-[var(--accent)]">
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
                  عرفتها ✓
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
      <ErrorNote message={error} />
      <SectionTitle>➕ بطاقة جديدة</SectionTitle>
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
      {(cards.data?.cards.length ?? 0) > 0 && (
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
    return <Empty icon="🔖" title="سجّل دخولك عشان تشوف محفوظاتك"
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "more", section: "bookmarks" })}>تسجيل الدخول</button>} />;
  return (
    <div>
      <h1 className="text-2xl font-black">🔖 المحفوظات</h1>
      {bookmarks.isPending ? <Spinner />
        : (bookmarks.data?.bookmarks.length ?? 0) === 0 ? (
          <Empty icon="🔖" title="مفيش حاجة محفوظة لسه"
            hint="افتح أي درس في المنهج ودوس «احفظ الدرس» وهتلاقيه هنا."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => nav({ tab: "curriculum" })}>تصفح المنهج</button>} />
        ) : (
          <div className="mt-4 space-y-2">
            {bookmarks.data?.bookmarks.map((b) => (
              <div key={b.id} className="card p-4 font-bold">🔖 {b.title}</div>
            ))}
          </div>
        )}
    </div>
  );
}

/* ---------------- البحث الذكي ---------------- */
export function SmartSearch({ boot }: { boot: Boot }) {
  const { nav } = useApp();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const search = useMutation({
    mutationFn: (q: string) => api.smartSearch({ query: q }),
    onError: (e) => setError(errMsg(e)),
  });
  const localHits = query.trim().length >= 2
    ? boot.subjects.filter((s) => s.name.includes(query.trim()))
    : [];
  return (
    <div>
      <h1 className="text-2xl font-black">🔎 البحث الذكي</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        دوّر في مواد المنصة، أو في الويب عن شرح ومراجع لمنهج ثالثة إعدادي بروابط مصادرها.
      </p>
      <form className="mt-4 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (query.trim().length < 2) { setError("اكتب كلمة البحث الأول."); return; }
        setError(""); search.mutate(query.trim());
      }}>
        <input {...FIELDS.smartSearch.query} value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="كلمة البحث" placeholder="مثال: قانون أوم، الثورة العرابية، اسم الفاعل…" />
        <button type="submit" className="btn-grad shrink-0 rounded-2xl px-5 py-3 font-black"
          disabled={search.isPending}>دوّر</button>
      </form>
      <ErrorNote message={error} />
      {localHits.length > 0 && (
        <>
          <SectionTitle>في المنصة</SectionTitle>
          <div className="space-y-2">
            {localHits.map((s) => (
              <button key={s.id} type="button" className="card block w-full p-4 text-start font-bold"
                onClick={() => nav({ tab: "models", subject: s.id })}>
                {s.icon} نماذج {s.name} الاسترشادية ({arNum(s.models)} نموذجًا)
              </button>
            ))}
          </div>
        </>
      )}
      {search.isPending && <Spinner label="بندوّر…" />}
      {search.data && (
        <>
          <SectionTitle>نتائج من الويب</SectionTitle>
          {search.data.results.length === 0
            ? <Empty icon="🔎" title="مفيش نتائج" hint="جرّب كلمات تانية." />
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
const AVATARS = ["🦉", "🦁", "🐬", "🚀", "⭐", "🎓", "🦅", "🐺", "🌟", "🔥"];

export function Profile({ boot }: { boot: Boot }) {
  const { token, setToken, nav } = useApp();
  const invalidate = useInvalidate();
  const student = boot.student;
  const [displayName, setDisplayName] = useState(student?.displayName ?? "");
  const [avatar, setAvatar] = useState(student?.avatar ?? "🦉");
  const [year, setYear] = useState(student?.academicYear ?? "2026/2027");
  const [optIn, setOptIn] = useState(student?.leaderboardOptIn ?? false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: () => api.updateProfile({
      token: token ?? undefined, displayName: displayName.trim(),
      avatar, academicYear: year, leaderboardOptIn: optIn,
    }),
    onSuccess: () => { setSaved(true); invalidate("bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const logout = useMutation({
    mutationFn: () => api.logout({ token: token ?? undefined }),
    onSuccess: () => { setToken(null); invalidate("bootstrap"); nav({ tab: "home" }); },
    onError: () => { setToken(null); nav({ tab: "home" }); },
  });
  if (!student) return <Empty icon="👤" title="مش مسجل دخول" />;
  const nextLevelXp = Math.pow(student.level, 2) * 100;
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6 text-center">
        <p className="text-6xl" aria-hidden>{student.avatar}</p>
        <h1 className="mt-2 text-2xl font-black">{student.displayName}</h1>
        <p className="text-sm opacity-90">@{student.username} — ثالثة إعدادي {student.academicYear}</p>
        <div className="mx-auto mt-4 max-w-sm">
          <div className="flex justify-between text-xs font-bold">
            <span>مستوى {arNum(student.level)}</span>
            <span>{arNum(student.xp)} / {arNum(nextLevelXp)} XP</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-cyan-300"
              style={{ width: `${Math.min(100, (student.xp / nextLevelXp) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm font-bold">🔥 سلسلة مذاكرة: {arNum(student.streak)} يوم</p>
        </div>
      </div>

      <SectionTitle>تعديل بياناتي</SectionTitle>
      <form className="card space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <label className="text-sm font-bold" htmlFor="profile-name">الاسم اللي يظهر</label>
          <input {...FIELDS.updateProfile.displayName} id="profile-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <p className="text-sm font-bold" id="avatar-label">الأفاتار</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="avatar-label">
            {AVATARS.map((a) => (
              <button key={a} type="button" aria-pressed={avatar === a} aria-label={`اختيار أفاتار ${a}`}
                onClick={() => setAvatar(a)}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ${avatar === a ? "btn-grad" : "chip"}`}>
                {a}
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
          <input type="checkbox" checked={optIn} className="h-6 w-6 accent-[#2563eb]"
            onChange={(e) => setOptIn(e.target.checked)} />
          اظهر اسمي ونقاطي في لوحة الصدارة
        </label>
        <ErrorNote message={error} />
        {saved && <p className="font-bold text-[var(--good)]" role="status">اتحفظت بياناتك ✓</p>}
        <button type="submit" className="btn-grad w-full rounded-2xl px-5 py-3 font-black" disabled={save.isPending}>
          احفظ التعديلات
        </button>
      </form>

      <button type="button" className="chip mt-4 w-full rounded-2xl px-5 py-3 font-black text-[var(--bad)]"
        onClick={() => logout.mutate()}>
        تسجيل الخروج
      </button>
      <p className="mt-3 text-center text-xs text-[var(--dim)]">
        EdrakX Prep3 مجاني بالكامل لطلاب ثالثة إعدادي — افهم، اتدرّب، اختبر، اتفوّق.
      </p>
    </div>
  );
}

/* ---------------- الإدارة ---------------- */
export function Admin() {
  const invalidate = useInvalidate();
  const [error, setError] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [lesson, setLesson] = useState({ subject: "science", term: 2, unit: "", title: "", body: "" });
  const stats = useQuery({ queryKey: ["admin"], queryFn: () => api.adminStats({}) });
  const ann = useMutation({
    mutationFn: (v: { action: "add" | "delete"; id?: number }) =>
      api.adminAnnouncement({ ...v, title: annTitle, body: annBody }),
    onSuccess: () => { setAnnTitle(""); setAnnBody(""); invalidate("admin", "bootstrap"); },
    onError: (e) => setError(errMsg(e)),
  });
  const customLesson = useMutation({
    mutationFn: (v: { action: "add" | "delete"; id?: number }) =>
      api.adminCustomLesson({ ...v, ...lesson }),
    onSuccess: () => { setLesson({ ...lesson, unit: "", title: "", body: "" }); invalidate("admin", "curriculum"); },
    onError: (e) => setError(errMsg(e)),
  });
  if (stats.isPending) return <Spinner />;
  if (!stats.data) return <Empty icon="🔐" title="القسم ده للإدارة بس" hint={errMsg(stats.error)} />;
  const d = stats.data;
  return (
    <div>
      <h1 className="text-2xl font-black">🛠 لوحة تحكم الإدارة</h1>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[["طلاب مسجلين", d.students], ["محاولات حل", d.attempts], ["ملفات مرفوعة", d.files]].map(([label, v]) => (
          <div key={String(label)} className="card p-4 text-center">
            <p className="text-3xl font-black">{arNum(Number(v))}</p>
            <p className="text-xs font-bold text-[var(--dim)]">{label}</p>
          </div>
        ))}
      </div>
      <ErrorNote message={error} />

      <SectionTitle>📣 إعلان جديد للطلاب</SectionTitle>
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
        📚 إضافة درس للمنهج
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
        النماذج الاسترشادية الرسمية (١٤٥ نموذجًا و٣٠٠٠ سؤال) ثابتة من بيانات طريق النجاح الموثقة،
        وتحديثها بيتم بإصدار جديد للمنصة عشان ما تتلعبش الحلول بالغلط.
      </p>
    </div>
  );
}

export { ProgressBar };
