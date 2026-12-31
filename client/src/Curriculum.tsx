import { storage } from "./storage";
import { useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, SubTabs, useApp } from "./lib";
import { Icon } from "./icons";


export function useCurriculum() {
  const { token } = useApp();
  return useQuery({
    queryKey: ["curriculum", token],
    queryFn: () => api.getCurriculum({ token: token ?? undefined }),
  });
}

export function CurriculumHome() {
  const { nav, term, setTerm } = useApp();
  const curr = useCurriculum();
  const [tab, setTab] = useState("subjects");
  if (curr.isPending) return <Spinner label="بنجهّز المنهج…" />;
  if (!curr.data) return <Empty icon="alert" title="المنهج مش متاح دلوقتي" hint={errMsg(curr.error)} />;
  const data = curr.data;
  return (
    <div>
      <h1 className="text-2xl font-black">منهج ثالثة إعدادي ٢٠٢٦/٢٠٢٧</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        الوحدات والدروس بترتيب كتب الطالب الرسمية. افتح أي درس وهتلاقي شرح Ma3refa AI وملخص
        وبطاقات مراجعة واختبار سريع وفيديوهات شرح.
      </p>
      <SubTabs label="أقسام المنهج" value={tab} onChange={setTab} tabs={[
        { id: "subjects", label: "المواد والدروس", icon: "curriculum" },
        { id: "formulas", label: "مركز القوانين", icon: "zap" },
      ]} />
      {tab === "subjects" && (<>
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
          <Empty icon="calendar" title="دروس الترم الثاني لسه ما صدرتش رسميًا"
            hint="اتحققنا يوم ٣١ ديسمبر ٢٠٢٦ من مكتبة الوزارة الإلكترونية: كتب الترم الثاني للصف الثالث الإعدادي لسه ما نزلتش رسميًا لأي مادة، فمش هنخترع دروس. أول ما تنزل هتتضاف هنا بترتيب الكتاب. مدرسك الشخصي شغال معاك في الترم الثاني لشرح أي فكرة." />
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
              <button key={s.id} type="button" className="card subject-accent p-4 text-start transition hover:-translate-y-0.5"
                style={{ "--subj": s.color } as CSSProperties}
                aria-label={`منهج ${s.name}`}
                onClick={() => nav({ tab: "curriculum", subject: s.id })}>
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ background: `color-mix(in srgb, ${s.color} 14%, transparent)`, color: s.color }} aria-hidden><Icon name={s.icon} size={26} /></span>
                  <div className="flex-1">
                    <p className="font-black">{s.name}</p>
                    <p className="text-xs text-[var(--dim)]">
                      {arNum(s.units.length)} وحدات — {arNum(lessons.length)} درسًا
                      {s.added ? "" : " — غير مضافة للمجموع"}
                    </p>
                  </div>
                  <span className="font-black text-[var(--accent-strong)]">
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

      </>)}
      {tab === "formulas" && (<>
      <SectionTitle sub="أهم القوانين والقواعد في مكان واحد"><Icon name="zap" size={24} className="text-[var(--accent-strong)]" /> مركز القوانين</SectionTitle>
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
      </>)}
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
  if (!subject) return <Empty icon="search" title="المادة مش موجودة" />;
  const custom = (curr.data?.customLessons ?? []).filter((l) => l.subject === subjectId && l.term === 1);
  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold"
        onClick={() => nav({ tab: "curriculum" })}><Icon name="back" size={16} /> كل المواد</button>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: `color-mix(in srgb, ${subject.color} 14%, transparent)`, color: subject.color }} aria-hidden><Icon name={subject.icon} size={30} /></span>
        <div>
          <h1 className="text-2xl font-black">{subject.name}</h1>
          <p className="text-xs text-[var(--dim)]">{subject.source}</p>
        </div>
      </div>
      <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black"
        onClick={() => nav({ tab: "models", subject: subjectId === "tech" ? "tech" : subjectId })}>
        حل النماذج الاسترشادية في {subject.name} <Icon name="forward" size={16} />
      </button>
      {subject.units.map((u) => (
        <div key={u.title}>
          <SectionTitle>{u.title}</SectionTitle>
          <div className="space-y-2">
            {u.lessons.map((l) => (
              <div key={l.key} className="card flex items-center gap-3 p-3">
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={l.done} className="h-6 w-6 accent-[var(--accent-dark)]"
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
                <span aria-hidden className="text-[var(--dim)]"><Icon name="chevron" size={18} /></span>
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

  const [teachText, setTeachText] = useState("");
  const [offlineSaved, setOfflineSaved] = useState(
    () => Boolean(storage.getItem(`edrakx-offline-${lessonKey}`)));
  const askAi = useMutation({
    mutationFn: (mode: "teacher" | "revision" | "explain" | "summarize" | "teachback") =>
      api.aiChat({
        token: token ?? undefined, mode, subject: subjectName,
        message: mode === "revision"
          ? `اعمل ملخص مراجعة لدرس «${lessonTitle}» في مادة ${subjectName} لطالب ثالثة إعدادي: أهم النقاط والتعريفات والقوانين والغلطات الشائعة.`
          : mode === "summarize"
            ? `اعمل خريطة ذهنية نصية لدرس «${lessonTitle}» في مادة ${subjectName}: الفكرة الرئيسية في النص، وفروعها، وتحت كل فرع نقاطه، بشكل شجري واضح بمسافات بادئة.`
            : mode === "teachback"
              ? `أنا طالب ثالثة إعدادي وهشرح درس «${lessonTitle}» (${subjectName}) بكلامي، قيّم فهمي وصحح الناقص: ${teachText}`
              : `اشرح درس «${lessonTitle}» في مادة ${subjectName} لطالب ثالثة إعدادي من الصفر: أهداف التعلم، شرح مبسط، أمثلة، أهم النقاط والمصطلحات والتعريفات، وأهم ما يأتي منه في الامتحان، وسؤال فهم في الآخر.`,
      }),
    onSuccess: (r, mode) => {
      setAiText(r.reply);
      setAiLabel(mode === "revision" ? "ملخص مراجعة من Ma3refa AI"
        : mode === "summarize" ? "خريطة ذهنية من Ma3refa AI"
        : mode === "teachback" ? "تقييم Ma3refa AI لشرحك"
        : "شرح Ma3refa AI");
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
        onClick={() => nav({ tab: "curriculum", subject: subjectId })}><Icon name="back" size={16} /> منهج {subjectName}</button>
      <h1 className="mt-4 text-2xl font-black leading-snug">{lessonTitle}</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">{subjectName} — الترم الأول ٢٠٢٦/٢٠٢٧</p>
      {lesson?.focus && <p className="chip mt-3 inline-block px-3 py-1.5 text-sm font-bold">{lesson.focus}</p>}
      <div className="card mt-4 p-4">
        <p className="flex items-center gap-2 font-black"><Icon name="target" size={19} className="text-[var(--accent-strong)]" /> أهداف الدرس</p>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm leading-7">
          <li>تفهم الفكرة الرئيسية في «{lessonTitle}» وتقدر تشرحها بكلامك.</li>
          <li>تعرف المصطلحات والتعريفات والقوانين الأساسية في الدرس.</li>
          <li>تحل أسئلة عليه من النماذج الاسترشادية الرسمية من غير ما تبص على الحل.</li>
        </ul>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button type="button" className="btn-grad rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("teacher"))}>
          <span className="flex items-center justify-center gap-2"><Icon name="ai" size={19} /> اشرح لي الدرس</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("revision"))}>
          <span className="flex items-center justify-center gap-2"><Icon name="revision" size={19} /> ملخص مراجعة</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("explain"))}>
          <span className="flex items-center justify-center gap-2"><Icon name="lightbulb" size={19} /> اشرح بطريقة تانية</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={makeCards.isPending} onClick={() => guard(() => makeCards.mutate())}>
          <span className="flex items-center justify-center gap-2"><Icon name="flashcards" size={19} /> بطاقات مراجعة</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          onClick={() => nav({ tab: "exams" })}>
          <span className="flex items-center justify-center gap-2"><Icon name="exams" size={19} /> اختبار على الدرس</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          disabled={askAi.isPending} onClick={() => guard(() => askAi.mutate("summarize"))}>
          <span className="flex items-center justify-center gap-2"><Icon name="layers" size={19} /> خريطة ذهنية</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          aria-pressed={offlineSaved}
          onClick={() => {
            if (offlineSaved) {
              storage.removeItem(`edrakx-offline-${lessonKey}`);
              setOfflineSaved(false);
            } else {
              storage.setItem(`edrakx-offline-${lessonKey}`,
                JSON.stringify({ subjectName, lessonTitle, text: aiText, savedAt: new Date().toISOString() }));
              setOfflineSaved(true);
            }
          }}>
          <span className="flex items-center justify-center gap-2"><Icon name="offline" size={19} /> {offlineSaved ? "محفوظ دون اتصال" : "احفظ دون اتصال"}</span>
        </button>
        <button type="button" className="chip rounded-2xl px-3 py-3 font-black"
          aria-pressed={saved === true}
          onClick={() => guard(() => bookmark.mutate())}>
          <span className="flex items-center justify-center gap-2"><Icon name="bookmark" size={19} /> {saved ? "محفوظ" : "احفظ الدرس"}</span>
        </button>
      </div>

      <label className="card mt-4 flex cursor-pointer items-center gap-3 p-4 font-bold">
        <input type="checkbox" className="h-6 w-6 accent-[var(--accent-dark)]"
          checked={lesson?.done ?? false}
          aria-label="تعليم الدرس كمكتمل"
          onChange={(e) => guard(() => toggleDone.mutate(e.target.checked))} />
        خلّصت الدرس ده {lesson?.done ? "" : "(+١٠ نقاط XP أول مرة)"}
      </label>

      <ErrorNote message={error} />
      {(askAi.isPending || makeCards.isPending) && <Spinner label="Ma3refa AI بيجهّز لك الشرح…" />}
      {aiText && (
        <div className="card mt-5 p-5">
          <p className="text-xs font-black text-[var(--accent-strong)]">
            {aiLabel} — مولّد بالذكاء الاصطناعي، راجعه مع كتاب المدرسة
          </p>
          <div className="prose-ai mt-2">{aiText}</div>
          <button type="button" className="chip mt-4 px-4 py-2 text-sm font-bold"
            onClick={() => nav({
              tab: "ai", subject: subjectName,
              preset: `عندي سؤال في درس «${lessonTitle}» (${subjectName}): `,
            })}>
            اسأل Ma3refa AI عن الدرس ده <Icon name="forward" size={16} />
          </button>
        </div>
      )}

      <div className="card mt-5 p-4">
        <p className="flex items-center gap-2 font-black"><Icon name="gradcap" size={20} className="text-[var(--accent-strong)]" /> Teach Me Back — علّمني إنت</p>
        <p className="mt-1 text-sm text-[var(--dim)]">
          اشرح الدرس بكلامك كأنك بتعلّم صاحبك، وMa3refa AI هيقيّم فهمك ويقولك إيه الناقص.
        </p>
        <label className="mt-3 block text-sm font-bold" htmlFor="teachback-text">شرحك للدرس</label>
        <textarea id="teachback-text" rows={4} value={teachText}
          onChange={(e) => setTeachText(e.target.value)}
          placeholder="اكتب شرحك هنا…" />
        <button type="button" className="btn-grad mt-3 w-full rounded-2xl px-5 py-3 font-black"
          disabled={askAi.isPending}
          onClick={() => {
            if (!teachText.trim()) { setError("اكتب شرحك الأول."); return; }
            guard(() => askAi.mutate("teachback"));
          }}>
          قيّم شرحي
        </button>
        {aiText && (
          <button type="button" className="chip mt-3 w-full rounded-2xl px-5 py-3 font-black"
            onClick={() => {
              const url = URL.createObjectURL(new Blob(
                [`${subjectName} — ${lessonTitle}\n\n${aiText}`], { type: "text/plain" }));
              const a = document.createElement("a");
              a.href = url; a.download = `${lessonTitle}.txt`; a.click();
              URL.revokeObjectURL(url);
            }}>
            <span className="flex items-center justify-center gap-2"><Icon name="download" size={18} /> نزّل الملخص للقراءة دون اتصال</span>
          </button>
        )}
      </div>

      <SectionTitle sub="بحث حقيقي في يوتيوب عن شرح الدرس — الفيديو بيشتغل بتضمين يوتيوب الرسمي"><Icon name="clapperboard" size={24} className="text-[var(--accent-strong)]" /> فيديوهات شرح</SectionTitle>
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
          ? <Empty icon="clapperboard" title="مفيش نتائج فيديو للدرس ده دلوقتي" />
          : (
            <div className="space-y-2">
              {videos.data.results.map((v) => {
                const ytId = v.url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)?.[1];
                return (
                  <article key={v.url} className="card p-4">
                    <p className="flex items-start gap-2 font-bold leading-7"><Icon name="play" size={19} className="mt-1 text-[var(--accent-strong)]" /> {v.title}</p>
                    <p className="mt-1 text-xs text-[var(--dim)]">{v.source}</p>
                    {v.snippet && <p className="mt-1 text-sm text-[var(--dim)]">{v.snippet}</p>}
                    {ytId && (
                      <iframe title={`فيديو شرح: ${v.title}`} loading="lazy"
                        src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                        allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen
                        className="mt-3 aspect-video w-full rounded-xl border border-[var(--border)]" />
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a href={v.url} target="_blank" rel="noreferrer" className="chip px-3.5 py-2 text-sm font-bold">
                        افتح على يوتيوب
                      </a>
                      <button type="button" className="chip px-3.5 py-2 text-sm font-bold"
                        aria-label={`حفظ فيديو ${v.title} في المفضلة`}
                        onClick={() => guard(() => {
                          api.toggleBookmark({
                            token: token ?? undefined, kind: "video", ref: v.url,
                            title: v.title,
                          }).then((r) => setAiText(r.saved
                            ? "اتحفظ الفيديو في محفوظاتك."
                            : "اتشال الفيديو من محفوظاتك."))
                            .catch((e) => setError(errMsg(e)));
                        })}>
                        <span className="flex items-center gap-1.5"><Icon name="bookmark" size={16} /> مفضلة</span>
                      </button>
                    </div>
                  </article>
                );
              })}
              <p className="text-xs text-[var(--dim)]">
                الفيديوهات دي من قنوات تعليمية على يوتيوب وبتتفتح هناك؛ المنصة ما بتعيدش نشرها.
              </p>
            </div>
          )
      )}
    </div>
  );
}
