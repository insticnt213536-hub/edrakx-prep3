import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, useApp } from "./lib";


export function useCurriculum() {
  const { token } = useApp();
  return useQuery({
    queryKey: ["curriculum", token],
    queryFn: () => api.getCurriculum({ token: token ?? undefined }),
  });
}

export function CurriculumHome() {
  const { nav } = useApp();
  const curr = useCurriculum();
  const [term, setTerm] = useState<1 | 2>(1);
  if (curr.isPending) return <Spinner label="بنجهّز المنهج…" />;
  if (!curr.data) return <Empty icon="⚠️" title="المنهج مش متاح دلوقتي" hint={errMsg(curr.error)} />;
  const data = curr.data;
  return (
    <div>
      <h1 className="text-2xl font-black">منهج ثالثة إعدادي ٢٠٢٦/٢٠٢٧</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        الوحدات والدروس بترتيب كتب الطالب الرسمية. افتح أي درس وهتلاقي شرح Edrak AI وملخص
        وبطاقات مراجعة واختبار سريع وفيديوهات شرح.
      </p>
      <div className="mt-4 flex gap-2" role="group" aria-label="اختيار الترم">
        {([1, 2] as const).map((t) => (
          <button key={t} type="button" aria-pressed={term === t} onClick={() => setTerm(t)}
            className={`rounded-full px-5 py-2 font-black ${term === t ? "btn-grad" : "chip"}`}>
            الترم {t === 1 ? "الأول" : "الثاني"}
          </button>
        ))}
      </div>

      {term === 2 ? (
        <div className="mt-5">
          <Empty icon="📅" title="دروس الترم الثاني لسه ما صدرتش رسميًا"
            hint="كتب الترم الثاني ٢٠٢٦/٢٠٢٧ لم تصدر بعد. أول ما تصدر من الوزارة، الدروس هتتضاف هنا بترتيب الكتاب من لوحة الإدارة — من غير أي دروس مخترعة." />
          {data.customLessons.filter((l) => l.term === 2).length > 0 && (
            <>
              <SectionTitle>دروس مضافة للترم الثاني</SectionTitle>
              <div className="space-y-2">
                {data.customLessons.filter((l) => l.term === 2).map((l) => (
                  <div key={l.id} className="card p-4">
                    <p className="font-black">{l.title}</p>
                    {l.unit && <p className="text-sm text-[var(--dim)]">{l.unit}</p>}
                    {l.body && <p className="prose-ai mt-2 text-sm">{l.body}</p>}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.subjects.map((s) => {
            const lessons = s.units.flatMap((u) => u.lessons);
            const done = lessons.filter((l) => l.done).length;
            return (
              <button key={s.id} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`منهج ${s.name}`}
                onClick={() => nav({ tab: "curriculum", subject: s.id })}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl"
                    style={{ background: `${s.color}22` }} aria-hidden>{s.icon}</span>
                  <div className="flex-1">
                    <p className="font-black">{s.name}</p>
                    <p className="text-xs text-[var(--dim)]">
                      {arNum(s.units.length)} وحدات — {arNum(lessons.length)} درسًا
                      {s.added ? "" : " — غير مضافة للمجموع"}
                    </p>
                  </div>
                  <span className="font-black text-[var(--accent)]">
                    {lessons.length ? arNum(Math.round((done / lessons.length) * 100)) : arNum(0)}٪
                  </span>
                </div>
                <div className="mt-3">
                  <ProgressBar pct={lessons.length ? (done / lessons.length) * 100 : 0} color={s.color} />
                </div>
                <p className="mt-2 text-xs text-[var(--dim)]">خلّصت {arNum(done)} من {arNum(lessons.length)} درس</p>
              </button>
            );
          })}
        </div>
      )}

      <SectionTitle sub="أهم القوانين والقواعد في مكان واحد">⚡ مركز القوانين</SectionTitle>
      <div className="space-y-3">
        {data.formulas.map((f) => (
          <details key={f.subject} className="card p-4">
            <summary className="cursor-pointer font-black">{f.subject}</summary>
            <ul className="mt-3 space-y-2">
              {f.items.map((i) => (
                <li key={i.name} className="rounded-xl bg-[var(--surface2)] px-3 py-2">
                  <span className="font-bold">{i.name}: </span>
                  <span dir="auto">{i.formula}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}

export function SubjectCurriculum({ subjectId }: { subjectId: string }) {
  const { nav, token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const curr = useCurriculum();
  const toggle = useMutation({
    mutationFn: (v: { lessonKey: string; done: boolean }) =>
      api.toggleLesson({ token: token ?? undefined, ...v }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["curriculum"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: () => {},
  });
  if (curr.isPending) return <Spinner />;
  const subject = curr.data?.subjects.find((s) => s.id === subjectId);
  if (!subject) return <Empty icon="🔍" title="المادة مش موجودة" />;
  const custom = (curr.data?.customLessons ?? []).filter((l) => l.subject === subjectId && l.term === 1);
  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold"
        onClick={() => nav({ tab: "curriculum" })}>→ كل المواد</button>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
          style={{ background: `${subject.color}22` }} aria-hidden>{subject.icon}</span>
        <div>
          <h1 className="text-2xl font-black">{subject.name}</h1>
          <p className="text-xs text-[var(--dim)]">{subject.source}</p>
        </div>
      </div>
      <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black"
        onClick={() => nav({ tab: "models", subject: subjectId === "tech" ? "tech" : subjectId })}>
        حل النماذج الاسترشادية في {subject.name} ←
      </button>
      {subject.units.map((u) => (
        <div key={u.title}>
          <SectionTitle>{u.title}</SectionTitle>
          <div className="space-y-2">
            {u.lessons.map((l) => (
              <div key={l.key} className="card flex items-center gap-3 p-3">
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={l.done} className="h-6 w-6 accent-[#2563eb]"
                    aria-label={`تعليم درس ${l.title} كمكتمل`}
                    onChange={(e) => {
                      if (!token) { requireAuth({ tab: "curriculum", subject: subjectId }); return; }
                      toggle.mutate({ lessonKey: l.key, done: e.target.checked });
                    }} />
                </label>
                <button type="button" className="flex-1 text-start"
                  aria-label={`فتح درس ${l.title}`}
                  onClick={() => nav({
                    tab: "curriculum", subject: subjectId, lessonKey: l.key,
                    lessonTitle: l.title, subjectName: subject.name,
                  })}>
                  <span className={`font-bold ${l.done ? "text-[var(--dim)] line-through" : ""}`}>{l.title}</span>
                  {l.focus && <span className="block text-xs text-[var(--dim)]">{l.focus}</span>}
                </button>
                <span aria-hidden className="text-[var(--dim)]">‹</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      {custom.length > 0 && (
        <>
          <SectionTitle>دروس إضافية من الإدارة</SectionTitle>
          <div className="space-y-2">
            {custom.map((l) => (
              <div key={l.id} className="card p-4">
                <p className="font-black">{l.title}</p>
                {l.unit && <p className="text-sm text-[var(--dim)]">{l.unit}</p>}
                {l.body && <p className="prose-ai mt-2 text-sm">{l.body}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function LessonView({ subjectId, lessonKey, lessonTitle, subjectName }: {
  subjectId: string; lessonKey: string; lessonTitle: string; subjectName: string;
}) {
  const { nav, token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [aiText, setAiText] = useState("");
  const [aiLabel, setAiLabel] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<boolean | null>(null);

  const curr = useCurriculum();
  const lesson = curr.data?.subjects.find((s) => s.id === subjectId)
    ?.units.flatMap((u) => u.lessons).find((l) => l.key === lessonKey);

  const askAi = useMutation({
    mutationFn: (mode: "teacher" | "revision" | "explain") =>
      api.aiChat({
        token: token ?? undefined, mode, subject: subjectName,
        message: mode === "revision"
          ? `اعمل ملخص مراجعة لدرس «${lessonTitle}» في مادة ${subjectName} لطالب ثالثة إعدادي: أهم النقاط والتعريفات والقوانين والغلطات الشائعة.`
          : `اشرح درس «${lessonTitle}» في مادة ${subjectName} لطالب ثالثة إعدادي من الصفر، خطوة بخطوة وبأمثلة، واذكر أهم ما يأتي منه في الامتحان.`,
      }),
    onSuccess: (r, mode) => {
      setAiText(r.reply);
      setAiLabel(mode === "revision" ? "ملخص مراجعة من Edrak AI" : "شرح Edrak AI");
      setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });

  const makeCards = useMutation({
    mutationFn: () => api.aiFlashcards({
      token: token ?? undefined, subject: subjectName, topic: lessonTitle, count: 10,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flashcards"] });
      setAiLabel("بطاقات مراجعة");
      setAiText("اتعملت ١٠ بطاقات مراجعة للدرس ده واتحفظت عندك. افتح «بطاقات المراجعة» من قسم المزيد عشان تراجعها بالتكرار المتباعد.");
      setError("");
    },
    onError: (e) => setError(errMsg(e)),
  });

  const bookmark = useMutation({
    mutationFn: () => api.toggleBookmark({
      token: token ?? undefined, kind: "lesson", ref: lessonKey,
      title: `${subjectName}: ${lessonTitle}`,
    }),
    onSuccess: (r) => setSaved(r.saved),
    onError: (e) => setError(errMsg(e)),
  });

  const toggleDone = useMutation({
    mutationFn: (done: boolean) => api.toggleLesson({ token: token ?? undefined, lessonKey, done }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["curriculum"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });

  const videos = useQuery({
    queryKey: ["videos", subjectName, lessonTitle],
    queryFn: () => api.searchVideos({ query: `${subjectName} ${lessonTitle}` }),
    enabled: false,
  });

  const guard = (fn: () => void) => {
    if (!token) { requireAuth({ tab: "curriculum", subject: subjectId, lessonKey, lessonTitle, subjectName }); return; }
    fn();
  };

  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold"
        onClick={() => nav({ tab: "curriculum", subject: subjectId })}>→ منهج {subjectName}</button>
      <h1 className="mt-4 text-2xl font-black leading-snug">{lessonTitle}</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">{subjectName} — الترم الأول ٢٠٢٦/٢٠٢٧</p>
      {lesson?.focus && <p className="chip mt-3 inline-block px-3 py-1.5 text-sm font-bold">{lesson.focus}</p>}

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button type="button" className="btn-grad rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("teacher"))}>
          🧠 اشرح لي الدرس
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("revision"))}>
          📝 ملخص مراجعة
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("explain"))}>
          💡 اشرح بطريقة تانية
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={makeCards.isPending} onClick={() => guard(() => makeCards.mutate())}>
          🃏 بطاقات مراجعة
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          onClick={() => nav({ tab: "exams" })}>
          📝 اختبار على الدرس
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          aria-pressed={saved === true}
          onClick={() => guard(() => bookmark.mutate())}>
          {saved ? "🔖 محفوظ" : "🔖 احفظ الدرس"}
        </button>
      </div>

      <label className="card mt-4 flex cursor-pointer items-center gap-3 p-4 font-bold">
        <input type="checkbox" className="h-6 w-6 accent-[#2563eb]"
          checked={lesson?.done ?? false}
          aria-label="تعليم الدرس كمكتمل"
          onChange={(e) => guard(() => toggleDone.mutate(e.target.checked))} />
        خلّصت الدرس ده {lesson?.done ? "✓" : "(+١٠ نقاط XP أول مرة)"}
      </label>

      <ErrorNote message={error} />
      {(askAi.isPending || makeCards.isPending) && <Spinner label="Edrak AI بيجهّز لك الشرح…" />}
      {aiText && (
        <div className="card mt-5 p-5">
          <p className="text-xs font-black text-[var(--accent)]">
            {aiLabel} — مولّد بالذكاء الاصطناعي، راجعه مع كتاب المدرسة
          </p>
          <div className="prose-ai mt-2">{aiText}</div>
          <button type="button" className="chip mt-4 px-4 py-2 text-sm font-bold"
            onClick={() => nav({
              tab: "ai", subject: subjectName,
              preset: `عندي سؤال في درس «${lessonTitle}» (${subjectName}): `,
            })}>
            اسأل Edrak AI عن الدرس ده ←
          </button>
        </div>
      )}

      <SectionTitle sub="بحث حقيقي في يوتيوب عن شرح الدرس">🎬 فيديوهات شرح</SectionTitle>
      {!videos.data && !videos.isFetching && (
        <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black"
          onClick={() => videos.refetch()}>
          دوّر على فيديوهات شرح للدرس
        </button>
      )}
      {videos.isFetching && <Spinner label="بندوّر على فيديوهات…" />}
      {videos.error && <ErrorNote message={errMsg(videos.error)} />}
      {videos.data && (
        videos.data.results.length === 0
          ? <Empty icon="🎬" title="مفيش نتائج فيديو للدرس ده دلوقتي" />
          : (
            <div className="space-y-2">
              {videos.data.results.map((v) => (
                <a key={v.url} href={v.url} target="_blank" rel="noreferrer"
                  className="card block p-4 transition hover:-translate-y-0.5">
                  <p className="font-bold leading-7">▶️ {v.title}</p>
                  <p className="mt-1 text-xs text-[var(--dim)]">{v.source}</p>
                  {v.snippet && <p className="mt-1 text-sm text-[var(--dim)]">{v.snippet}</p>}
                </a>
              ))}
              <p className="text-xs text-[var(--dim)]">
                الفيديوهات دي من قنوات تعليمية على يوتيوب وبتتفتح هناك؛ المنصة ما بتعيدش نشرها.
              </p>
            </div>
          )
      )}
    </div>
  );
}
