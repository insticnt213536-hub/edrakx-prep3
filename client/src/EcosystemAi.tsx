/* منظومة MAARIFA AI: مدرسون متخصصون، تخصيص المدرس، مولّد كورسات،
   تحليل مستندات، ذاكرة معرفة، وباقات FREE/PLUS/EXTRA/PRO.
   كلها شغالة بمفتاح الـ AI على السيرفر؛ الدفع مش مربوط فمفيش دفع وهمي. */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, SectionTitle, Spinner, useApp } from "./lib";
import { Icon } from "./icons";

export const SPECIALISTS = [
  "auto", "رياضيات", "عربي", "إنجليزي", "علوم", "فيزياء", "كيمياء", "أحياء",
  "تاريخ", "جغرافيا", "برمجة", "علوم حاسب", "هندسة", "أعمال", "لغات",
];

export function AiEcosystem() {
  const { token, requireAuth, nav } = useApp();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const prefsQ = useQuery({
    queryKey: ["teacher-prefs", token],
    queryFn: () => api.getTeacherPrefs({ token: token ?? undefined }),
    enabled: !!token,
  });
  const [prefs, setPrefs] = useState({
    teacherName: "MAARIFA ONE", specialist: "auto", dialect: "مصري",
    explainStyle: "خطوة بخطوة بأمثلة", speed: "متوسطة", difficulty: "حسب مستواي",
    personality: "مشجع وصبور", visual: "أمثلة وجداول عند الحاجة", voiceRate: 100,
  });
  useEffect(() => {
    if (prefsQ.data) {
      const { plan: _p, dailyLimit: _d, ...rest } = prefsQ.data;
      setPrefs(rest);
    }
  }, [prefsQ.data]);
  const savePrefs = useMutation({
    mutationFn: () => api.saveTeacherPrefs({ token: token ?? undefined, ...prefs }),
    onSuccess: () => { setNotice("اتحفظ تخصيص مدرسك في حسابك."); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });

  const [course, setCourse] = useState({ subject: "", level: "ثالثة إعدادي", goal: "", language: "العربية", difficulty: "متوسطة" });
  const [courseBody, setCourseBody] = useState("");
  const genCourse = useMutation({
    mutationFn: () => api.generateCourse({ token: token ?? undefined, ...course }),
    onSuccess: (r) => {
      setCourseBody(r.body); setError("");
      queryClient.invalidateQueries({ queryKey: ["ai-courses"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const courses = useQuery({
    queryKey: ["ai-courses", token],
    queryFn: () => api.listCourses({ token: token ?? undefined }),
    enabled: !!token,
  });
  const delCourse = useMutation({
    mutationFn: (id: number) => api.deleteCourse({ token: token ?? undefined, id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ai-courses"] }),
    onError: (e) => setError(errMsg(e)),
  });

  const [docKind, setDocKind] = useState<"lesson" | "summary" | "questions" | "flashcards" | "mindmap" | "plan">("lesson");
  const [docText, setDocText] = useState("");
  const [docResult, setDocResult] = useState("");
  const analyze = useMutation({
    mutationFn: (image?: { dataBase64: string; mimeType: string }) =>
      api.analyzeDocument({ token: token ?? undefined, kind: docKind, text: docText, image }),
    onSuccess: (r) => { setDocResult(r.result); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });
  const onDocFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith("text/") || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      if (file.size > 200_000) { setError("الملف النصي كبير؛ الحد ٢٠٠ كيلوبايت للنص."); return; }
      setDocText((await file.text()).slice(0, 20000));
      setNotice(`اتقرأ ملف ${file.name} — دوس حوّل.`);
      return;
    }
    if (file.type === "image/jpeg" || file.type === "image/png") {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      buf.forEach((b) => { bin += String.fromCharCode(b); });
      analyze.mutate({ dataBase64: btoa(bin), mimeType: file.type });
      return;
    }
    setError("نوع الملف ده مش مدعوم. المدعوم فعلًا: ملف نصي TXT/MD لحد ٢٠٠ كيلوبايت، أو صورة JPG/PNG لصفحة. ملفات PDF وWord لسه مش مدعومة — صوّر الصفحة أو انسخ نصها.");
  };

  const memory = useQuery({
    queryKey: ["ai-memory", token],
    queryFn: () => api.getMemory({ token: token ?? undefined }),
    enabled: !!token,
  });
  const clearMemory = useMutation({
    mutationFn: () => api.clearMemory({ token: token ?? undefined }),
    onSuccess: () => {
      setNotice("اتمسحت ذاكرة المحادثات وتفضيلات المدرس. حسابك ونقاطك ونتائجك زي ما هي.");
      queryClient.invalidateQueries({ queryKey: ["ai-memory"] });
      queryClient.invalidateQueries({ queryKey: ["teacher-prefs"] });
      queryClient.invalidateQueries({ queryKey: ["ai-history"] });
    },
    onError: (e) => setError(errMsg(e)),
  });

  if (!token)
    return <Empty icon="ai" title="سجّل دخولك عشان منظومة MAARIFA AI"
      hint="المدرسون المتخصصون وتخصيص مدرسك والكورسات وتحليل المستندات والذاكرة بتتحفظ في حسابك."
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "ai" })}>دخول / حساب جديد</button>} />;

  const sel = (label: string, key: keyof typeof prefs, options: string[]) => (
    <div>
      <label className="text-sm font-bold" htmlFor={`pref-${key}`}>{label}</label>
      <select id={`pref-${key}`} value={String(prefs[key])}
        onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.value }))}>
        {options.map((o) => <option key={o} value={o}>{o === "auto" ? "MAARIFA ONE يحوّلني تلقائيًا" : o}</option>)}
      </select>
    </div>
  );

  return (
    <div>
      <ErrorNote message={error} />
      {notice && <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">{notice}</p>}

      <SectionTitle sub="اختار مدرسًا متخصصًا بنفسك، أو سيب MAARIFA ONE يفهم سؤالك ويحوّلك للمتخصص الصح.">
        <Icon name="users" size={24} className="text-[var(--accent-strong)]" /> المدرسون المتخصصون
      </SectionTitle>
      <div className="flex flex-wrap gap-2" role="group" aria-label="اختيار المدرس المتخصص">
        {SPECIALISTS.map((sp) => (
          <button key={sp} type="button" aria-pressed={prefs.specialist === sp}
            onClick={() => {
              const next = { ...prefs, specialist: sp };
              setPrefs(next);
              api.saveTeacherPrefs({ token: token ?? undefined, ...next })
                .then(() => setNotice(sp === "auto"
                  ? "MAARIFA ONE هيحوّلك تلقائيًا للمدرس المتخصص حسب سؤالك."
                  : `بقيت مع مدرس ${sp} المتخصص. اسأله من كارت مدرسك الشخصي فوق.`))
                .catch((e) => setError(errMsg(e)));
            }}
            className={`rounded-full px-4 py-2 text-sm font-black ${prefs.specialist === sp ? "btn-grad" : "chip"}`}>
            {sp === "auto" ? "MAARIFA ONE — تحويل تلقائي" : `مدرس ${sp}`}
          </button>
        ))}
      </div>

      <SectionTitle sub="اسم مدرسك ولهجته وأسلوبه وسرعته وشخصيته — بتتحفظ في حسابك وتتطبق على كل شرح وصوت.">
        <Icon name="settings" size={24} className="text-[var(--accent-strong)]" /> خصّص مدرسك الشخصي
      </SectionTitle>
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-bold" htmlFor="pref-teacherName">اسم المدرس</label>
          <input {...FIELDS.saveTeacherPrefs.teacherName} id="pref-teacherName" value={prefs.teacherName}
            onChange={(e) => setPrefs((p) => ({ ...p, teacherName: e.target.value }))} />
        </div>
        {sel("اللهجة العربية", "dialect", ["مصري", "سعودي", "خليجي", "شامي", "فصحى مبسطة"])}
        {sel("أسلوب الشرح", "explainStyle", ["خطوة بخطوة بأمثلة", "مختصر ومباشر", "بالأسئلة والحوار", "بقصص ومواقف من الحياة"])}
        {sel("سرعة الشرح", "speed", ["بطيئة ومتأنية", "متوسطة", "سريعة"])}
        {sel("مستوى الصعوبة", "difficulty", ["حسب مستواي", "سهل", "متوسط", "متقدم وتحديات"])}
        {sel("شخصية التدريس", "personality", ["مشجع وصبور", "حازم وجاد", "مرح وخفيف", "دقيق وأكاديمي"])}
        {sel("الشرح البصري", "visual", ["أمثلة وجداول عند الحاجة", "جداول وخرائط ذهنية كتير", "نص بس من غير جداول"])}
        <div>
          <label className="text-sm font-bold" htmlFor="pref-voiceRate">
            سرعة صوت المدرس: {arNum(prefs.voiceRate)}٪
          </label>
          <input id="pref-voiceRate" type="range" min={60} max={140} step={5}
            value={prefs.voiceRate}
            onChange={(e) => setPrefs((p) => ({ ...p, voiceRate: Number(e.target.value) }))} />
        </div>
        <button type="button" className="btn-grad rounded-2xl px-5 py-3 font-black disabled:opacity-60 sm:col-span-2"
          disabled={savePrefs.isPending} onClick={() => savePrefs.mutate()}>
          {savePrefs.isPending ? "بيحفظ…" : "احفظ تخصيص مدرسي"}
        </button>
      </div>

      <SectionTitle sub="مادة ومستوى وهدف ولغة وصعوبة — ويطلع لك كورس كامل يتحفظ في حسابك وتكمل فيه.">
        <Icon name="sparkles" size={24} className="text-[var(--accent-strong)]" /> مولّد الكورسات
      </SectionTitle>
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-bold" htmlFor="course-subject">المادة أو الموضوع</label>
          <input {...FIELDS.generateCourse.subject} id="course-subject" value={course.subject}
            onChange={(e) => setCourse((c) => ({ ...c, subject: e.target.value }))}
            placeholder="مثلًا: التيار الكهربي، أو Python من الصفر" />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="course-level">المستوى</label>
          <input {...FIELDS.generateCourse.level} id="course-level" value={course.level}
            onChange={(e) => setCourse((c) => ({ ...c, level: e.target.value }))} />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="course-goal">هدفك</label>
          <input {...FIELDS.generateCourse.goal} id="course-goal" value={course.goal}
            onChange={(e) => setCourse((c) => ({ ...c, goal: e.target.value }))}
            placeholder="مثلًا: أقفل أسئلة الكهرباء في الامتحان" />
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="course-difficulty">الصعوبة</label>
          <select id="course-difficulty" value={course.difficulty}
            onChange={(e) => setCourse((c) => ({ ...c, difficulty: e.target.value }))}>
            {["سهلة", "متوسطة", "متقدمة"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <button type="button" className="btn-grad rounded-2xl px-5 py-3 font-black disabled:opacity-60 sm:col-span-2"
          disabled={genCourse.isPending || !course.subject.trim()}
          onClick={() => genCourse.mutate()}>
          {genCourse.isPending ? "بيولّد الكورس…" : "ولّد الكورس واحفظه في حسابي"}
        </button>
      </div>
      {courseBody && (
        <div className="card mt-3 p-4"><p className="prose-ai leading-8">{courseBody}</p></div>
      )}
      {courses.data && courses.data.courses.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="font-black">كورساتك المحفوظة</p>
          {courses.data.courses.map((c) => (
            <details key={c.id} className="card p-4">
              <summary className="cursor-pointer font-black">{c.title}
                {c.goal ? <span className="block text-sm font-semibold text-[var(--dim)]">{c.goal}</span> : null}
              </summary>
              <p className="prose-ai mt-2 leading-8">{c.body}</p>
              <button type="button" className="chip mt-3 px-4 py-2 text-sm font-black text-[var(--bad)]"
                onClick={() => delCourse.mutate(c.id)}>احذف الكورس</button>
            </details>
          ))}
        </div>
      )}

      <SectionTitle sub="المدعوم فعلًا: ملف نصي TXT/MD لحد ٢٠٠ كيلوبايت، أو صورة JPG/PNG لصفحة، أو لصق النص. PDF وWord لسه مش مدعومين.">
        <Icon name="folder" size={24} className="text-[var(--accent-strong)]" /> تحليل المستندات
      </SectionTitle>
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="تحويل المستند إلى">
          {([["lesson", "درس منظم"], ["summary", "ملخص"], ["questions", "بنك أسئلة"],
            ["flashcards", "بطاقات"], ["mindmap", "خريطة ذهنية"], ["plan", "خطة مراجعة"]] as const)
            .map(([v, label]) => (
              <button key={v} type="button" aria-pressed={docKind === v}
                onClick={() => setDocKind(v)}
                className={`rounded-full px-4 py-2 text-sm font-black ${docKind === v ? "btn-grad" : "chip"}`}>
                {label}
              </button>
            ))}
        </div>
        <label htmlFor="doc-file" className="chip inline-flex cursor-pointer px-4 py-2 text-sm font-black text-[var(--accent-strong)]">
          <span className="flex items-center gap-1.5"><Icon name="download" size={17} /> ارفع ملفًا نصيًا أو صورة صفحة</span>
        </label>
        <input id="doc-file" type="file" accept=".txt,.md,text/plain,image/jpeg,image/png" className="sr-only"
          aria-label="رفع مستند تعليمي"
          onChange={(e) => { void onDocFile(e.target.files?.[0]); e.target.value = ""; }} />
        <div>
          <label className="text-sm font-bold" htmlFor="doc-text">أو الصق نص المستند</label>
          <textarea {...FIELDS.analyzeDocument.text} id="doc-text" rows={4} value={docText}
            onChange={(e) => setDocText(e.target.value)}
            placeholder="الصق نص الدرس أو الملخص هنا…" />
        </div>
        <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black disabled:opacity-60"
          disabled={analyze.isPending || !docText.trim()} onClick={() => analyze.mutate(undefined)}>
          {analyze.isPending ? "بيحلّل المستند…" : "حوّل المستند"}
        </button>
        {docResult && <p className="prose-ai rounded-xl bg-[var(--surface2)] px-4 py-3 leading-8">{docResult}</p>}
      </div>

      <SectionTitle sub="اللي المنصة فاكراه عنك: تفضيلاتك وتقدمك — شوفه وعدّله من فوق أو امسحه.">
        <Icon name="brain" size={24} className="text-[var(--accent-strong)]" /> ذاكرة معرفة
      </SectionTitle>
      <div className="card p-4">
        {memory.isPending ? <Spinner /> : memory.data ? (
          <>
            <ul className="space-y-1.5 leading-7">
              <li>باقتك: <strong>{memory.data.plan}</strong> — حد الذكاء الاصطناعي اليومي: {arNum(prefsQ.data?.dailyLimit ?? 0)} مرة</li>
              <li>مدرسك: <strong>{memory.data.teacherName}</strong> ({memory.data.specialist === "auto" ? "تحويل تلقائي للمتخصص" : `مدرس ${memory.data.specialist}`}) — اللهجة: {memory.data.dialect}</li>
              <li>محادثات محفوظة: {arNum(memory.data.aiMessages)} رسالة — كورسات مولّدة: {arNum(memory.data.courses)} — محاولات حل: {arNum(memory.data.attempts)}</li>
              <li>نقاطك: {arNum(memory.data.xp)} XP — سلسلة مذاكرة: {arNum(memory.data.streak)} يوم</li>
            </ul>
            <button type="button" className="chip mt-3 px-4 py-2 text-sm font-black text-[var(--bad)]"
              disabled={clearMemory.isPending} onClick={() => clearMemory.mutate()}>
              امسح ذاكرتي (المحادثات وتفضيلات المدرس)
            </button>
          </>
        ) : <p className="text-sm text-[var(--dim)]">الذاكرة مش متاحة دلوقتي.</p>}
      </div>

      <SectionTitle sub="المحتوى الأساسي لثالثة إعدادي متاح للكل. الباقات بتزود حد استخدام الذكاء الاصطناعي اليومي وبتتظبط من لوحة التحكم.">
        <Icon name="crown" size={24} className="text-[var(--accent-strong)]" /> الباقات
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["FREE", "٤٠ مرة AI يوميًا"], ["PLUS", "١٢٠ مرة AI يوميًا"],
          ["EXTRA", "٢٥٠ مرة AI يوميًا"], ["PRO", "٥٠٠ مرة AI يوميًا"]] as const).map(([plan, hint]) => (
          <div key={plan} className={`card p-4 text-center ${prefsQ.data?.plan === plan ? "!border-2 !border-[var(--accent)]" : ""}`}>
            <p className="text-lg font-black" dir="ltr">{plan}</p>
            <p className="mt-1 text-sm font-semibold text-[var(--dim)]">{hint}</p>
            {prefsQ.data?.plan === plan
              ? <p className="mt-2 font-black text-[var(--accent-strong)]">باقتك الحالية</p>
              : <p className="mt-2 text-xs font-bold text-[var(--dim)]">الدفع محتاج إعداد من صاحب المنصة — لسه مش مربوط</p>}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="chip px-4 py-2 text-sm font-black" onClick={() => nav({ tab: "exams" })}>
          نظام امتحانات AI
        </button>
        <button type="button" className="chip px-4 py-2 text-sm font-black" onClick={() => nav({ tab: "academy" })}>
          MAARIFA ACADEMY
        </button>
        <button type="button" className="chip px-4 py-2 text-sm font-black" onClick={() => nav({ tab: "code" })}>
          MAARIFA CODE — مكان تجربة الأكواد
        </button>
        <button type="button" className="chip px-4 py-2 text-sm font-black" onClick={() => nav({ tab: "planner" })}>
          خطط المذاكرة
        </button>
      </div>
    </div>
  );
}
