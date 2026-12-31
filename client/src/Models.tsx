import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, subjectColor, useApp, MathText, StepExplain, WrittenGrade } from "./lib";
import { Celebrate, ShareResultButton } from "./SectionArt";
import { Icon } from "./icons";
import { FIGURE_COUNT, SCIENCE_FIGURE_COUNT, QuestionFigure, hasFigure } from "./Figures";

type Boot = ApiResponse<typeof api, "getBootstrap">;
type Subject = Boot["subjects"][number];
type ModelData = ApiResponse<typeof api, "getModel">;
type Q = Extract<ModelData["items"][number], { type: "question" }>;

const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

export function ModelsHome({ boot }: { boot: Boot }) {
  const { nav, term, setTerm } = useApp();
  const [filter, setFilter] = useState<"all" | "added" | "not">("all");
  const subjects = boot.subjects.filter((s) =>
    filter === "all" ? true : filter === "added" ? s.added : !s.added);
  if (term === 2) return (
    <div>
      <h1 className="text-2xl font-black">النماذج الاسترشادية — الترم الثاني</h1>
      <div className="mt-4">
        <Empty icon="models" title="نماذج الترم الثاني لسه منزلتش"
          hint="النماذج الاسترشادية الرسمية للترم الثاني ما صدرتش لحد دلوقتي، فمش هنعرض نماذج الترم الأول على إنها ترم ثاني. ارجع للترم الأول من الإعدادات أو من الزرار اللي تحت عشان تحل نماذجه."
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
            onClick={() => setTerm(1)}>ارجع لنماذج الترم الأول</button>} />
      </div>
    </div>
  );
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="text-2xl font-black">النماذج الاسترشادية الرسمية</h1>
        <p className="mt-1 text-sm opacity-90">
          الصف الثالث الإعدادي ٢٠٢٦/٢٠٢٧ — مكتوبة نصيًا بالكامل داخل المنصة، بحل كل سؤال وتصحيح فوري.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
          <span className="rounded-full on-navy-chip px-3 py-1.5">{arNum(boot.totals.models)} نموذجًا</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">{arNum(boot.totals.questions)} سؤال</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">١٨ لكل مادة أساسية (Math للغات ١٧)</span>
          <span className="rounded-full on-navy-chip px-3 py-1.5">١٥ لغير المضافة للمجموع</span>
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 font-black text-[var(--on-accent)]">
            <Icon name="image" size={16} /> {arNum(FIGURE_COUNT)} سؤال كان معتمد على رسم وبقى رسمه موجود معاه
          </span>
          <span className="flex items-center gap-1.5 rounded-full on-navy-chip px-3 py-1.5 font-black">
            <Icon name="science" size={16} /> خرائط ورسوم العلوم: {arNum(SCIENCE_FIGURE_COUNT)} سؤال علوم معاه خريطة أو رسم توضيحي
          </span>
        </div>
      </div>

      <div className="mt-5 flex gap-2" role="group" aria-label="تصفية المواد">
        {([["all", "كل المواد"], ["added", "المضافة للمجموع"], ["not", "غير المضافة"]] as const).map(([v, label]) => (
          <button key={v} type="button" onClick={() => setFilter(v)}
            aria-pressed={filter === v}
            className={`rounded-full px-4 py-2 text-sm font-bold ${filter === v ? "btn-grad" : "chip"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((s) => (
          <button key={s.id} type="button"
            onClick={() => nav({ tab: "models", subject: s.id })}
            className="card subject-accent p-4 text-start transition hover:-translate-y-0.5"
            style={{ "--subj": s.color } as CSSProperties}
            aria-label={`نماذج ${s.name}`}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ background: `color-mix(in srgb, ${s.color} 14%, transparent)`, color: s.color }} aria-hidden><Icon name={s.icon} size={26} /></span>
              <div>
                <p className="font-black leading-tight">{s.name}</p>
                <p className="text-xs text-[var(--dim)]">{s.added ? "مادة أساسية مضافة للمجموع" : "غير مضافة للمجموع"}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
              <span className="chip px-2.5 py-1">{arNum(s.models)} نموذجًا</span>
              <span className="chip px-2.5 py-1">{arNum(s.questions)} سؤال</span>
              <span className="chip px-2.5 py-1">{arNum(s.mcq)} اختيار من متعدد</span>
              <span className="chip px-2.5 py-1">{arNum(s.written)} مقالي</span>
            </div>
          </button>
        ))}
      </div>

      <p className="mt-6 text-xs leading-6 text-[var(--dim)]">
        النماذج دي هي البيانات النصية الموثقة المتاحة من النماذج الاسترشادية الرسمية للعام ٢٠٢٦/٢٠٢٧
        (١٨٥ نموذجًا و٣٧٣٨ سؤالًا). الوزارة أعلنت بث نماذج إضافية عبر قناة «مدرستنا ٢»،
        وتقدر تتابع أحدث إصداراتها من موقع الوزارة الرسمي:{" "}
        <a className="font-bold text-[var(--accent-strong)] underline" href="https://moe.gov.eg/ar/prep3"
          target="_blank" rel="noreferrer">moe.gov.eg/ar/prep3</a>
        {" "}— وأي نموذج جديد هيتضاف هنا نصيًا بنفس الطريقة.
      </p>
      <p className="mt-2 text-xs leading-6 text-[var(--dim)]">
        ملحوظة مراجعة: راجعنا الأسئلة والاختيارات والإجابات، وصلّحنا أخطاء النقل
        الواضحة من البيانات نفسها. في أسئلة قليلة الاختيارات المنشورة فيها أقل من
        أربعة (دين نموذج ٩ سؤال ١٣، وسبعة أسئلة تربية فنية) — سبناها كما هي في
        المصدر من غير اختراع اختيارات، وإجابتها الصحيحة موجودة بين المعروض.
      </p>
    </div>
  );
}

export function ModelList({ boot, subjectId }: { boot: Boot; subjectId: string }) {
  const { nav, token } = useApp();
  const subject = boot.subjects.find((s) => s.id === subjectId);
  const attempts = useQuery({
    queryKey: ["attempts", token],
    queryFn: () => api.getAttempts({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!subject) return <Empty icon="search" title="المادة مش موجودة" />;
  const best = new Map<number, number>();
  for (const a of attempts.data?.attempts ?? [])
    if (a.kind === "model" && a.subject === subjectId)
      best.set(Number(a.ref), Math.max(best.get(Number(a.ref)) ?? 0, a.scorePct));
  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold"
        onClick={() => nav({ tab: "models" })}><Icon name="back" size={16} /> كل المواد</button>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: `color-mix(in srgb, ${subject.color} 14%, transparent)`, color: subject.color }} aria-hidden><Icon name={subject.icon} size={30} /></span>
        <div>
          <h1 className="text-2xl font-black">{subject.name}</h1>
          <p className="text-sm text-[var(--dim)]">
            {arNum(subject.models)} نموذجًا استرشاديًا رسميًا — {arNum(subject.questions)} سؤال بالحلول
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: subject.models }, (_, i) => (
          <div key={i} className="card subject-accent p-4" style={{ "--subj": subject.color } as CSSProperties}>
            <p className="text-lg font-black">النموذج {arNum(i + 1)}</p>
            {best.has(i)
              ? <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[var(--good)]"><Icon name="check" size={14} /> أفضل نتيجة: {arNum(best.get(i) ?? 0)}٪</p>
              : <p className="mt-1 text-xs text-[var(--dim)]">لسه ما اتحلش</p>}
            <div className="mt-3 flex flex-col gap-2">
              <button type="button" className="btn-grad rounded-xl px-3 py-2 text-sm font-bold"
                aria-label={`حل النموذج ${i + 1} في ${subject.name} بتصحيح فوري`}
                onClick={() => nav({ tab: "models", subject: subjectId, index: i, mode: "practice" })}>
                حل بتصحيح فوري
              </button>
              <button type="button" className="chip rounded-xl px-3 py-2 text-sm font-bold"
                aria-label={`امتحان بمؤقت على النموذج ${i + 1} في ${subject.name}`}
                onClick={() => nav({ tab: "models", subject: subjectId, index: i, mode: "exam" })}>
                <span className="flex items-center justify-center gap-1.5"><Icon name="timer" size={16} /> امتحان بمؤقّت</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface Ans { chosen: number; selfGrade: "" | "correct" | "partial" | "wrong"; revealed: boolean; written: string; confirmed: boolean }

export function ModelSolver({ subjectId, index, mode }: {
  subjectId: string; index: number; mode: "practice" | "exam";
}) {
  const { nav, token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const boot = useQuery({
    queryKey: ["bootstrap", token],
    queryFn: () => api.getBootstrap({ token: token ?? undefined }),
    enabled: !!token,
  });
  const model = useQuery({
    queryKey: ["model", subjectId, index],
    queryFn: () => api.getModel({ subject: subjectId, index }),
  });
  const [answers, setAnswers] = useState<Record<string, Ans>>({});
  const [submitted, setSubmitted] = useState<null | { total: number; correct: number; scorePct: number; xpEarned: number }>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const startedRef = useRef(Date.now());
  const [cheatWarning, setCheatWarning] = useState("");
  const flaggedRef = useRef<Set<string>>(new Set());
  const reportCheat = useMutation({
    mutationFn: (v: { kind: "open_solution" | "paste_answer"; detail: string }) =>
      api.reportCheatSign({
        token: token ?? undefined, kind: v.kind, detail: v.detail,
        context: `${model.data?.subjectName ?? subjectId} — النموذج ${index + 1}`,
      }),
    onSuccess: (r) => {
      setCheatWarning(r.warning);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
    },
    onError: () => {},
  });
  const flagCheat = (kind: "open_solution" | "paste_answer", num: string, detail: string) => {
    const key = `${kind}:${num}`;
    if (flaggedRef.current.has(key)) return;
    flaggedRef.current.add(key);
    if (token) reportCheat.mutate({ kind, detail });
    else setCheatWarning(
      "تحذير غش: دي علامة غش، ولو كنت مسجل دخولك كانت النقاط اتخصمت منك واتسجلت في سجل الخصم. حل بنفسك الأول.");
  };

  const questions = useMemo(
    () => (model.data?.items.filter((i) => i.type === "question") ?? []) as Q[],
    [model.data]);
  const answeredCount = questions.filter((q) => {
    const a = answers[q.num];
    return a && (a.chosen >= 0 || a.selfGrade !== "");
  }).length;

  useEffect(() => {
    if (mode !== "exam" || submitted) return;
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [mode, submitted]);

  const submit = useMutation({
    mutationFn: async () => {
      const mistakes = questions.flatMap((q) => {
        const a = answers[q.num];
        if (!a) return [];
        if (q.options && a.chosen >= 0 && a.chosen !== q.correct)
          return [{ question: q.text, correctAnswer: q.answer, myAnswer: q.options[a.chosen] ?? "" }];
        if (!q.options && (a.selfGrade === "wrong" || a.selfGrade === "partial"))
          return [{ question: q.text, correctAnswer: q.answer, myAnswer: a.written.slice(0, 500) }];
        return [];
      });
      return api.submitAttempt({
        token: token ?? undefined, kind: "model", subject: subjectId,
        ref: String(index),
        title: `${model.data?.subjectName ?? ""} — النموذج ${index + 1}${mode === "exam" ? " (امتحان بمؤقّت)" : ""}`,
        answers: questions.map((q) => ({
          num: q.num, chosen: answers[q.num]?.chosen ?? -1,
          selfGrade: answers[q.num]?.selfGrade ?? "",
        })),
        mistakes,
        elapsedSeconds: Math.floor((Date.now() - startedRef.current) / 1000),
      });
    },
    onSuccess: (r) => {
      setSubmitted(r); setConfirming(false);
      if (r.cheatWarning) setCheatWarning(r.cheatWarning);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["attempts"] });
      window.scrollTo({ top: 0 });
    },
    onError: (e) => setError(errMsg(e)),
  });

  if (model.isPending) return <Spinner label="بنجهّز النموذج…" />;
  if (model.error || !model.data)
    return <Empty icon="alert" title="النموذج مش متاح دلوقتي" hint={errMsg(model.error)} />;
  const data = model.data;
  const isRtl = data.dir !== "ltr";
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  const setAns = (num: string, patch: Partial<Ans>) =>
    setAnswers((prev) => ({
      ...prev,
      [num]: { chosen: -1, selfGrade: "", revealed: false, written: "", confirmed: false, ...prev[num], ...patch },
    }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="chip px-4 py-2 text-sm font-bold"
          onClick={() => nav({ tab: "models", subject: subjectId })}><Icon name="back" size={16} /> نماذج {data.subjectName}</button>
        <span className="chip flex items-center gap-1.5 px-3 py-2 text-sm font-bold">
          <Icon name={mode === "exam" ? "timer" : "revision"} size={16} /> {mode === "exam" ? "امتحان بمؤقّت" : "حل بتصحيح فوري"}
        </span>
        {mode === "exam" && !submitted && (
          <span className="chip px-3 py-2 text-sm font-black" aria-label="الوقت المنقضي">{mm}:{ss}</span>
        )}
      </div>
      <h1 className="mt-4 text-2xl font-black">{data.subjectName} — النموذج {arNum(index + 1)}</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        نموذج استرشادي رسمي ٢٠٢٦/٢٠٢٧ — {arNum(questions.length)} سؤال
        {questions.some((q) => hasFigure(subjectId, index, q.num)) &&
          <>، منهم {arNum(questions.filter((q) => hasFigure(subjectId, index, q.num)).length)} برسوم مرسومة مع السؤال</>}.
        {mode === "practice"
          ? " اختر الإجابة وأكّدها، وبعد التأكيد بس هيظهر الصح والغلط وشرح الحل خطوة بخطوة. والمقالي اكتب إجابتك وقارنها بالحل النموذجي."
          : " جاوب على الكل وبعدين سلّم، والتصحيح والحلول هيظهروا بعد التسليم."}
      </p>

      <div className="sticky top-2 z-10 mt-4">
        <div className="card flex items-center gap-3 px-4 py-3 shadow-sm">
          <div className="flex-1">
            <ProgressBar pct={questions.length ? (answeredCount / questions.length) * 100 : 0} color={subjectColor(subjectId)} />
          </div>
          <span className="text-sm font-black">{arNum(answeredCount)}/{arNum(questions.length)}</span>
        </div>
      </div>

      {cheatWarning && (
        <div className="mt-4 rounded-2xl border-2 border-[var(--bad)] bg-[var(--surface)] px-4 py-3 font-bold leading-7 text-[var(--bad)]" role="alert">
          <span className="flex items-start gap-2">
            <Icon name="alert" size={20} className="mt-1 shrink-0" /> {cheatWarning}
          </span>
          <button type="button" className="chip mt-2 px-3 py-1.5 text-sm font-black text-[var(--text)]"
            onClick={() => nav({ tab: "more", section: "achievements" })}>
            شوف سجل خصم النقاط
          </button>
        </div>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[var(--dim)]">
        <Icon name="shield" size={15} className="text-[var(--accent-strong)]" />
        حل بنفسك: فتح الحل قبل الإجابة أو لصق إجابة أو الحل بسرعة مستحيلة بيخصم نقاط XP حتى لو علامة واحدة، وبيتسجل في سجل الخصم.
      </p>

      {submitted && (
        <div className="hero-grad relative mt-5 overflow-hidden rounded-3xl px-5 py-6 text-center" role="status">
          {submitted.scorePct >= 50 && <Celebrate />}
          <p className="text-sm opacity-90">نتيجتك في النموذج {arNum(index + 1)} — {data.subjectName}</p>
          <p className="mt-1 text-5xl font-black">{arNum(submitted.scorePct)}٪</p>
          {boot.data?.student && (
            <div className="mt-3 flex justify-center">
              <ShareResultButton student={boot.data.student}
                headline={`جبت ${arNum(submitted.scorePct)}٪ في ${data.subjectName} — النموذج ${arNum(index + 1)}`} />
            </div>
          )}
          <p className="mt-2 font-bold">
            {arNum(submitted.correct)} صح من {arNum(submitted.total)} سؤال اتجاوب عليه
            {submitted.xpEarned > 0 && <> — وكسبت {arNum(submitted.xpEarned)} نقطة XP</>}
          </p>
          {submitted.xpEarned === 0 && (
            <p className="mt-1 text-sm opacity-90">
              ما كسبتش نقاط المرة دي لأن النقاط بتتحسب على التحسّن فوق أفضل نتيجة سابقة ليك في النموذج، ومن الأسئلة المصححة على السيرفر.
            </p>
          )}
          <p className="mt-1 text-sm opacity-90">
            {submitted.scorePct >= 85 ? "ممتاز! كمل على نفس المستوى"
              : submitted.scorePct >= 65 ? "كويس جدًا، راجع الغلطات وهتعدي"
              : "بداية كويسة، راجع الحلول تحت وجرّب تاني"}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-on-navy rounded-xl px-4 py-2 font-black"
              onClick={() => nav({ tab: "more", section: "mistakes" })}>راجع دفتر أخطائي</button>
            {index + 1 < 15 && (
              <button type="button" className="rounded-xl on-navy-chip px-4 py-2 font-black"
                onClick={() => nav({ tab: "models", subject: subjectId, index: index + 1, mode })}>
                النموذج اللي بعده <Icon name="forward" size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      <div dir={isRtl ? "rtl" : "ltr"} className="mt-5 space-y-4">
        {data.items.map((item, i) => {
          if (item.type === "section")
            return (
              <h2 key={i} className="rounded-2xl bg-[var(--navy)] px-4 py-3 font-black text-white">
                {item.title}
              </h2>
            );
          const q = item;
          const a = answers[q.num] ?? { chosen: -1, selfGrade: "" as const, revealed: false, written: "", confirmed: false };
          const showFeedback = !!submitted || (mode === "practice" && a.confirmed);
          return (
            <article key={i} className="card subject-accent relative overflow-hidden p-4" aria-label={`السؤال ${q.num}`}
              style={{ "--subj": subjectColor(subjectId) } as CSSProperties}>
              {mode === "practice" && showFeedback && q.options && a.chosen === q.correct && <Celebrate />}
              <div className="flex items-start gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black text-white"
                  style={{ background: subjectColor(subjectId) }}>
                  {q.num}
                </span>
                <p className="whitespace-pre-wrap font-bold leading-8"><MathText text={q.text} /></p>
              </div>
              {(q.needsImage || hasFigure(subjectId, index, q.num)) && (
                <QuestionFigure subject={subjectId} model={index} num={q.num} />
              )}
              {q.options ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`اختيارات السؤال ${q.num}`}>
                  {q.options.map((opt, oi) => {
                    const chosen = a.chosen === oi;
                    const isCorrect = oi === q.correct;
                    let cls = "chip";
                    if (showFeedback && isCorrect) cls = "border-2 border-[var(--good)] bg-[var(--surface)]";
                    else if (showFeedback && chosen && !isCorrect) cls = "border-2 border-[var(--bad)] bg-[var(--surface)]";
                    else if (chosen) cls = "btn-grad";
                    return (
                      <button key={oi} type="button" role="radio" aria-checked={chosen}
                        disabled={!!submitted || (mode === "practice" && a.confirmed)}
                        onClick={() => setAns(q.num, { chosen: oi })}
                        className={`${cls} rounded-xl px-4 py-3 text-start font-semibold`}>
                        <span className="ms-1 font-black">({isRtl ? LETTERS[oi] : "abcd"[oi]})</span> <MathText text={opt} />
                        {showFeedback && isCorrect && <Icon name="check" size={17} className="ms-1 text-[var(--good)]" />}
                        {showFeedback && chosen && !isCorrect && <Icon name="x" size={17} className="ms-1 text-[var(--bad)]" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3">
                  <label className="text-sm font-bold" htmlFor={`w-${q.num}`}>اكتب إجابتك هنا</label>
                  <textarea id={`w-${q.num}`} rows={3} value={a.written}
                    disabled={!!submitted}
                    onPaste={() => flagCheat("paste_answer", q.num, `لصق إجابة في السؤال ${q.num}`)}
                    onChange={(e) => setAns(q.num, { written: e.target.value })}
                    placeholder="اكتب حلك بنفسك الأول، وبعدين أكّد إجابتك عشان تشوف الحل النموذجي…" />
                  {mode === "practice" && a.written.trim() && !a.confirmed && !submitted && (
                    <button type="button" className="btn-grad mt-3 w-full rounded-xl px-4 py-2.5 font-black"
                      aria-label={`تأكيد إجابة السؤال ${q.num}`}
                      onClick={() => setAns(q.num, { confirmed: true })}>
                      أكّد إجابتي
                    </button>
                  )}
                </div>
              )}
              {mode === "practice" && q.options && a.chosen >= 0 && !a.confirmed && !submitted && (
                <button type="button" className="btn-grad mt-3 w-full rounded-xl px-4 py-2.5 font-black"
                  aria-label={`تأكيد إجابة السؤال ${q.num}`}
                  onClick={() => setAns(q.num, { confirmed: true })}>
                  أكّد الإجابة
                </button>
              )}
              {showFeedback && q.options && a.chosen >= 0 && (
                a.chosen === q.correct ? (
                  <div className="mt-3 rounded-xl border-2 border-[var(--good)] px-4 py-3" role="status">
                    <p className="flex items-center gap-1.5 font-black text-[var(--good)]">
                      <Icon name="check" size={18} /> صح! أحسنت
                    </p>
                    <StepExplain question={q.text} correctAnswer={q.answer}
                      myAnswer={q.options[a.chosen]} subject={data.subjectName} />
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl border-2 border-[var(--bad)] px-4 py-3" role="status">
                    <p className="flex items-center gap-1.5 font-black text-[var(--bad)]">
                      <Icon name="x" size={18} /> إجابتك غلط — الإجابة الصحيحة: <MathText text={q.answer} />
                    </p>
                    <StepExplain auto={mode === "practice"} question={q.text} correctAnswer={q.answer}
                      myAnswer={q.options[a.chosen]} subject={data.subjectName} />
                  </div>
                )
              )}
              {submitted && !q.options && (
                <div className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3">
                  <p className="text-xs font-black text-[var(--accent-strong)]">الحل النموذجي</p>
                  <p className="mt-1 whitespace-pre-wrap leading-8"><MathText text={q.answer} /></p>
                  {a.written.trim() && (
                    <WrittenGrade question={q.text} modelAnswer={q.answer} studentAnswer={a.written}
                      subject={data.subjectName} />
                  )}
                </div>
              )}
              {mode === "practice" && !q.options && a.confirmed && !submitted && (
                <WrittenGrade question={q.text} modelAnswer={q.answer} studentAnswer={a.written}
                  subject={data.subjectName}
                  onVerdict={(v) => setAns(q.num, { selfGrade: v })} />
              )}
              {(mode === "practice" || submitted) && q.options && (
                <div className="mt-3">
                  {!a.revealed && !submitted && a.confirmed ? (
                    <button type="button" className="chip px-4 py-2 text-sm font-bold"
                      aria-label={`إظهار حل السؤال ${q.num}`}
                      onClick={() => {
                        const answered = q.options ? a.chosen >= 0 : a.written.trim().length > 0;
                        if (!answered)
                          flagCheat("open_solution", q.num, `فتح حل السؤال ${q.num} قبل الإجابة`);
                        setAns(q.num, { revealed: true });
                      }}>
                      <span className="flex items-center gap-1.5"><Icon name="eye" size={16} /> شوف الحل النموذجي</span>
                    </button>
                  ) : (
                    a.revealed || submitted ? (
                    <div className="rounded-xl bg-[var(--surface2)] px-4 py-3">
                      <p className="text-xs font-black text-[var(--accent-strong)]">الحل النموذجي</p>
                      <p className="mt-1 whitespace-pre-wrap leading-8"><MathText text={q.answer} /></p>
                    </div>
                    ) : null
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <ErrorNote message={error} />
      {!submitted && (
        <div className="mt-6 pb-4">
          {!confirming ? (
            <button type="button" className="btn-grad w-full rounded-2xl px-5 py-4 text-lg font-black"
              onClick={() => {
                if (!token) { requireAuth({ tab: "models", subject: subjectId, index, mode }); return; }
                setConfirming(true);
              }}>
              تسليم وحفظ النتيجة ({arNum(answeredCount)}/{arNum(questions.length)})
            </button>
          ) : (
            <div className="card p-4" role="alertdialog" aria-label="تأكيد التسليم">
              <p className="font-black">متأكد من التسليم؟</p>
              <p className="mt-1 text-sm text-[var(--dim)]">
                جاوبت على {arNum(answeredCount)} من {arNum(questions.length)} سؤال.
                النتيجة هتتحفظ في حسابك، وغلطاتك هتروح دفتر الأخطاء عشان تراجعها.
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn-grad flex-1 rounded-xl px-4 py-3 font-black"
                  disabled={submit.isPending} onClick={() => submit.mutate()}>
                  {submit.isPending ? "بيسلّم…" : "أيوه، سلّم"}
                </button>
                <button type="button" className="chip flex-1 rounded-xl px-4 py-3 font-black"
                  onClick={() => setConfirming(false)}>لسه هراجع</button>
              </div>
            </div>
          )}
          {!token && (
            <p className="mt-2 text-center text-sm text-[var(--dim)]">
              تقدر تحل وتشوف التصحيح من غير حساب، بس حفظ النتيجة ونقاط XP محتاج حساب مجاني.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function SubjectChips({ boot, value, onChange }: {
  boot: Boot; value: string; onChange: (s: Subject) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {boot.subjects.map((s) => (
        <button key={s.id} type="button" aria-pressed={value === s.id}
          onClick={() => onChange(s)}
          className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold ${value === s.id ? "btn-grad" : "chip"}`}>
          <Icon name={s.icon} size={16} /> {s.name}
        </button>
      ))}
    </div>
  );
}

export { SectionTitle };
