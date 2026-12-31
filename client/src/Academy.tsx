import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, Spinner, SubTabs, useApp } from "./lib";
import { Icon } from "./icons";
import { ACADEMY, CODE_FIELDS, CODE_TRACKS, runnableKind, trackLessons, type Course, type CourseLesson } from "./catalog";
import { CodePlayground } from "./Playground";

const FIELDS = actionFields<typeof Actions>();

type Boot = ApiResponse<typeof api, "getBootstrap">;

function useAcademyProgress() {
  const { token } = useApp();
  return useQuery({
    queryKey: ["academy", token],
    queryFn: () => api.getAcademyProgress({ token: token ?? undefined }),
    enabled: !!token,
  });
}

function LessonCard({ courseKey, lesson, done, tryTrackKey }: {
  courseKey: string; lesson: CourseLesson; done: boolean; tryTrackKey?: string;
}) {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [error, setError] = useState("");
  const complete = useMutation({
    mutationFn: () => api.completeAcademyLesson({
      token: token ?? undefined, courseKey, lessonKey: lesson.key, quizChoice: choice ?? -1,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academy"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const quizOk = choice === lesson.quiz.correct;
  return (
    <article className="card p-4">
      <button type="button" className="flex w-full items-center gap-3 text-start"
        aria-expanded={open} aria-label={`${open ? "إغلاق" : "فتح"} درس ${lesson.title}`}
        onClick={() => setOpen(!open)}>
        <span className={done ? "text-[var(--good)]" : "text-[var(--accent-strong)]"} aria-hidden>
          <Icon name={done ? "check" : "play"} size={24} />
        </span>
        <span className="flex-1 font-black">{lesson.title}</span>
        <span className="text-sm text-[var(--dim)]">{done ? "مكتمل" : open ? "اقفل" : "افتح"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="leading-8">{lesson.body}</p>
          {lesson.example && (
            <>
              <pre dir="ltr" className="overflow-x-auto rounded-xl bg-[var(--navy)] p-4 text-left text-sm leading-6 text-[var(--code-text)]">
                {lesson.example}
              </pre>
              {tryTrackKey && (
                <button type="button"
                  className="chip flex items-center gap-2 rounded-xl px-4 py-2.5 font-black text-[var(--accent-strong)]"
                  aria-label={`جرّب مثال درس ${lesson.title} في مكان تجربة الأكواد`}
                  onClick={() => window.dispatchEvent(new CustomEvent("edrakx-try-code", {
                    detail: { trackKey: tryTrackKey, code: lesson.example },
                  }))}>
                  <Icon name="terminal" size={17} /> جرّب المثال في مكان تجربة الأكواد
                </button>
              )}
            </>
          )}
          <p className="rounded-xl bg-[var(--surface2)] px-4 py-3 text-sm leading-7">
            <span className="font-black text-[var(--accent-strong)]">تمرين عملي: </span>{lesson.exercise}
          </p>
          <div>
            <p className="font-bold">{lesson.quiz.q}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {lesson.quiz.options.map((opt, i) => (
                <button key={i} type="button" aria-pressed={choice === i}
                  onClick={() => setChoice(i)}
                  className={`${choice === i ? (quizOk ? "border-2 border-[var(--good)] bg-[var(--surface)]" : "border-2 border-[var(--bad)] bg-[var(--surface)]") : "chip"} rounded-xl px-4 py-2.5 text-start font-semibold`}>
                  {opt}
                </button>
              ))}
            </div>
            {choice !== null && (
              <p className="mt-2 font-bold" role="status">
                {quizOk ? "صح، أحسنت." : "مش دي — راجع الشرح وجرّب تاني."}
              </p>
            )}
          </div>
          <ErrorNote message={error} />
          {!done && (
            <button type="button" className="btn-grad w-full rounded-2xl px-5 py-3 font-black disabled:opacity-50"
              disabled={!quizOk || complete.isPending}
              onClick={() => {
                if (!token) { requireAuth({ tab: "academy" }); return; }
                complete.mutate();
              }}>
              {quizOk ? "علّم الدرس كمكتمل (+١٥ XP)" : "جاوب سؤال الدرس صح الأول"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function CourseView({ course, boot, backLabel, onBack, tryTrackKey }: {
  course: Course; boot: Boot; backLabel: string; onBack: () => void; tryTrackKey?: string;
}) {
  const { token, requireAuth } = useApp();
  const progress = useAcademyProgress();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [cert, setCert] = useState<null | { code: string; courseTitle: string; createdAt: string }>(null);
  const doneSet = new Set(progress.data?.done ?? []);
  const doneCount = course.lessons.filter((l) => doneSet.has(`${course.key}:${l.key}`)).length;
  const existingCert = progress.data?.certificates.find((c) => c.courseKey === course.key);
  const issue = useMutation({
    mutationFn: () => api.issueCertificate({
      token: token ?? undefined, courseKey: course.key,
      courseTitle: course.title, totalLessons: course.lessons.length,
    }),
    onSuccess: (r) => {
      setCert(r);
      queryClient.invalidateQueries({ queryKey: ["academy"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const shownCert = cert ?? (existingCert
    ? { code: existingCert.code, courseTitle: existingCert.courseTitle, createdAt: existingCert.createdAt }
    : null);

  const downloadCert = () => {
    if (!shownCert || !boot.student) return;
    const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة إتمام</title></head>` +
      `<body style="font-family:sans-serif;text-align:center;padding:60px;background:#050d2b">` +
      `<div style="background:#fff;border:4px solid #f97316;outline:2px solid #0a1a47;outline-offset:-14px;border-radius:24px;padding:48px">` +
      `<h1 style="color:#0a1a47">مَعْرِفَة | MA3REFA — شهادة إتمام</h1>` +
      `<p>تشهد منصة مَعْرِفَة | MA3REFA أن الطالب</p><h2>${boot.student.displayName}</h2>` +
      `<p>أتمّ بنجاح كورس</p><h2>${shownCert.courseTitle}</h2>` +
      `<p>كود الشهادة: ${shownCert.code}</p>` +
      `<p>${new Date(shownCert.createdAt).toLocaleDateString("ar-EG")}</p></div></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url; a.download = `certificate-${shownCert.code}.html`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold" onClick={onBack}><Icon name="back" size={16} /> {backLabel}</button>
      <div className="hero-grad mt-4 rounded-3xl px-5 py-6">
        <p className="flex items-center gap-2 text-sm font-bold opacity-90">
          <Icon name={course.icon} size={18} /> {course.cat} — {course.level} — مجاني بالكامل
        </p>
        <h1 className="mt-1 text-2xl font-black">{course.title}</h1>
        <p className="mt-1 text-sm leading-7 opacity-95">{course.desc}</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1"><ProgressBar pct={(doneCount / course.lessons.length) * 100} color="var(--accent)" /></div>
          <span className="font-black">{arNum(doneCount)}/{arNum(course.lessons.length)} درس</span>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        {course.lessons.map((l) => (
          <LessonCard key={l.key} courseKey={course.key} lesson={l} tryTrackKey={tryTrackKey}
            done={doneSet.has(`${course.key}:${l.key}`)} />
        ))}
      </div>
      <ErrorNote message={error} />
      {shownCert ? (
        <div className="card mt-5 border-2 !border-[var(--accent)] p-6 text-center">
          <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><Icon name="award" size={52} /></p>
          <h2 className="grad-title mt-2 text-xl font-black">شهادة إتمام رقمية</h2>
          <p className="mt-1">{boot.student?.displayName} — {shownCert.courseTitle}</p>
          <p className="mt-1 text-sm text-[var(--dim)]" dir="ltr">{shownCert.code}</p>
          <button type="button" className="btn-grad mt-4 rounded-2xl px-5 py-3 font-black" onClick={downloadCert}>
            <span className="flex items-center gap-2"><Icon name="download" size={18} /> نزّل الشهادة</span>
          </button>
        </div>
      ) : doneCount === course.lessons.length && (
        <button type="button" className="btn-grad mt-5 w-full rounded-2xl px-5 py-4 text-lg font-black"
          disabled={issue.isPending}
          onClick={() => { if (!token) { requireAuth({ tab: "academy" }); return; } issue.mutate(); }}>
          <span className="flex items-center justify-center gap-2"><Icon name="award" size={22} /> استلم شهادة الإتمام (+١٠٠ XP)</span>
        </button>
      )}
    </div>
  );
}

export function AcademyHome({ boot, courseKey }: { boot: Boot; courseKey?: string }) {
  const { nav, token } = useApp();
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("الكل");
  const progress = useAcademyProgress();
  const cats = ["الكل", ...new Set(ACADEMY.map((c) => c.cat))];
  const doneSet = new Set(progress.data?.done ?? []);
  const course = ACADEMY.find((c) => c.key === courseKey);
  if (course) return <CourseView course={course} boot={boot} backLabel="كل الكورسات"
    onBack={() => nav({ tab: "academy" })} />;
  const list = ACADEMY.filter((c) =>
    (cat === "الكل" || c.cat === cat) &&
    (!search || c.title.includes(search) || c.desc.includes(search)));
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="academy" size={28} /> Ma3refa Academy</h1>
        <p className="mt-1 text-sm leading-7 opacity-95">
          كورسات مهارات الدراسة والتفكير المنطقي وحل المشكلات والإنجليزية والمهارات الرقمية
          والذكاء الاصطناعي والبرمجة — كلها مجانية، بشهادة إتمام رقمية عند إنهاء الكورس.
        </p>
        {progress.data && progress.data.certificates.length > 0 && (
          <p className="mt-2 flex items-center gap-2 font-black">
            <Icon name="award" size={18} /> عندك {arNum(progress.data.certificates.length)} شهادة إتمام
          </p>
        )}
      </div>
      <div className="mt-4">
        <label className="text-sm font-bold" htmlFor="academy-search">دوّر في الكورسات</label>
        <input id="academy-search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="مثال: ذكاء اصطناعي، إنجليزية، تركيز…" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="تصنيفات الكورسات">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`rounded-full px-3.5 py-2 text-sm font-bold ${cat === c ? "btn-grad" : "chip"}`}>{c}</button>
        ))}
      </div>
      {!token && (
        <p className="card mt-4 p-4 text-sm font-bold">
          تقدر تتصفح الكورسات من غير حساب؛ سجّل دخولك عشان تقدمك وشهاداتك يتحفظوا.
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {list.map((c) => {
          const done = c.lessons.filter((l) => doneSet.has(`${c.key}:${l.key}`)).length;
          return (
            <button key={c.key} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
              aria-label={`فتح كورس ${c.title}`}
              onClick={() => nav({ tab: "academy", course: c.key })}>
              <p className="flex items-center gap-2 text-xs font-bold text-[var(--dim)]">
                <Icon name={c.icon} size={16} className="text-[var(--accent-strong)]" /> {c.cat} — {c.level}
              </p>
              <p className="mt-1 font-black">{c.title}</p>
              <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{c.desc}</p>
              <div className="mt-3"><ProgressBar pct={(done / c.lessons.length) * 100} /></div>
              <p className="mt-1 text-xs font-bold text-[var(--dim)]">
                {arNum(c.lessons.length)} دروس — خلّصت {arNum(done)}
              </p>
            </button>
          );
        })}
      </div>
      {list.length === 0 && <Empty icon="search" title="مفيش كورس مطابق لبحثك" />}
    </div>
  );
}

/* ---------- AI Coding Tutor (مكان تجربة الأكواد في Playground.tsx) ---------- */
function CodingTutor({ initialMessage }: { initialMessage?: string }) {
  const { token, requireAuth } = useApp();
  const [message, setMessage] = useState(initialMessage ?? "");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const ask = useMutation({
    mutationFn: () => api.aiChat({
      token: token ?? undefined, mode: "coding", subject: "البرمجة", message: message.trim(),
    }),
    onSuccess: (r) => { setReply(r.reply); setError(""); },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="card scroll-mt-24 p-4" id="coding-tutor">
      <h2 className="grad-title flex items-center gap-2 font-black"><Icon name="bot" size={20} className="text-[var(--accent-strong)]" /> AI Coding Tutor — مدرس البرمجة</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        الصق كودك أو رسالة الخطأ، وهيشرح لك سطرًا بسطر ويقترح إصلاحًا وتمرينًا.
      </p>
      <label className="mt-3 block text-sm font-bold" htmlFor="coding-tutor">كودك أو سؤالك</label>
      <textarea {...FIELDS.aiChat.message} id="coding-tutor" rows={5} value={message} onChange={(e) => setMessage(e.target.value)}
        placeholder="مثال: اشرح الكود ده، أو: الخطأ ده معناه إيه؟ ..." />
      <ErrorNote message={error} />
      <button type="button" className="btn-grad mt-3 w-full rounded-2xl px-5 py-3 font-black"
        disabled={ask.isPending}
        onClick={() => {
          if (!message.trim()) { setError("اكتب كودك أو سؤالك الأول."); return; }
          if (!token) { requireAuth({ tab: "code" }); return; }
          ask.mutate();
        }}>
        {ask.isPending ? "المدرس بيراجع كودك…" : "اسأل مدرس البرمجة"}
      </button>
      {reply && <div className="prose-ai mt-4 rounded-xl bg-[var(--surface2)] p-4">{reply}</div>}
    </div>
  );
}

export function CodeHome({ boot, trackKey }: { boot: Boot; trackKey?: string }) {
  const { nav } = useApp();
  const [tab, setTab] = useState("tracks");
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("الكل");
  const [tutorMsg, setTutorMsg] = useState("");
  const [tutorNonce, setTutorNonce] = useState(0);
  const progress = useAcademyProgress();
  const doneSet = new Set(progress.data?.done ?? []);
  const track = CODE_TRACKS.find((t) => t.key === trackKey);
  const course = useMemo<Course | null>(() => track ? {
    key: `code-${track.key}`, title: `مسار ${track.name}`, cat: track.cat ?? "Code Academy",
    icon: "code", level: track.level, desc: track.use, lessons: trackLessons(track),
  } : null, [track]);
  const askTutor = (message: string) => {
    setTutorMsg(message);
    setTutorNonce((n) => n + 1);
    setTab("tutor");
    window.setTimeout(() =>
      document.getElementById("coding-tutor")?.scrollIntoView({ behavior: "smooth" }), 60);
  };
  if (course && track) return (
    <div>
      <CourseView course={course} boot={boot} backLabel="كل مسارات البرمجة"
        tryTrackKey={track.key} onBack={() => nav({ tab: "code" })} />
      <div className="mt-5 space-y-4">
        <CodePlayground initialTrackKey={track.key} onAskTutor={askTutor} />
        <CodingTutor key={tutorNonce} initialMessage={tutorMsg} />
      </div>
    </div>
  );
  const cats = ["الكل", ...new Set(CODE_TRACKS.map((t) => t.cat ?? "لغات أخرى"))];
  const runnableCount = CODE_TRACKS.filter((t) => runnableKind(t)).length;
  const list = CODE_TRACKS.filter((t) =>
    (cat === "الكل" || (t.cat ?? "لغات أخرى") === cat) &&
    (!search || t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.use.includes(search) || (t.cat ?? "").includes(search)));
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="code" size={28} /> Ma3refa Code Academy</h1>
        <p className="mt-1 text-sm leading-7 opacity-95">
          تعلّم البرمجة من الصفر: {arNum(CODE_TRACKS.length)} لغة وتقنية، كل واحدة ليها مسار
          ودروس مكتوبة وأمثلة كود وتمارين واختبارات ومشروع أول. و{arNum(runnableCount)} منهم
          بيشتغلوا فعليًا في مكان تجربة الأكواد وتظهر نتيجتهم، والباقي شرح وأمثلة
          لحد ما تتوصل بيئة تشغيلهم الرسمية. كله مجاني.
        </p>
        <button type="button"
          className="mt-4 flex items-center gap-2 btn-on-navy rounded-2xl px-5 py-3 font-black"
          aria-label="افتح مكان تجربة الأكواد"
          onClick={() => setTab("editor")}>
          <Icon name="terminal" size={20} /> مكان تجربة الأكواد — اكتب وشغّل وشوف النتيجة
        </button>
      </div>
      <SubTabs label="أقسام أكاديمية البرمجة" value={tab} onChange={setTab} tabs={[
        { id: "tracks", label: "مسارات اللغات", icon: "code" },
        { id: "editor", label: "مكان تجربة الأكواد", icon: "terminal" },
        { id: "fields", label: "مجالات البرمجة", icon: "layers" },
        { id: "tutor", label: "مدرس البرمجة AI", icon: "bot" },
      ]} />
      {tab === "tracks" && (<>
        <div className="mt-4">
          <label className="text-sm font-bold" htmlFor="code-search">دوّر على لغة أو مجال</label>
          <input id="code-search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="مثال: Python، ألعاب، موبايل…" />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="تصنيفات اللغات">
          {cats.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold ${cat === c ? "btn-grad" : "chip"}`}>{c}</button>
          ))}
        </div>
        <p className="mt-3 text-sm font-bold text-[var(--dim)]" role="status">
          ظاهر {arNum(list.length)} من {arNum(CODE_TRACKS.length)} لغة وتقنية
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {list.map((t) => {
            const lessons = trackLessons(t);
            const done = lessons.filter((l) => doneSet.has(`code-${t.key}:${l.key}`)).length;
            const kind = runnableKind(t);
            return (
              <button key={t.key} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
                aria-label={`فتح مسار ${t.name}`}
                onClick={() => nav({ tab: "code", track: t.key })}>
                <p className="flex items-center gap-2 font-black" dir="ltr">
                  <Icon name="code" size={19} className="text-[var(--accent-strong)]" /> {t.name}
                  <span className="ms-auto text-xs font-bold text-[var(--dim)]" dir="rtl">{t.level}</span>
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{t.use}</p>
                <div className="mt-3"><ProgressBar pct={(done / lessons.length) * 100} /></div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs font-bold text-[var(--dim)]">
                  <span>{t.cat ?? "لغات أخرى"} — {arNum(lessons.length)} دروس + مشروع — خلّصت {arNum(done)}</span>
                  {kind === "browser" && (
                    <span className="flex items-center gap-1 text-[var(--good)]">
                      <Icon name="check" size={13} /> بيشتغل في متصفحك
                    </span>)}
                  {kind === "external" && (
                    <span className="flex items-center gap-1 text-[var(--accent-strong)]">
                      <Icon name="cloud" size={13} /> بيشتغل في بيئة خارجية
                    </span>)}
                  {kind === null && <span>شرح وأمثلة — التشغيل في بيئته الرسمية</span>}
                </p>
              </button>
            );
          })}
        </div>
        {list.length === 0 && <Empty icon="search" title="مفيش لغة مطابقة لبحثك" />}
      </>)}
      {tab === "fields" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {CODE_FIELDS.map((f) => (
            <button key={f.title} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
              aria-label={`مجال ${f.title} — افتح المسار المناسب`}
              onClick={() => nav({ tab: "code", track: f.track })}>
              <p className="flex items-center gap-2 font-black">
                <Icon name={f.icon} size={20} className="text-[var(--accent-strong)]" /> {f.title}
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">{f.desc}</p>
              <p className="mt-2 text-sm font-bold text-[var(--accent-strong)]">
                ابدأ بمسار {CODE_TRACKS.find((t) => t.key === f.track)?.name} <Icon name="forward" size={16} />
              </p>
            </button>
          ))}
        </div>
      )}
      {tab === "editor" && (
        <div className="mt-4"><CodePlayground onAskTutor={askTutor} /></div>
      )}
      {tab === "tutor" && (
        <div className="mt-4"><CodingTutor key={tutorNonce} initialMessage={tutorMsg} /></div>
      )}
      {progress.isPending && <Spinner label="بنحمّل تقدمك…" />}
    </div>
  );
}
