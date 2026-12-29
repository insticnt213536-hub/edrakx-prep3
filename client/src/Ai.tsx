import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fileToBase64 } from "./api";
import { api, type ApiResponse } from "./api";

// حدود الحقول يفرضها السيرفر بنفس مخططات Zod؛ النسخة المستقلة لا تحتاج خصائص إضافية على المدخلات.
const FIELDS: any = new Proxy({}, { get: () => FIELDS });
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, useApp } from "./lib";

type Boot = ApiResponse<typeof api, "getBootstrap">;

const MODES = [
  { id: "teacher", label: "🧑‍🏫 مدرس AI", hint: "اشرح لي أي درس من الصفر" },
  { id: "solver", label: "🧮 حلّال مسائل", hint: "ابعت مسألة نص أو صورة وهيتحل خطوة بخطوة" },
  { id: "explain", label: "💡 اشرح بطريقة تانية", hint: "لو الشرح الأول ما وصلش" },
  { id: "revision", label: "📝 مراجعة سريعة", hint: "ملخص وأهم النقاط والغلطات الشائعة" },
  { id: "teachback", label: "🎓 علّمني إنت", hint: "اشرح الفكرة بكلامك وEdrak AI هيقيّمك" },
] as const;
type Mode = (typeof MODES)[number]["id"];

export function AiHome({ boot, preset, subject }: { boot: Boot; preset?: string; subject?: string }) {
  const { token, requireAuth } = useApp();
  const [mode, setMode] = useState<Mode>("teacher");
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
      subject: subj, style,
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
      setLocalMsgs((m) => [...m, { role: "ai", body: `🔍 تحليل نقاط الضعف\n\n${r.report}` }]);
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
      setMode("solver");
    } catch {
      setError("ما قدرناش نقرأ الصورة، جرّب صورة JPG أو PNG.");
    }
  };

  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="text-2xl font-black">🧠 Edrak AI</h1>
        <p className="mt-1 text-sm opacity-90">
          مدرسك الذكي لمنهج ثالثة إعدادي: شرح، حل مسائل بالصور، مراجعة، وتحليل نقاط ضعفك
          من أخطائك الحقيقية.
        </p>
        {remaining !== null && (
          <p className="mt-2 text-xs font-bold opacity-90">
            باقي لك {arNum(remaining)} استخدام النهاردة (مجاني)
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="وضع Edrak AI">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`rounded-full px-3 py-2 text-sm font-bold ${mode === m.id ? "btn-grad" : "chip"}`}>
            {m.label}
          </button>
        ))}
        <button type="button" className="chip rounded-full px-3 py-2 text-sm font-bold"
          disabled={weakness.isPending}
          onClick={() => { if (!token) { requireAuth({ tab: "ai" }); return; } weakness.mutate(); }}>
          🔍 حلّل نقاط ضعفي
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
      </div>

      <div className="mt-4 space-y-3" aria-live="polite">
        {messages.length === 0 && !history.isPending && (
          <Empty icon="🧠" title="اسأل Edrak AI أي حاجة في المنهج"
            hint="مثال: اشرح لي قانون أوم، أو ابعت صورة مسألة رياضيات وهيتحل لك خطوة بخطوة." />
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[92%] rounded-3xl px-4 py-3 sm:max-w-[80%] ${
              m.role === "user" ? "btn-grad rounded-br-md" : "card rounded-bl-md"}`}>
              {m.role === "ai" && (
                <p className="mb-1 text-xs font-black text-[var(--accent)]">Edrak AI</p>
              )}
              <div className="prose-ai">{m.body}</div>
            </div>
          </div>
        ))}
        {(send.isPending || weakness.isPending) && (
          <div className="flex justify-end">
            <div className="card rounded-3xl rounded-bl-md px-4 py-3">
              <span className="pulse-soft font-bold">Edrak AI بيفكّر… 🧠</span>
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
          📷
          <input type="file" accept="image/jpeg,image/png" className="hidden"
            aria-label="اختيار صورة مسألة"
            onChange={(e) => onPickImage(e.target.files?.[0])} />
        </label>
        <textarea {...FIELDS.aiChat.message} value={message} onChange={(e) => setMessage(e.target.value)} rows={2}
          aria-label="سؤالك لـ Edrak AI"
          placeholder={mode === "teachback" ? "اشرح الفكرة بكلامك هنا…" : "اكتب سؤالك أو المسألة هنا…"} />
        <button type="submit" className="btn-grad shrink-0 rounded-2xl px-5 py-3 font-black"
          disabled={send.isPending}>
          ابعت
        </button>
      </form>
      <p className="mt-2 text-xs text-[var(--dim)]">
        إجابات Edrak AI مولّدة بالذكاء الاصطناعي وممكن تغلط؛ راجعها دايمًا مع كتاب المدرسة،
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
  const [exam, setExam] = useState<null | { text: string; options: string[]; correct: number; explanation: string }[]>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<null | { scorePct: number; xpEarned: number }>(null);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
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
      token: token ?? undefined, subject, topic, count, difficulty,
    }),
    onSuccess: (r) => {
      setExam(r.questions); setAnswers({}); setResult(null);
      startedRef.current = Date.now(); setSeconds(0); setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });

  const submit = useMutation({
    mutationFn: async () => {
      const qs = exam ?? [];
      const correct = qs.filter((q, i) => answers[i] === q.correct).length;
      const mistakes = qs.flatMap((q, i) =>
        answers[i] !== undefined && answers[i] !== q.correct
          ? [{ question: q.text, correctAnswer: q.options[q.correct] ?? "", myAnswer: q.options[answers[i] ?? 0] ?? "" }]
          : []);
      return api.submitAttempt({
        token: token ?? undefined, kind: "ai_exam", subject,
        ref: topic || "عام", title: `امتحان تدريبي AI — ${subject}${topic ? ` (${topic})` : ""}`,
        answers: [], clientTotal: qs.length, clientCorrect: correct, mistakes,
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
      <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-4 text-lg font-black"
        onClick={() => nav({ tab: "models" })}>
        📋 امتحان على نموذج استرشادي رسمي بمؤقّت
      </button>

      <SectionTitle sub="أسئلة مولّدة بالذكاء الاصطناعي للتدريب — ليست أسئلة رسمية">
        🤖 امتحان تدريبي بالذكاء الاصطناعي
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
            <span className="font-black">⏱ {mm}:{ss}</span>
            <div className="flex-1">
              <ProgressBar pct={(Object.keys(answers).length / exam.length) * 100} />
            </div>
            <span className="font-black">{arNum(Object.keys(answers).length)}/{arNum(exam.length)}</span>
          </div>
          {result && (
            <div className="hero-grad mt-4 rounded-3xl px-5 py-6 text-center" role="status">
              <p className="text-5xl font-black">{arNum(result.scorePct)}٪</p>
              <p className="mt-2 font-bold">وكسبت {arNum(result.xpEarned)} نقطة XP ⭐ — الغلطات اتسجلت في دفتر أخطائك</p>
            </div>
          )}
          <div className="mt-4 space-y-4">
            {exam.map((q, qi) => (
              <article key={qi} className="card p-4" aria-label={`سؤال ${qi + 1}`}>
                <p className="font-bold leading-8">
                  <span className="btn-grad ms-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-black">
                    {arNum(qi + 1)}
                  </span>
                  {q.text}
                </p>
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
                        {opt}{result && oi === q.correct ? " ✓" : ""}
                      </button>
                    );
                  })}
                </div>
                {result && (
                  <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 text-sm leading-7">
                    <span className="font-black text-[var(--accent)]">الشرح: </span>{q.explanation}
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

      <SectionTitle>🗂 سجل محاولاتي</SectionTitle>
      {!token ? (
        <Empty icon="🔐" title="سجّل دخولك عشان تشوف سجل محاولاتك"
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={() => requireAuth({ tab: "exams" })}>تسجيل الدخول</button>} />
      ) : attempts.isPending ? <Spinner />
      : (attempts.data?.attempts.length ?? 0) === 0 ? (
        <Empty icon="📝" title="لسه ما حلّيتش حاجة" hint="حل أول نموذج استرشادي وهتلاقي نتيجتك هنا." />
      ) : (
        <div className="space-y-2">
          {attempts.data?.attempts.map((a) => (
            <div key={a.id} className="card flex items-center gap-3 p-3">
              <span className="text-2xl" aria-hidden>
                {a.kind === "daily" ? "🌟" : a.kind === "ai_exam" ? "🤖" : "📋"}
              </span>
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
    </div>
  );
}
