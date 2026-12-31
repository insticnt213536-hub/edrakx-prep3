import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./api";
import { api, type ApiResponse } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, SubTabs, useApp, MathText, WrittenGrade, AiOrb } from "./lib";
import { PersonalTeacher } from "./Teacher";
import { AiEcosystem } from "./EcosystemAi";
import { Icon } from "./icons";

type Boot = ApiResponse<typeof api, "getBootstrap">;

const MODES = [
  { id: "teacher", icon: "teacher", label: "Teacher — تدريس خطوة بخطوة", hint: "هيعلّمك الدرس من الصفر ويسألك سؤال فهم" },
  { id: "explain", icon: "lightbulb", label: "Explain — شرح مبسط", hint: "شرح بطريقة تانية وبمثال بسيط لو الأول ما وصلش" },
  { id: "solve", icon: "calculator", label: "Solve — حل مسائل", hint: "ابعت مسألة نص أو صورة وهيتحل خطوة بخطوة" },
  { id: "ask", icon: "search", label: "Ask — اسأل أي معلومة", hint: "إجابة مباشرة وبسيطة على سؤالك" },
  { id: "quiz", icon: "exams", label: "Quiz — اختبرني", hint: "هيعملك اختبار قصير وتصحيحه بعد ما تجاوب" },
  { id: "revision", icon: "revision", label: "Revision — مراجعة ذكية", hint: "ملخص وأهم النقاط والغلطات الشائعة" },
  { id: "analyze", icon: "analytics", label: "Analyze — تحليل مستواي", hint: "اكتب نتائجك أو غلطاتك وهيحلّل نقاط ضعفك" },
  { id: "summarize", icon: "book", label: "Summarize — تلخيص", hint: "الصق نصًا أو اطلب تلخيص درس في نقاط مركزة" },
  { id: "teachback", icon: "gradcap", label: "Teach Me Back — علّمني إنت", hint: "اشرح الفكرة بكلامك وMa3refa AI هيقيّم فهمك" },
  { id: "programmer", icon: "code", label: "AI Programmer — مساعد برمجة", hint: "اكتب كود أو الصق كودك وهيشرحه ويصلح أخطاءه" },
  { id: "research", icon: "search", label: "AI Research — مساعد بحث", hint: "بحث منظم بيفرّق بين المؤكد وغير المؤكد من غير اختراع مصادر" },
  { id: "translator", icon: "languages", label: "AI Translator — ترجمة", hint: "الصق نصًا واطلب ترجمته لأي لغة مع شرح الكلمات الصعبة" },
  { id: "planner", icon: "planner", label: "AI Planner — مخطط تعلم", hint: "خطة مذاكرة أو تعلم بالأيام حسب وقتك المتاح" },
  { id: "projects", icon: "rocket", label: "AI Projects — مساعد مشروعات", hint: "خطط مشروعك خطوة بخطوة وخد أول خطوة عملية" },
  { id: "career", icon: "target", label: "AI Career — مساعد مهني", hint: "اكتشف المسارات المهنية والمهارات اللي تبدأها من دلوقتي" },
  { id: "creative", icon: "palette", label: "AI Creative — مساعد إبداعي", hint: "حوّل فكرتك لمحتوى أو مشروع أو تصميم بخطة تنفيذ" },
  { id: "writing", icon: "pen", label: "AI Writing — مساعد كتابة", hint: "مقالات وتقارير وموضوعات تعبير ببنية واضحة وشرح" },
  { id: "whatif", icon: "sparkles", label: "What If — ماذا لو؟", hint: "استكشف أسئلة افتراضية علمية: ماذا لو اختفت الجاذبية؟" },
  { id: "multiagent", icon: "users", label: "AI Team — فريق وكلاء", hint: "مدرس وباحث ومخطط ومراجع بيشتغلوا معًا على مهمتك" },
  { id: "reverse", icon: "reset", label: "Reverse Learning — تعلم عكسي", hint: "قول هدفك أو مشروعك، وهيستخرج لك المهارات اللازمة بالترتيب" },
] as const;
const LEVELS = [
  { id: "simple", label: "مبسط" }, { id: "beginner", label: "مبتدئ" },
  { id: "intermediate", label: "متوسط" }, { id: "advanced", label: "متقدم" },
  { id: "pro", label: "احترافي" },
] as const;
type Level = (typeof LEVELS)[number]["id"];
type Mode = (typeof MODES)[number]["id"];

export function AiHome({ boot, preset, subject, initialMode }: { boot: Boot; preset?: string; subject?: string; initialMode?: string }) {
  const { token, requireAuth, term } = useApp();
  const [mode, setMode] = useState<Mode>(() => MODES.some((m) => m.id === initialMode) ? initialMode as Mode : "teacher");
  const [level, setLevel] = useState<Level>("intermediate");
  const [style, setStyle] = useState<"masri" | "fusha">("masri");
  const [subj, setSubj] = useState(subject ?? "");
  const [message, setMessage] = useState(preset ?? "");
  const [error, setError] = useState("");
  const [image, setImage] = useState<{ dataBase64: string; mimeType: string; preview: string } | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [localMsgs, setLocalMsgs] = useState<{ role: string; body: string }[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const history = useQuery({
    queryKey: ["ai-history", token],
    queryFn: () => api.aiHistory({ token: token ?? undefined }),
    enabled: !!token,
  });
  const messages = [...(history.data?.messages ?? []), ...localMsgs];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: () => api.aiChat({
      token: token ?? undefined, mode, message: message.trim(),
      subject: subj, style, term, level,
      image: image ? { dataBase64: image.dataBase64, mimeType: image.mimeType } : undefined,
    }),
    onMutate: () => {
      setLocalMsgs((m) => [...m, { role: "user", body: message.trim() }]);
      setMessage(""); setImage(null); setError("");
    },
    onSuccess: (r) => {
      setLocalMsgs((m) => [...m, { role: "ai", body: r.reply }]);
      setRemaining(r.remaining);
    },
    onError: (e) => setError(errMsg(e)),
  });

  const weakness = useMutation({
    mutationFn: () => api.aiWeakness({ token: token ?? undefined }),
    onSuccess: (r) => {
      setLocalMsgs((m) => [...m, { role: "ai", body: `تحليل نقاط الضعف\n\n${r.report}` }]);
      setRemaining(r.remaining);
    },
    onError: (e) => setError(errMsg(e)),
  });

  const onPickImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { dataBase64, mimeType } = await fileToBase64(file);
      setImage({ dataBase64, mimeType, preview: URL.createObjectURL(file) });
      if (!message) setMessage("حل المسألة اللي في الصورة دي خطوة بخطوة واشرح كل خطوة.");
      setMode("solve");
    } catch {
      setError("ما قدرناش نقرأ الصورة، جرّب صورة JPG أو PNG.");
    }
  };

  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="flex items-center gap-3 text-2xl font-black"><AiOrb size={40} state={send.isPending ? "processing" : "idle"} /> Ma3refa AI</h1>
        <p className="mt-1 text-sm opacity-90">
          مدرسك الذكي لمنهج ثالثة إعدادي: شرح، حل مسائل بالصور، مراجعة، وتحليل نقاط ضعفك
          من أخطائك الحقيقية.
        </p>
        {remaining !== null && (
          <p className="mt-2 text-xs font-bold opacity-90">
            باقي لك {arNum(remaining)} استخدام النهاردة في باقتك
          </p>
        )}
      </div>

      <PersonalTeacher compact />

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="وضع Ma3refa AI">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold ${mode === m.id ? "btn-grad" : "chip"}`}>
            <Icon name={m.icon} size={16} /> {m.label}
          </button>
        ))}
        <button type="button" className="chip flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold"
          disabled={weakness.isPending}
          onClick={() => { if (!token) { requireAuth({ tab: "ai" }); return; } weakness.mutate(); }}>
          <Icon name="search" size={16} /> حلّل نقاط ضعفي
        </button>
      </div>
      <p className="mt-2 text-sm text-[var(--dim)]">{MODES.find((m) => m.id === mode)?.hint}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-sm font-bold" htmlFor="ai-subject">المادة</label>
        <select id="ai-subject" className="!w-auto" value={subj} onChange={(e) => setSubj(e.target.value)}>
          <option value="">أي مادة</option>
          {boot.subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
        <div className="flex gap-1" role="group" aria-label="أسلوب الشرح">
          {([["masri", "بالمصرية"], ["fusha", "بالفصحى"]] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={style === v} onClick={() => setStyle(v)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold ${style === v ? "btn-grad" : "chip"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="مستوى الشرح">
          <span className="text-sm font-bold">مستوى الشرح:</span>
          {LEVELS.map((l) => (
            <button key={l.id} type="button" aria-pressed={level === l.id}
              onClick={() => setLevel(l.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold ${level === l.id ? "btn-grad" : "chip"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3" aria-live="polite">
        {messages.length === 0 && !history.isPending && (
          <Empty icon="ai" title="اسأل Ma3refa AI أي حاجة في المنهج"
            hint="مثال: اشرح لي قانون أوم، أو ابعت صورة مسألة رياضيات وهيتحل لك خطوة بخطوة." />
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[92%] rounded-3xl px-4 py-3 sm:max-w-[80%] ${
              m.role === "user" ? "btn-grad rounded-br-md" : "card rounded-bl-md"}`}>
              {m.role === "ai" && (
                <p className="mb-1 text-xs font-black text-[var(--accent-strong)]">Ma3refa AI</p>
              )}
              <div className="prose-ai">{m.body}</div>
            </div>
          </div>
        ))}
        {(send.isPending || weakness.isPending) && (
          <div className="flex justify-end">
            <div className="card rounded-3xl rounded-bl-md px-4 py-3">
              <span className="pulse-soft flex items-center gap-2 font-bold"><Icon name="ai" size={18} /> Ma3refa AI بيفكّر…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <ErrorNote message={error} />
      {image && (
        <div className="mt-3 flex items-center gap-3">
          <img src={image.preview} alt="صورة المسألة المرفقة" className="h-16 w-16 rounded-xl object-cover" />
          <button type="button" className="chip px-3 py-2 text-sm font-bold"
            onClick={() => setImage(null)}>شيل الصورة</button>
        </div>
      )}
      <form className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!message.trim()) { setError("اكتب سؤالك الأول."); return; }
          if (!token) { requireAuth({ tab: "ai" }); return; }
          send.mutate();
        }}>
        <label className="chip flex cursor-pointer items-center px-3 py-3 font-bold" aria-label="إرفاق صورة مسألة">
          <Icon name="camera" size={20} />
          <input type="file" accept="image/jpeg,image/png" className="hidden"
            aria-label="اختيار صورة مسألة"
            onChange={(e) => onPickImage(e.target.files?.[0])} />
        </label>
        <textarea {...FIELDS.aiChat.message} value={message} onChange={(e) => setMessage(e.target.value)} rows={2}
          aria-label="سؤالك لـ Ma3refa AI"
          placeholder={mode === "teachback" ? "اشرح الفكرة بكلامك هنا…" : "اكتب سؤالك أو المسألة هنا…"} />
        <button type="submit" className="btn-grad shrink-0 rounded-2xl px-5 py-3 font-black"
          disabled={send.isPending}>
          ابعت
        </button>
      </form>
      <AiEcosystem />
      <p className="mt-6 text-xs text-[var(--dim)]">
        إجابات Ma3refa AI مولّدة بالذكاء الاصطناعي وممكن تغلط؛ راجعها دايمًا مع كتاب المدرسة،
        وهي منفصلة تمامًا عن النماذج الاسترشادية الرسمية وحلولها.
      </p>
    </div>
  );
}

/* ---------- مركز الامتحانات: توليد تدريبي + سجل المحاولات ---------- */
export function ExamsHome({ boot }: { boot: Boot }) {
  const { token, nav, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState(boot.subjects[3]?.name ?? "العلوم");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<"سهل" | "متوسط" | "صعب">("متوسط");
  const [qtype, setQtype] = useState<"mixed" | "mcq" | "truefalse" | "complete" | "essay">("mixed");
  const [exam, setExam] = useState<null | { type: string; text: string; options: string[]; correct: number; answer: string; explanation: string }[]>(null);
  const [examId, setExamId] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [written, setWritten] = useState<Record<number, string>>({});
  const [selfGrades, setSelfGrades] = useState<Record<number, string>>({});
  const [essayGrades, setEssayGrades] = useState<Record<number, string>>({});
  const [result, setResult] = useState<null | { scorePct: number; xpEarned: number }>(null);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [tab, setTab] = useState("exam");
  const startedRef = useRef(0);

  const attempts = useQuery({
    queryKey: ["attempts", token],
    queryFn: () => api.getAttempts({ token: token ?? undefined }),
    enabled: !!token,
  });

  useEffect(() => {
    if (!exam || result) return;
    const t = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [exam, result]);

  const generate = useMutation({
    mutationFn: () => api.aiExam({
      token: token ?? undefined, subject, topic, count, difficulty, qtype,
    }),
    onSuccess: (r) => {
      setExam(r.questions); setExamId(r.examId); setAnswers({}); setWritten({}); setSelfGrades({}); setEssayGrades({}); setResult(null);
      startedRef.current = Date.now(); setSeconds(0); setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });

  const submit = useMutation({
    mutationFn: async () => {
      const qs = exam ?? [];
      const isOpen = (q: (typeof qs)[number]) => q.type === "complete" || q.type === "essay" || q.options.length === 0;
      /* التصحيح على السيرفر من نسخته المحفوظة من الامتحان؛
         هنا بنبعت الإجابات بس، مش النتيجة. */
      const mistakes = qs.flatMap((q, i) =>
        isOpen(q) && selfGrades[i] === "wrong"
          ? [{ question: q.text, correctAnswer: q.answer, myAnswer: written[i] ?? "" }]
          : []);
      return api.submitAttempt({
        token: token ?? undefined, kind: "ai_exam", subject,
        examId,
        answers: qs.map((q, i) => ({
          num: String(i),
          chosen: answers[i] ?? -1,
          selfGrade: (isOpen(q) ? (selfGrades[i] ?? "") : "") as "correct" | "partial" | "wrong" | "",
        })),
        elapsedSeconds: Math.floor((Date.now() - startedRef.current) / 1000),
        mistakes,
      });
    },
    onSuccess: (r) => {
      setResult({ scorePct: r.scorePct, xpEarned: r.xpEarned });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["attempts"] });
    },
    onError: (e) => setError(errMsg(e)),
  });


  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div>
      <h1 className="text-2xl font-black">مركز الامتحانات</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        امتحانات النماذج الرسمية بمؤقّت من قسم النماذج، أو ولّد امتحانًا تدريبيًا جديدًا
        بالذكاء الاصطناعي في أي درس.
      </p>
      <SubTabs label="أقسام مركز الامتحانات" value={tab} onChange={setTab} tabs={[
        { id: "exam", label: "امتحان تدريبي", icon: "exams" },
        { id: "history", label: "سجل محاولاتي", icon: "folder" },
      ]} />
      {tab === "exam" && (<>
      <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-4 text-lg font-black"
        onClick={() => nav({ tab: "models" })}>
        <span className="flex items-center justify-center gap-2"><Icon name="models" size={22} /> امتحان على نموذج استرشادي رسمي بمؤقّت</span>
      </button>

      <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
        {["امتحان درس", "امتحان وحدة", "امتحان شهري", "نصف العام", "نهاية العام", "شامل", "محاكاة رسمية", "تحديد مستوى", "عشوائي"].map((t) => (
          <button key={t} type="button" className="chip px-3.5 py-2"
            aria-label={`تجهيز ${t} تدريبي`}
            onClick={() => setTopic(t === "محاكاة رسمية" ? "" : t)}>
            {t}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">
        اختر نوع الامتحان والمادة والموضوع ونوع الأسئلة، وهيتولد امتحان تدريبي بمؤقّت وتصحيح
        وتحليل أخطاء. الامتحانات الرسمية المحاكية الحقيقية هي النماذج الاسترشادية فوق.
      </p>
      <SectionTitle sub="أسئلة مولّدة بالذكاء الاصطناعي للتدريب — ليست أسئلة رسمية">
        <Icon name="bot" size={24} className="text-[var(--accent-strong)]" /> امتحان تدريبي بالذكاء الاصطناعي
      </SectionTitle>
      <div className="card space-y-3 p-4">
        <div>
          <label className="text-sm font-bold" htmlFor="exam-subject">المادة</label>
          <select id="exam-subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {boot.subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="exam-topic">الدرس أو الموضوع (اختياري)</label>
          <input {...FIELDS.aiExam.topic} id="exam-topic" value={topic} onChange={(e) => setTopic(e.target.value)}
            placeholder="مثال: التيار الكهربي — أو سيبه فاضي لامتحان على المادة كلها" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-bold" htmlFor="exam-count">عدد الأسئلة</label>
            <select id="exam-count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 10, 15, 20, 25].map((n) => <option key={n} value={n}>{arNum(n)} سؤال</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-bold" htmlFor="exam-diff">المستوى</label>
            <select id="exam-diff" value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
              {["سهل", "متوسط", "صعب"].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="exam-qtype">نوع الأسئلة</label>
          <select id="exam-qtype" value={qtype}
            onChange={(e) => setQtype(e.target.value as typeof qtype)}>
            <option value="mixed">متنوعة (اختيار من متعدد وصح وخطأ وأكمل وعلل/اذكر/قارن)</option>
            <option value="mcq">اختيار من متعدد</option>
            <option value="truefalse">صح وخطأ</option>
            <option value="complete">أكمل الفراغ</option>
            <option value="essay">مقالية قصيرة (علل — اذكر — قارن — مسائل)</option>
          </select>
        </div>
        <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          disabled={generate.isPending}
          onClick={() => { if (!token) { requireAuth({ tab: "exams" }); return; } generate.mutate(); }}>
          {generate.isPending ? "بيولّد الامتحان…" : "ولّد الامتحان"}
        </button>
      </div>
      <ErrorNote message={error} />

      {exam && (
        <div className="mt-5">
          <div className="card flex items-center gap-3 px-4 py-3">
            <span className="flex items-center gap-1.5 font-black"><Icon name="timer" size={18} /> {mm}:{ss}</span>
            <div className="flex-1">
              <ProgressBar pct={((Object.keys(answers).length + Object.values(written).filter((w) => w.trim()).length) / exam.length) * 100} />
            </div>
            <span className="font-black">{arNum(Object.keys(answers).length + Object.values(written).filter((w) => w.trim()).length)}/{arNum(exam.length)}</span>
          </div>
          {result && (
            <div className="hero-grad mt-4 rounded-3xl px-5 py-6 text-center" role="status">
              <p className="text-5xl font-black">{arNum(result.scorePct)}٪</p>
              <p className="mt-2 font-bold">وكسبت {arNum(result.xpEarned)} نقطة XP — الغلطات اتسجلت في دفتر أخطائك</p>
            </div>
          )}
          <div className="mt-4 space-y-4">
            {exam.map((q, qi) => (
              <article key={qi} className="card p-4" aria-label={`سؤال ${qi + 1}`}>
                <p className="font-bold leading-8">
                  <span className="btn-grad ms-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-black">
                    {arNum(qi + 1)}
                  </span>
                  <MathText text={q.text} />
                </p>
                {(q.type === "complete" || q.type === "essay" || q.options.length === 0) ? (
                  <div className="mt-3">
                    <label className="text-sm font-bold" htmlFor={`exam-written-${qi}`}>إجابتك</label>
                    <textarea {...FIELDS.aiGradeEssay.studentAnswer} id={`exam-written-${qi}`} rows={q.type === "essay" ? 4 : 2}
                      value={written[qi] ?? ""} disabled={!!result}
                      onChange={(e) => setWritten((w) => ({ ...w, [qi]: e.target.value }))}
                      placeholder="اكتب إجابتك هنا قبل ما تشوف الحل…" />
                    {!result && (written[qi] ?? "").trim() && !essayGrades[qi] && (
                      <button type="button" className="btn-grad mt-2 rounded-xl px-4 py-2 text-sm font-black"
                        onClick={() => setEssayGrades((g) => ({ ...g, [qi]: "confirmed" }))}>
                        أكّد إجابتي وقيّمها بالذكاء الاصطناعي
                      </button>
                    )}
                    {essayGrades[qi] && (written[qi] ?? "").trim() && (
                      <WrittenGrade question={q.text} modelAnswer={q.answer}
                        studentAnswer={written[qi] ?? ""} subject={subject}
                        onVerdict={(v) => setSelfGrades((g) => ({ ...g, [qi]: v }))} />
                    )}
                  </div>
                ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, oi) => {
                    const chosen = answers[qi] === oi;
                    let cls = "chip";
                    if (result && oi === q.correct) cls = "border-2 border-[var(--good)] bg-[var(--surface)]";
                    else if (result && chosen) cls = "border-2 border-[var(--bad)] bg-[var(--surface)]";
                    else if (chosen) cls = "btn-grad";
                    return (
                      <button key={oi} type="button" disabled={!!result}
                        aria-pressed={chosen}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={`${cls} rounded-xl px-4 py-3 text-start font-semibold`}>
                        <MathText text={opt} />{result && oi === q.correct && <Icon name="check" size={17} className="ms-1 text-[var(--good)]" />}
                      </button>
                    );
                  })}
                </div>
                )}
                {result && (
                  <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 text-sm leading-7">
                    {q.answer && <><span className="font-black text-[var(--accent-strong)]">الإجابة النموذجية: </span><MathText text={q.answer} /><br /></>}
                    <span className="font-black text-[var(--accent-strong)]">الشرح: </span>{q.explanation}
                  </p>
                )}
              </article>
            ))}
          </div>
          {!result && (
            <button type="button" className="btn-grad mt-5 w-full rounded-2xl px-5 py-4 text-lg font-black"
              disabled={submit.isPending} onClick={() => submit.mutate()}>
              سلّم الامتحان وصحّح
            </button>
          )}
        </div>
      )}

      </>)}
      {tab === "history" && (<>
      <SectionTitle><Icon name="folder" size={24} className="text-[var(--accent-strong)]" /> سجل محاولاتي</SectionTitle>
      {!token ? (
        <Empty icon="lock" title="سجّل دخولك عشان تشوف سجل محاولاتك"
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={() => requireAuth({ tab: "exams" })}>تسجيل الدخول</button>} />
      ) : attempts.isPending ? <Spinner />
      : (attempts.data?.attempts.length ?? 0) === 0 ? (
        <Empty icon="exams" title="لسه ما حلّيتش حاجة" hint="حل أول نموذج استرشادي وهتلاقي نتيجتك هنا." />
      ) : (
        <div className="space-y-2">
          {attempts.data?.attempts.map((a) => (
            <div key={a.id} className="card flex items-center gap-3 p-3">
              <span className="text-[var(--accent-strong)]" aria-hidden><Icon name={a.kind === "daily" ? "sparkles" : a.kind === "ai_exam" ? "bot" : "models"} size={24} /></span>
              <div className="flex-1">
                <p className="font-bold leading-tight">{a.title}</p>
                <p className="text-xs text-[var(--dim)]">
                  {new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
                    .format(new Date(a.createdAt))}
                </p>
              </div>
              <span className={`font-black ${a.scorePct >= 65 ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
                {arNum(a.scorePct)}٪
              </span>
            </div>
          ))}
        </div>
      )}
      </>)}
    </div>
  );
}
