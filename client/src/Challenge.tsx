import { storage } from "./storage";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, ProgressBar, SectionTitle, Spinner, SubTabs, useApp, MathText, WrittenGrade, AvatarImg } from "./lib";
import { Icon } from "./icons";
import { QuestionFigure, hasFigure } from "./Figures";

type Boot = ApiResponse<typeof api, "getBootstrap">;
type Challenge = ApiResponse<typeof api, "listChallenges">["challenges"][number];
type ModelData = ApiResponse<typeof api, "getModel">;
type Q = Extract<ModelData["items"][number], { type: "question" }>;
const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

export function ChallengeHome({ boot }: { boot: Boot }) {
  const { token, requireAuth } = useApp();
  const [tab, setTab] = useState("mine");
  const [openId, setOpenId] = useState<number | null>(null);

  if (!token) {
    return (
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black">
          <Icon name="challenge" size={28} className="text-[var(--accent-strong)]" /> تحدي صديق
        </h1>
        <div className="mt-4">
          <Empty icon="challenge" title="تحدّي صاحبك على نفس النموذج"
            hint="اعمل تحدي على أي نموذج استرشادي، وابعت كود الدعوة لصاحبك، وانتوا الاتنين تحلوا نفس النموذج واللي يجيب أعلى يكسب. محتاج حساب مجاني عشان نتيجتك تتحفظ."
            action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
              onClick={() => requireAuth({ tab: "challenge" })}>اعمل حساب أو سجّل دخول</button>} />
        </div>
      </div>
    );
  }
  if (openId !== null)
    return <ChallengeRoom id={openId} onBack={() => setOpenId(null)} />;

  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="flex items-center gap-2 text-2xl font-black">
          <Icon name="challenge" size={28} /> تحدي صديق
        </h1>
        <p className="mt-1 text-sm opacity-90">
          اختر نموذجًا، ابعت كود الدعوة لصاحبك، وحلّوا نفس النموذج.
          النتيجة بتظهر مباشرة، والفائز بياخد ٣٠ نقطة XP زيادة.
        </p>
      </div>
      <SubTabs label="أقسام تحدي صديق" value={tab} onChange={setTab} tabs={[
        { id: "mine", label: "تحدياتي", icon: "challenge" },
        { id: "create", label: "تحدي جديد", icon: "plus" },
        { id: "join", label: "انضم بكود", icon: "users" },
      ]} />
      {tab === "mine" && <MyChallenges onOpen={setOpenId} goCreate={() => setTab("create")} />}
      {tab === "create" && <CreateChallenge boot={boot} onOpen={setOpenId} />}
      {tab === "join" && <JoinChallenge onOpen={setOpenId} />}
    </div>
  );
}

function statusLabel(c: Challenge): string {
  if (c.status === "done") return c.draw ? "خلص بالتعادل" : `الفائز: ${c.winnerNames[0] ?? ""}`;
  if (c.status === "waiting")
    return `مستني باقي الطلاب (${arNum(c.participants.length)}/${arNum(c.maxPlayers)})`;
  return "التحدي شغال";
}

function ChallengeCard({ c, onOpen }: { c: Challenge; onOpen: (id: number) => void }) {
  return (
    <button type="button" onClick={() => onOpen(c.id)}
      aria-label={`فتح تحدي ${c.subjectName} النموذج ${c.modelIndex + 1}`}
      className="card w-full p-4 text-start transition hover:-translate-y-0.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
          <Icon name="challenge" size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-black">{c.subjectName} — النموذج {arNum(c.modelIndex + 1)}</p>
          <p className="text-xs font-bold text-[var(--dim)]">
            كود الدعوة: <span dir="ltr" className="font-black text-[var(--accent-strong)]">{c.code}</span>
            {" — "}{statusLabel(c)}
          </p>
        </div>
        {c.status === "done" && (
          <span className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-black ${c.iWon ? "btn-grad" : "chip"}`}>
            <Icon name={c.draw ? "users" : "trophy"} size={16} />
            {c.draw ? "تعادل" : c.iWon ? "انت الفائز" : "خسرت التحدي"}
          </span>
        )}
      </div>
      <p className="mt-2 text-xs font-bold text-[var(--dim)]">
        {arNum(c.maxPlayers)} طلاب{c.timeLimitMinutes > 0 ? ` — وقت التحدي ${arNum(c.timeLimitMinutes)} دقيقة` : " — من غير حد للوقت"}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: c.maxPlayers }, (_, i) => i).map((i) => {
          const p = c.participants[i];
          return (
            <div key={i} className="rounded-xl bg-[var(--surface2)] px-3 py-2.5 text-center">
              {p ? (
                <>
                  <p className="flex items-center justify-center gap-1.5 font-black">
                    <AvatarImg picture={p.picture} avatar={p.avatar} size={22} />
                    {p.displayName}{p.isMe ? " (انت)" : ""}
                  </p>
                  <p className="text-sm font-bold text-[var(--dim)]">
                    {p.finished ? `${arNum(p.scorePct)}٪ — ${arNum(p.correct)}/${arNum(p.total)}` : "لسه ما سلّمش"}
                  </p>
                </>
              ) : (
                <p className="py-2 text-sm font-bold text-[var(--dim)]">مكان فاضي — مستني طالب</p>
              )}
            </div>
          );
        })}
      </div>
    </button>
  );
}

function MyChallenges({ onOpen, goCreate }: { onOpen: (id: number) => void; goCreate: () => void }) {
  const { token } = useApp();
  const list = useQuery({
    queryKey: ["challenges", token],
    queryFn: () => api.listChallenges({ token: token ?? undefined }),
    refetchInterval: 8000,
  });
  if (list.isPending) return <Spinner label="بنجهّز تحدياتك…" />;
  if (list.error || !list.data)
    return <div className="mt-4"><Empty icon="alert" title="التحديات مش متاحة دلوقتي" hint={errMsg(list.error)} /></div>;
  if (!list.data.challenges.length)
    return (
      <div className="mt-4">
        <Empty icon="challenge" title="لسه ما عندكش تحديات"
          hint="اعمل أول تحدي على نموذج من اختيارك وابعت الكود لصاحبك."
          action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black" onClick={goCreate}>
            اعمل تحدي جديد</button>} />
      </div>
    );
  return (
    <div className="mt-4 space-y-3">
      {list.data.challenges.map((c) => <ChallengeCard key={c.id} c={c} onOpen={onOpen} />)}
    </div>
  );
}

function CreateChallenge({ boot, onOpen }: { boot: Boot; onOpen: (id: number) => void }) {
  const { token, nav } = useApp();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState(boot.subjects[0]?.id ?? "arabic");
  const [modelIndex, setModelIndex] = useState(0);
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [timeLimit, setTimeLimit] = useState(0);
  const [error, setError] = useState("");
  const [pickedFriends, setPickedFriends] = useState<number[]>([]);
  const subjectMeta = boot.subjects.find((s) => s.id === subject);
  const friends = useQuery({
    queryKey: ["friends", token],
    queryFn: () => api.listFriends({ token: token ?? undefined }),
    enabled: !!token,
  });
  const create = useMutation({
    mutationFn: async () => {
      const r = await api.createChallenge({ token: token ?? undefined, subject, modelIndex, maxPlayers, timeLimitMinutes: timeLimit });
      // دعوات الأصدقاء المختارين توصلهم في قسم الرسائل وتفضل لحد ما يردوا
      for (const friendId of pickedFriends.slice(0, maxPlayers - 1)) {
        try {
          await api.inviteToChallenge({ token: token ?? undefined, challengeId: r.challenge.id, friendId });
        } catch { /* الدعوة اللي تفشل ما توقفش التحدي */ }
      }
      return r;
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
      onOpen(r.challenge.id);
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="card mt-4 p-5">
      <h2 className="grad-title flex items-center gap-2 text-lg font-black">
        <Icon name="plus" size={22} className="text-[var(--accent-strong)]" /> تحدي جديد
      </h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        اختر المادة والنموذج وعدد الطلاب ووقت التحدي قبل ما يبدأ، وهنعملك كود دعوة تبعته لهم. كلكم هتحلوا نفس النموذج بالظبط.
      </p>
      <label className="mt-4 block text-sm font-bold" htmlFor="challenge-subject">المادة</label>
      <select id="challenge-subject" value={subject}
        onChange={(e) => { setSubject(e.target.value); setModelIndex(0); }}>
        {boot.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <p className="mt-4 text-sm font-bold" id="challenge-model-label">النموذج</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="challenge-model-label">
        {Array.from({ length: subjectMeta?.models ?? 15 }, (_, i) => (
          <button key={i} type="button" aria-pressed={modelIndex === i}
            aria-label={`النموذج ${i + 1}`}
            onClick={() => setModelIndex(i)}
            className={`h-11 w-11 rounded-xl font-black ${modelIndex === i ? "btn-grad" : "chip"}`}>
            {arNum(i + 1)}
          </button>
        ))}
      </div>
      <p className="mt-5 text-sm font-bold" id="challenge-players-label">عدد الطلاب في التحدي</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="challenge-players-label">
        {[2, 3, 4, 5, 6, 8, 10].map((n) => (
          <button key={n} type="button" aria-pressed={maxPlayers === n}
            aria-label={`${n} طلاب`}
            onClick={() => setMaxPlayers(n)}
            className={`flex h-11 items-center gap-1 rounded-xl px-3.5 font-black ${maxPlayers === n ? "btn-grad" : "chip"}`}>
            <Icon name="users" size={16} /> {arNum(n)}
          </button>
        ))}
      </div>
      <p className="mt-5 text-sm font-bold" id="challenge-time-label">وقت التحدي لكل طالب</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="challenge-time-label">
        {[0, 5, 10, 15, 20, 30, 45, 60].map((n) => (
          <button key={n} type="button" aria-pressed={timeLimit === n}
            aria-label={n === 0 ? "من غير حد للوقت" : `${n} دقيقة`}
            onClick={() => setTimeLimit(n)}
            className={`flex h-11 items-center gap-1 rounded-xl px-3.5 font-black ${timeLimit === n ? "btn-grad" : "chip"}`}>
            <Icon name="timer" size={16} /> {n === 0 ? "من غير حد" : `${arNum(n)} دقيقة`}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs font-bold text-[var(--dim)]">
        لو اخترت وقت، المؤقّت هيبدأ أول ما تفتح غرفة التحدي، والتسليم هيحصل تلقائيًا لما الوقت يخلص.
      </p>
      <p className="mt-5 text-sm font-bold" id="challenge-friends-label">ادعُ من أصدقائك (اختياري)</p>
      {friends.data?.friends.length ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="challenge-friends-label">
            {friends.data.friends.map((f) => {
              const picked = pickedFriends.includes(f.id);
              return (
                <button key={f.id} type="button" aria-pressed={picked}
                  aria-label={`دعوة ${f.displayName} للتحدي`}
                  onClick={() => setPickedFriends((prev) =>
                    picked ? prev.filter((x) => x !== f.id) : [...prev, f.id])}
                  className={`flex h-11 items-center gap-1.5 rounded-xl px-3.5 font-black ${picked ? "btn-grad" : "chip"}`}>
                  <AvatarImg picture={f.picture} avatar={f.avatar} size={22} /> {f.displayName}
                  {picked && <Icon name="check" size={16} />}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs font-bold text-[var(--dim)]">
            الدعوة هتوصل صاحبك في قسم الرسائل فوق على اليمين، وتفضل هناك لحد ما يقبل أو يرفض.
            {pickedFriends.length > maxPlayers - 1 &&
              ` اخترت ${arNum(pickedFriends.length)} أصدقاء والتحدي ${arNum(maxPlayers)} طلاب، فالدعوات هتتبعت لأول ${arNum(maxPlayers - 1)}.`}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm font-bold text-[var(--dim)]">
          لسه ما عندكش أصدقاء في المنصة.{" "}
          <button type="button" className="font-black text-[var(--accent-strong)]"
            onClick={() => nav({ tab: "ecosystem", section: "friends" })}>
            ضيف أصدقاءك من هنا
          </button>{" "}
          عشان تدعوهم للتحدي بضغطة بدل الكود.
        </p>
      )}
      <ErrorNote message={error} />
      <button type="button" className="btn-grad mt-5 w-full rounded-2xl px-5 py-3.5 text-lg font-black"
        disabled={create.isPending} onClick={() => { setError(""); create.mutate(); }}>
        {create.isPending ? "بنعمل التحدي وبنبعت الدعوات…"
          : pickedFriends.length ? "اعمل التحدي وابعت الدعوات" : "اعمل التحدي وخد الكود"}
      </button>
    </div>
  );
}

function JoinChallenge({ onOpen }: { onOpen: (id: number) => void }) {
  const { token } = useApp();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const join = useMutation({
    mutationFn: () => api.joinChallenge({ token: token ?? undefined, code: code.trim() }),
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      onOpen(r.challenge.id);
    },
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <form className="card mt-4 p-5" onSubmit={(e) => {
      e.preventDefault();
      if (!code.trim()) { setError("اكتب كود الدعوة اللي صاحبك بعتهولك."); return; }
      setError(""); join.mutate();
    }}>
      <h2 className="grad-title flex items-center gap-2 text-lg font-black">
        <Icon name="users" size={22} className="text-[var(--accent-strong)]" /> انضم لتحدي صاحبك
      </h2>
      <label className="mt-4 block text-sm font-bold" htmlFor="challenge-code">كود الدعوة</label>
      <input {...FIELDS.joinChallenge.code} id="challenge-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="مثال: K7QX2M" dir="ltr" className="text-center text-xl font-black tracking-[0.3em]"
        autoComplete="off" />
      <ErrorNote message={error} />
      <button type="submit" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3.5 text-lg font-black"
        disabled={join.isPending}>
        {join.isPending ? "بتنضم…" : "انضم وابدأ التحدي"}
      </button>
    </form>
  );
}

interface Ans { chosen: number; selfGrade: "" | "correct" | "partial" | "wrong"; revealed: boolean; written: string }

function ChallengeRoom({ id, onBack }: { id: number; onBack: () => void }) {
  const { token } = useApp();
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, Ans>>({});
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cheatWarning, setCheatWarning] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const startedRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);
  const flaggedRef = useRef<Set<string>>(new Set());
  const reportCheat = useMutation({
    mutationFn: (v: { kind: "open_solution" | "paste_answer"; detail: string }) =>
      api.reportCheatSign({
        token: token ?? undefined, kind: v.kind, detail: v.detail,
        context: "تحدي صديق",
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
    if (flaggedRef.current.has(key) || !token) return;
    flaggedRef.current.add(key);
    reportCheat.mutate({ kind, detail });
  };

  const challenge = useQuery({
    queryKey: ["challenge", id, token],
    queryFn: () => api.getChallenge({ token: token ?? undefined, id }),
    refetchInterval: 5000,
  });
  const c = challenge.data?.challenge;
  const me = c?.participants.find((p) => p.isMe);
  const model = useQuery({
    queryKey: ["model", c?.subject, c?.modelIndex],
    queryFn: () => api.getModel({ subject: c?.subject ?? "", index: c?.modelIndex ?? 0 }),
    enabled: !!c,
  });
  const submit = useMutation({
    mutationFn: () => api.submitChallenge({
      token: token ?? undefined, id,
      answers: Object.entries(answers).map(([num, a]) => ({
        num, chosen: a.chosen, selfGrade: a.selfGrade,
      })),
    }),
    onSuccess: () => {
      setConfirming(false);
      queryClient.invalidateQueries({ queryKey: ["challenge", id] });
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
      queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      window.scrollTo({ top: 0 });
    },
    onError: (e) => setError(errMsg(e)),
  });

  const startNow = useMutation({
    mutationFn: () => api.startChallenge({ token: token ?? undefined, id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["challenge", id] });
      queryClient.invalidateQueries({ queryKey: ["challenges"] });
    },
    onError: (e) => setError(errMsg(e)),
  });

  /* مؤقّت وقت التحدي: بيبدأ أول ما الطالب يفتح الغرفة ولسه ما سلّمش */
  useEffect(() => {
    if (!c || c.timeLimitMinutes <= 0 || me?.finished) return;
    if (startedRef.current === null) {
      const key = `ma3refa-challenge-start-${id}`;
      const saved = Number(storage.getItem(key) ?? 0);
      startedRef.current = saved > 0 ? saved : Date.now();
      storage.setItem(key, String(startedRef.current));
    }
    const tick = () => {
      const left = c.timeLimitMinutes * 60 - Math.floor((Date.now() - (startedRef.current ?? Date.now())) / 1000);
      setSecondsLeft(Math.max(0, left));
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        const answeredNow = Object.values(answers).some((a) => a.chosen >= 0 || a.selfGrade !== "");
        if (answeredNow && !submit.isPending) submit.mutate();
        else setError("وقت التحدي خلص. سلّم إجاباتك دلوقتي لو جاوبت على سؤال واحد على الأقل.");
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.timeLimitMinutes, me?.finished, answers]);

  if (challenge.isPending) return <Spinner label="بنجهّز التحدي…" />;
  if (challenge.error || !c)
    return <Empty icon="alert" title="التحدي مش متاح دلوقتي" hint={errMsg(challenge.error)}
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black" onClick={onBack}>رجوع لتحدياتي</button>} />;

  const questions = (model.data?.items.filter((i) => i.type === "question") ?? []) as Q[];
  const answered = questions.filter((q) => {
    const a = answers[q.num];
    return a && (a.chosen >= 0 || a.selfGrade !== "");
  }).length;
  const isRtl = model.data?.dir !== "ltr";
  const setAns = (num: string, patch: Partial<Ans>) =>
    setAnswers((prev) => ({
      ...prev,
      [num]: { chosen: -1, selfGrade: "", revealed: false, written: "", ...prev[num], ...patch },
    }));

  return (
    <div>
      <button type="button" className="chip px-4 py-2 text-sm font-bold" onClick={onBack}>
        <Icon name="back" size={16} /> تحدياتي
      </button>
      <div className="hero-grad mt-4 rounded-3xl px-5 py-6">
        <h1 className="flex items-center gap-2 text-2xl font-black">
          <Icon name="challenge" size={28} /> {c.subjectName} — النموذج {arNum(c.modelIndex + 1)}
        </h1>
        <p className="mt-1 text-sm opacity-90">
          {statusLabel(c)} — {arNum(c.maxPlayers)} طلاب
          {c.timeLimitMinutes > 0 ? ` — وقت التحدي ${arNum(c.timeLimitMinutes)} دقيقة لكل طالب` : " — من غير حد للوقت"}
          . النتيجة بتتحدث مباشرة كل ما حد يسلّم.
        </p>
        {secondsLeft !== null && !me?.finished && (
          <p className={`mt-3 inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 font-black ${secondsLeft <= 60 ? "bg-[var(--error)] text-white" : "btn-on-navy"}`}
            role="timer" aria-label={`الوقت الباقي في التحدي ${Math.floor(secondsLeft / 60)} دقيقة و${secondsLeft % 60} ثانية`}>
            <Icon name="timer" size={19} />
            الوقت الباقي: {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:{String(secondsLeft % 60).padStart(2, "0")}
          </p>
        )}
        {c.isCreator && c.status === "waiting" && c.participants.length >= 2 && (
          <button type="button" className="mt-3 flex items-center gap-1.5 btn-on-navy rounded-2xl px-4 py-2.5 font-black"
            disabled={startNow.isPending} onClick={() => startNow.mutate()}>
            <Icon name="play" size={18} />
            ابدأ التحدي دلوقتي بالعدد الحالي ({arNum(c.participants.length)} طلاب)
          </button>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="btn-on-navy rounded-2xl px-4 py-2.5 font-black">
            كود الدعوة: <span dir="ltr" className="tracking-[0.25em]">{c.code}</span>
          </span>
          <button type="button" className="flex items-center gap-1.5 rounded-2xl on-navy-chip px-4 py-2.5 font-black"
            aria-label="نسخ كود دعوة التحدي"
            onClick={async () => {
              try { await navigator.clipboard.writeText(c.code); setCopied(true); }
              catch { setCopied(false); }
            }}>
            <Icon name={copied ? "check" : "copy"} size={18} /> {copied ? "اتنسخ" : "انسخ الكود"}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: c.maxPlayers }, (_, i) => i).map((i) => {
          const p = c.participants[i];
          return (
            <div key={i} className={`card p-4 text-center ${p && c.status === "done" && !c.draw && c.winnerNames[0] === p.displayName ? "border-2 !border-[var(--accent)]" : ""}`}>
              {p ? (
                <>
                  <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden><AvatarImg picture={p.picture} avatar={p.avatar} size={44} /></p>
                  <p className="mt-1 font-black">{p.displayName}{p.isMe ? " (انت)" : ""}</p>
                  {p.finished ? (
                    <>
                      <p className="text-3xl font-black">{arNum(p.scorePct)}٪</p>
                      <p className="text-xs font-bold text-[var(--dim)]">{arNum(p.correct)} صح من {arNum(p.total)}</p>
                      {c.status === "done" && !c.draw && c.winnerNames[0] === p.displayName && (
                        <p className="mt-1 flex items-center justify-center gap-1 font-black text-[var(--accent-strong)]">
                          <Icon name="trophy" size={17} /> الفائز
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold text-[var(--dim)]">
                      <Icon name="timer" size={16} /> لسه بيحل
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="flex justify-center text-[var(--dim)]" aria-hidden><Icon name="users" size={34} /></p>
                  <p className="mt-1 font-black">مكان فاضي</p>
                  <p className="text-xs font-bold text-[var(--dim)]">ابعت كود الدعوة اللي فوق</p>
                </>
              )}
            </div>
          );
        })}
      </div>

      {c.status === "done" && (
        <div className="card mt-4 p-5 text-center" role="status">
          <p className="flex justify-center text-[var(--accent-strong)]" aria-hidden>
            <Icon name={c.draw ? "users" : "trophy"} size={40} />
          </p>
          <p className="mt-2 text-xl font-black">
            {c.draw ? "تعادل! انتوا الاتنين قد بعض"
              : c.iWon ? "كسبت التحدي، وخدت ٣٠ نقطة XP مكافأة"
              : `صاحبك ${c.winnerNames[0] ?? ""} كسب التحدي ده`}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">اعمل تحدي جديد على نموذج تاني وخد حقك.</p>
        </div>
      )}

      {me?.finished ? (
        <p className="card mt-4 p-4 text-center font-black" role="status">
          انت سلّمت وجبت {arNum(me.scorePct)}٪
          {c.status !== "done" ? " — مستني صاحبك يخلّص عشان نعلن الفائز." : ""}
        </p>
      ) : (
        <>
          <SectionTitle sub="نفس النموذج لصاحبك بالظبط — التصحيح بيظهر بعد التسليم، والمقالي اكتب إجابتك وبعدين قارنها بالحل وقيّم نفسك بصدق">
            حل النموذج وسلّم
          </SectionTitle>
          {model.isPending ? <Spinner label="بنجهّز أسئلة النموذج…" /> : model.error || !model.data ? (
            <Empty icon="alert" title="النموذج مش متاح دلوقتي" hint={errMsg(model.error)} />
          ) : (
            <>
              <div className="sticky top-2 z-10">
                <div className="card flex items-center gap-3 px-4 py-3 shadow-sm">
                  <div className="flex-1">
                    <ProgressBar pct={questions.length ? (answered / questions.length) * 100 : 0} />
                  </div>
                  <span className="text-sm font-black">{arNum(answered)}/{arNum(questions.length)}</span>
                </div>
              </div>
              <div dir={isRtl ? "rtl" : "ltr"} className="mt-4 space-y-4">
                {model.data.items.map((item, i) => {
                  if (item.type === "section")
                    return <h2 key={i} className="rounded-2xl bg-[var(--navy)] px-4 py-3 font-black text-white">{item.title}</h2>;
                  const q = item;
                  const a = answers[q.num] ?? { chosen: -1, selfGrade: "" as const, revealed: false, written: "" };
                  return (
                    <article key={i} className="card p-4" aria-label={`السؤال ${q.num}`}>
                      <div className="flex items-start gap-2">
                        <span className="btn-grad flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black">{q.num}</span>
                        <p className="whitespace-pre-wrap font-bold leading-8"><MathText text={q.text} /></p>
                      </div>
                      {(q.needsImage || hasFigure(c.subject, c.modelIndex, q.num)) && (
                        <QuestionFigure subject={c.subject} model={c.modelIndex} num={q.num} />
                      )}
                      {q.options ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`اختيارات السؤال ${q.num}`}>
                          {q.options.map((opt, oi) => (
                            <button key={oi} type="button" role="radio" aria-checked={a.chosen === oi}
                              onClick={() => setAns(q.num, { chosen: oi })}
                              className={`${a.chosen === oi ? "btn-grad" : "chip"} rounded-xl px-4 py-3 text-start font-semibold`}>
                              <span className="ms-1 font-black">({isRtl ? LETTERS[oi] : "abcd"[oi]})</span> <MathText text={opt} />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-3">
                          <label className="text-sm font-bold" htmlFor={`ch-w-${q.num}`}>اكتب إجابتك هنا</label>
                          <textarea id={`ch-w-${q.num}`} rows={3} value={a.written}
                            onPaste={() => flagCheat("paste_answer", q.num, `لصق إجابة في تحدي صديق، السؤال ${q.num}`)}
                            onChange={(e) => setAns(q.num, { written: e.target.value })}
                            placeholder="اكتب حلك بنفسك الأول…" />
                          {!a.revealed ? (
                            a.written.trim() ? (
                            <button type="button" className="btn-grad mt-2 w-full rounded-xl px-4 py-2.5 font-black"
                              aria-label={`تأكيد إجابة السؤال ${q.num}`}
                              onClick={() => setAns(q.num, { revealed: true })}>
                              أكّد إجابتي وخلي المنصة تصححها
                            </button>
                            ) : null
                          ) : (
                            <WrittenGrade question={q.text} modelAnswer={q.answer}
                              studentAnswer={a.written} subject={c.subjectName}
                              onVerdict={(v) => setAns(q.num, { selfGrade: v })} />
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
              {cheatWarning && (
        <div className="mt-4 rounded-2xl border-2 border-[var(--bad)] bg-[var(--surface)] px-4 py-3 font-bold leading-7 text-[var(--bad)]" role="alert">
          {cheatWarning}
        </div>
      )}
      <ErrorNote message={error} />
              <div className="mt-6 pb-4">
                {!confirming ? (
                  <button type="button" className="btn-grad w-full rounded-2xl px-5 py-4 text-lg font-black"
                    onClick={() => {
                      if (answered === 0) { setError("جاوب على سؤال واحد على الأقل قبل التسليم."); return; }
                      setError(""); setConfirming(true);
                    }}>
                    تسليم التحدي ({arNum(answered)}/{arNum(questions.length)})
                  </button>
                ) : (
                  <div className="card p-4" role="alertdialog" aria-label="تأكيد تسليم التحدي">
                    <p className="font-black">متأكد من التسليم؟</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      جاوبت على {arNum(answered)} من {arNum(questions.length)} سؤال،
                      وبعد التسليم مش هتقدر تعدّل إجاباتك في التحدي ده.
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
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
