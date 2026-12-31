/* كتب التقييمات: أسئلة «الأداءات والتقييمات» الرسمية مكتوبة نصيًا،
   الطالب يحل بنفسه: الاختياري يتصحح فورًا مع الشرح، والمكتوب يقيّمه
   الذكاء الاصطناعي صح / نص ونص / غلط ويشرح له، ويقدر يعيد المحاولة.
   مفيش حل بيظهر قبل ما يحل ويأكد. */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, SectionTitle, Spinner, useApp } from "./lib";
import { Icon } from "./icons";
import { Celebrate } from "./SectionArt";

type Boot = ApiResponse<typeof api, "getBootstrap">;
type Book = ApiResponse<typeof api, "getAssessments">["books"][number];
type Q = Book["questions"][number];
type Verdict = ApiResponse<typeof api, "submitAssessmentAnswer">;

function AssessQuestion({ q }: { q: Q }) {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState(-1);
  const [written, setWritten] = useState("");
  const [result, setResult] = useState<Verdict | null>(null);
  const [error, setError] = useState("");
  const submit = useMutation({
    mutationFn: () => api.submitAssessmentAnswer({
      token: token ?? undefined, questionId: q.id,
      chosen: q.options ? chosen : -1, written: q.options ? "" : written,
    }),
    onSuccess: (r) => {
      setResult(r); setError("");
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const confirm = () => {
    if (!token) { requireAuth({ tab: "more", section: "assessments" }); return; }
    if (q.options && chosen < 0) { setError("اختار إجابة الأول."); return; }
    if (!q.options && !written.trim()) { setError("اكتب إجابتك الأول."); return; }
    setError("");
    submit.mutate();
  };
  const label = result?.verdict === "correct" ? "صح! إجابتك صحيحة"
    : result?.verdict === "partial" ? "نص ونص — إجابة جزئية" : "إجابتك غلط";
  const color = result?.verdict === "correct" ? "var(--good)"
    : result?.verdict === "partial" ? "var(--warn-strong)" : "var(--bad)";
  return (
    <article className="card relative overflow-hidden p-4" aria-label={`سؤال تقييمات: ${q.lesson}`}>
      {result?.verdict === "correct" && <Celebrate />}
      <p className="text-xs font-black text-[var(--accent-strong)]">{q.lesson}
        {q.solved && <span className="ms-2 text-[var(--good)]">— حلّيته صح قبل كده</span>}
      </p>
      <p className="mt-1.5 whitespace-pre-wrap font-bold leading-8">{q.text}</p>
      {q.options ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="اختيارات الإجابة">
          {q.options.map((opt, i) => {
            let cls = "chip";
            if (result && i === result.correctIndex) cls = "border-2 border-[var(--good)] bg-[var(--surface)]";
            else if (result && i === chosen && result.verdict !== "correct")
              cls = "border-2 border-[var(--bad)] bg-[var(--surface)]";
            else if (i === chosen) cls = "btn-grad";
            return (
              <button key={i} type="button" aria-pressed={i === chosen}
                onClick={() => { setChosen(i); setResult(null); }}
                className={`${cls} rounded-xl px-4 py-3 text-start font-semibold`}>
                {opt}
                {result && i === result.correctIndex &&
                  <Icon name="check" size={17} className="ms-1 text-[var(--good)]" />}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-3">
          <label className="text-sm font-bold" htmlFor={`assess-${q.id}`}>إجابتك كتابة</label>
          <textarea {...FIELDS.submitAssessmentAnswer.written} id={`assess-${q.id}`} rows={3} value={written}
            onChange={(e) => setWritten(e.target.value)}
            placeholder="اكتب إجابتك بنفسك، والذكاء الاصطناعي هيقيّمها ويشرح لك…" />
        </div>
      )}
      <button type="button" className="btn-grad mt-3 w-full rounded-xl px-4 py-2.5 font-black disabled:opacity-60"
        disabled={submit.isPending} onClick={confirm}>
        {submit.isPending
          ? (q.options ? "بيصحح…" : "الذكاء الاصطناعي بيقيّم إجابتك…")
          : result ? "أكّد وحاول تاني" : "أكّد إجابتي"}
      </button>
      <ErrorNote message={error} />
      {result && (
        <div className="mt-3 rounded-xl border-2 px-4 py-3" style={{ borderColor: color }} role="status">
          <p className="flex items-center gap-1.5 font-black" style={{ color }}>
            <Icon name={result.verdict === "correct" ? "check" : result.verdict === "partial" ? "alert" : "x"} size={18} />
            {label}
            {result.xpEarned > 0 && <span className="text-[var(--accent-strong)]">+{arNum(result.xpEarned)} نقطة XP</span>}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-black text-[var(--accent-strong)]">
            <Icon name="ai" size={16} /> الشرح خطوة بخطوة
          </p>
          <p className="mt-1 whitespace-pre-wrap leading-8">{result.explanation}</p>
          <p className="mt-3 text-xs font-black text-[var(--accent-strong)]">الإجابة النموذجية</p>
          <p className="mt-1 whitespace-pre-wrap leading-8">{result.modelAnswer}</p>
          {result.verdict !== "correct" && (
            <p className="mt-2 text-sm font-bold text-[var(--dim)]">
              عدّل إجابتك وحاول تاني — النقاط على الصح بس ومرة واحدة لكل سؤال.
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export function AssessmentsHome({ boot: _boot }: { boot: Boot }) {
  const { token, term, setTerm, nav } = useApp();
  const [openSubject, setOpenSubject] = useState<string>("");
  const data = useQuery({
    queryKey: ["assessments", token, term],
    queryFn: () => api.getAssessments({ token: token ?? undefined, term }),
  });
  if (data.isPending) return <Spinner label="بنجهّز كتب التقييمات…" />;
  if (!data.data)
    return <Empty icon="alert" title="كتب التقييمات مش متاحة دلوقتي" hint={errMsg(data.error)} />;
  const { books, pending } = data.data;
  const open = books.find((b) => b.subjectId === openSubject);
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-black">
        <Icon name="book" size={28} className="text-[var(--accent-strong)]" /> كتب التقييمات
      </h1>
      <p className="mt-1 text-sm leading-7 text-[var(--dim)]">
        أسئلة كتاب «الأداءات والتقييمات» الرسمي من الوزارة مكتوبة نصيًا هنا.
        حل بنفسك: الاختياري يتصحح فورًا، والمكتوب يقيّمه الذكاء الاصطناعي
        صح / نص ونص / غلط ويشرح لك لو غلطت — والنقاط على الصح بس.
        أنت في الترم {term === 1 ? "الأول" : "الثاني"} (بيتغير من الإعدادات).
      </p>

      {term === 2 ? (
        <div className="mt-4">
          <Empty icon="book" title="كتب تقييمات الترم الثاني لسه منزلتش"
            hint="كتب الأداءات والتقييمات للترم الثاني ما صدرتش رسميًا لحد دلوقتي (اتحققنا ٣١ ديسمبر ٢٠٢٦)، فمش هنعرض كتب الترم الأول على إنها ترم ثاني."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => setTerm(1)}>ارجع لكتب الترم الأول</button>} />
        </div>
      ) : open ? (
        <div>
          <button type="button" className="chip mt-4 px-4 py-2 text-sm font-black"
            onClick={() => setOpenSubject("")}>
            <span className="flex items-center gap-1.5"><Icon name="back" size={16} /> كل كتب التقييمات</span>
          </button>
          <SectionTitle>
            <span style={{ color: open.color }} aria-hidden><Icon name={open.icon} size={24} /></span>
            كتاب تقييمات {open.name}
          </SectionTitle>
          <p className="text-sm text-[var(--dim)]">
            {arNum(open.questions.length)} سؤال مكتوب نصيًا من الكتاب الرسمي للترم الأول.{" "}
            <a className="font-bold text-[var(--accent-strong)] underline" href={open.officialUrl}
              target="_blank" rel="noreferrer">افتح الكتاب الرسمي كاملًا (PDF من الوزارة)</a>
          </p>
          <div className="mt-4 space-y-3">
            {open.questions.map((q) => <AssessQuestion key={q.id} q={q} />)}
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {books.map((b) => (
              <button key={b.subjectId} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`كتاب تقييمات ${b.name}`}
                onClick={() => setOpenSubject(b.subjectId)}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ background: `color-mix(in srgb, ${b.color} 14%, transparent)`, color: b.color }} aria-hidden>
                    <Icon name={b.icon} size={26} />
                  </span>
                  <div>
                    <p className="font-black">{b.name}</p>
                    <p className="text-xs text-[var(--dim)]">
                      {arNum(b.questions.length)} سؤال جاهز للحل من الكتاب الرسمي
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <SectionTitle>مواد لسه بتتكتب</SectionTitle>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {pending.map((b) => (
              <div key={b.subjectId} className="card p-4 opacity-80">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--dim)]" aria-hidden>
                    <Icon name={b.icon} size={26} />
                  </span>
                  <div>
                    <p className="font-black">{b.name}</p>
                    <p className="text-xs leading-5 text-[var(--dim)]">
                      كتاب تقييماتها الرسمي لسه ما اتكتبش نصيًا في المنصة — هنضيفه من الكتاب نفسه، مش أسئلة مخترعة.
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="chip mt-5 px-4 py-2 text-sm font-black"
            onClick={() => nav({ tab: "models" })}>حل النماذج الاسترشادية كمان</button>
        </>
      )}
    </div>
  );
}
