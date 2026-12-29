import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, useApp } from "./lib";

type Boot = ApiResponse<typeof api, "getBootstrap">;
type Subject = Boot["subjects"][number];
type ModelData = ApiResponse<typeof api, "getModel">;
type Q = Extract<ModelData["items"][number], { type: "question" }>;

const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

export function ModelsHome({ boot }: { boot: Boot }) {
  const { nav } = useApp();
  const [filter, setFilter] = useState<"all" | "added" | "not">("all");
  const subjects = boot.subjects.filter((s) =>
    filter === "all" ? true : filter === "added" ? s.added : !s.added);
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="text-2xl font-black">النماذج الاسترشادية الرسمية</h1>
        <p className="mt-1 text-sm opacity-90">
          الصف الثالث الإعدادي ٢٠٢٦/٢٠٢٧ — مكتوبة نصيًا بالكامل داخل المنصة، بحل كل سؤال وتصحيح فوري.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">{arNum(boot.totals.models)} نموذجًا</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">{arNum(boot.totals.questions)} سؤال</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">١٥ لكل مادة أساسية</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">١٠ لغير المضافة للمجموع</span>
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
            className="card p-4 text-start transition hover:-translate-y-0.5"
            aria-label={`نماذج ${s.name}`}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl"
                style={{ background: `${s.color}22` }} aria-hidden>{s.icon}</span>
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
        (١٤٥ نموذجًا و٣٠٠٠ سؤال). الوزارة أعلنت بث نماذج إضافية عبر قناة «مدرستنا ٢»،
        وتقدر تتابع أحدث إصداراتها من موقع الوزارة الرسمي:{" "}
        <a className="font-bold text-[var(--accent)] underline" href="https://moe.gov.eg/ar/prep3"
          target="_blank" rel="noreferrer">moe.gov.eg/ar/prep3</a>
        {" "}— وأي نموذج جديد هيتضاف هنا نصيًا بنفس الطريقة.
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
  if (!subject) return <Empty icon="🔍" title="المادة مش موجودة" />;
  const best = new Map<number, number>();
  for (const a of attempts.data?.attempts ?? [])
    if (a.kind === "model" && a.subject === subjectId)
      best.set(Number(a.ref), Math.max(best.get(Number(a.ref)) ?? 0, a.scorePct));
  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold"
        onClick={() => nav({ tab: "models" })}>→ كل المواد</button>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
          style={{ background: `${subject.color}22` }} aria-hidden>{subject.icon}</span>
        <div>
          <h1 className="text-2xl font-black">{subject.name}</h1>
          <p className="text-sm text-[var(--dim)]">
            {arNum(subject.models)} نموذجًا استرشاديًا رسميًا — {arNum(subject.questions)} سؤال بالحلول
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: subject.models }, (_, i) => (
          <div key={i} className="card p-4">
            <p className="text-lg font-black">النموذج {arNum(i + 1)}</p>
            {best.has(i)
              ? <p className="mt-1 text-xs font-bold text-[var(--good)]">أفضل نتيجة: {arNum(best.get(i) ?? 0)}٪ ✓</p>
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
                امتحان بمؤقّت ⏱
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface Ans { chosen: number; selfGrade: "" | "correct" | "partial" | "wrong"; revealed: boolean; written: string }

export function ModelSolver({ subjectId, index, mode }: {
  subjectId: string; index: number; mode: "practice" | "exam";
}) {
  const { nav, token, requireAuth } = useApp();
  const queryClient = useQueryClient();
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
      });
    },
    onSuccess: (r) => {
      setSubmitted(r); setConfirming(false);
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["attempts"] });
      window.scrollTo({ top: 0 });
    },
    onError: (e) => setError(errMsg(e)),
  });

  if (model.isPending) return <Spinner label="بنجهّز النموذج…" />;
  if (model.error || !model.data)
    return <Empty icon="⚠️" title="النموذج مش متاح دلوقتي" hint={errMsg(model.error)} />;
  const data = model.data;
  const isRtl = data.dir !== "ltr";
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  const setAns = (num: string, patch: Partial<Ans>) =>
    setAnswers((prev) => ({
      ...prev,
      [num]: { chosen: -1, selfGrade: "", revealed: false, written: "", ...prev[num], ...patch },
    }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="chip px-4 py-2 text-sm font-bold"
          onClick={() => nav({ tab: "models", subject: subjectId })}>→ نماذج {data.subjectName}</button>
        <span className="chip px-3 py-2 text-sm font-bold">
          {mode === "exam" ? "⏱ امتحان بمؤقّت" : "✍️ حل بتصحيح فوري"}
        </span>
        {mode === "exam" && !submitted && (
          <span className="chip px-3 py-2 text-sm font-black" aria-label="الوقت المنقضي">{mm}:{ss}</span>
        )}
      </div>
      <h1 className="mt-4 text-2xl font-black">{data.subjectName} — النموذج {arNum(index + 1)}</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        نموذج استرشادي رسمي ٢٠٢٦/٢٠٢٧ — {arNum(questions.length)} سؤال.
        {mode === "practice"
          ? " اختر الإجابة وهيتصحح لك فورًا، والمقالي اكتب إجابتك وقارنها بالحل النموذجي."
          : " جاوب على الكل وبعدين سلّم، والتصحيح والحلول هيظهروا بعد التسليم."}
      </p>

      <div className="sticky top-2 z-10 mt-4">
        <div className="card flex items-center gap-3 px-4 py-3 shadow-sm">
          <div className="flex-1">
            <ProgressBar pct={questions.length ? (answeredCount / questions.length) * 100 : 0} />
          </div>
          <span className="text-sm font-black">{arNum(answeredCount)}/{arNum(questions.length)}</span>
        </div>
      </div>

      {submitted && (
        <div className="hero-grad mt-5 rounded-3xl px-5 py-6 text-center" role="status">
          <p className="text-sm opacity-90">نتيجتك في النموذج {arNum(index + 1)} — {data.subjectName}</p>
          <p className="mt-1 text-5xl font-black">{arNum(submitted.scorePct)}٪</p>
          <p className="mt-2 font-bold">
            {arNum(submitted.correct)} صح من {arNum(submitted.total)} سؤال اتجاوب عليه
            {submitted.xpEarned > 0 && <> — وكسبت {arNum(submitted.xpEarned)} نقطة XP ⭐</>}
          </p>
          <p className="mt-1 text-sm opacity-90">
            {submitted.scorePct >= 85 ? "ممتاز! كمل على نفس المستوى 🏆"
              : submitted.scorePct >= 65 ? "كويس جدًا، راجع الغلطات وهتعدي 💪"
              : "بداية كويسة، راجع الحلول تحت وجرّب تاني 🌱"}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="rounded-xl bg-white px-4 py-2 font-black text-[#0b2a63]"
              onClick={() => nav({ tab: "more", section: "mistakes" })}>راجع دفتر أخطائي</button>
            {index + 1 < 15 && (
              <button type="button" className="rounded-xl bg-white/20 px-4 py-2 font-black text-white"
                onClick={() => nav({ tab: "models", subject: subjectId, index: index + 1, mode })}>
                النموذج اللي بعده ←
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
          const a = answers[q.num] ?? { chosen: -1, selfGrade: "" as const, revealed: false, written: "" };
          const showFeedback = !!submitted || (mode === "practice" && a.chosen >= 0);
          return (
            <article key={i} className="card p-4" aria-label={`السؤال ${q.num}`}>
              <div className="flex items-start gap-2">
                <span className="btn-grad flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black">
                  {q.num}
                </span>
                <p className="whitespace-pre-wrap font-bold leading-8">{q.text}</p>
              </div>
              {q.needsImage && (
                <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs font-semibold text-[var(--dim)]">
                  📌 السؤال ده في النموذج الرسمي معتمد على خريطة أو رسم في ورقة الامتحان؛
                  الحل النموذجي موجود تحت، وراجع الشكل في نسخة النموذج الرسمية.
                </p>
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
                        disabled={!!submitted}
                        onClick={() => setAns(q.num, { chosen: oi })}
                        className={`${cls} rounded-xl px-4 py-3 text-start font-semibold`}>
                        <span className="ms-1 font-black">({isRtl ? LETTERS[oi] : "abcd"[oi]})</span> {opt}
                        {showFeedback && isCorrect && " ✓"}
                        {showFeedback && chosen && !isCorrect && " ✗"}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3">
                  <label className="text-sm font-bold" htmlFor={`w-${q.num}`}>اكتب إجابتك هنا</label>
                  <textarea id={`w-${q.num}`} rows={3} value={a.written}
                    disabled={!!submitted}
                    onChange={(e) => setAns(q.num, { written: e.target.value })}
                    placeholder="اكتب حلك بنفسك الأول، وبعدين قارنه بالحل النموذجي…" />
                </div>
              )}
              {(mode === "practice" || submitted) && (
                <div className="mt-3">
                  {!a.revealed && !submitted ? (
                    <button type="button" className="chip px-4 py-2 text-sm font-bold"
                      aria-label={`إظهار حل السؤال ${q.num}`}
                      onClick={() => setAns(q.num, { revealed: true })}>
                      👀 شوف الحل النموذجي
                    </button>
                  ) : (
                    <div className="rounded-xl bg-[var(--surface2)] px-4 py-3">
                      <p className="text-xs font-black text-[var(--accent)]">الحل النموذجي</p>
                      <p className="mt-1 whitespace-pre-wrap leading-8">{q.answer}</p>
                      {!q.options && !submitted && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">قيّم إجابتك بصدق:</span>
                          {([["correct", "صح ✓"], ["partial", "نص صح ◐"], ["wrong", "غلط ✗"]] as const).map(([v, label]) => (
                            <button key={v} type="button" aria-pressed={a.selfGrade === v}
                              onClick={() => setAns(q.num, { selfGrade: v })}
                              className={`rounded-full px-3 py-1.5 text-sm font-bold ${a.selfGrade === v ? "btn-grad" : "chip"}`}>
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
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
          className={`rounded-full px-3 py-2 text-sm font-bold ${value === s.id ? "btn-grad" : "chip"}`}>
          {s.icon} {s.name}
        </button>
      ))}
    </div>
  );
}

export { SectionTitle };
