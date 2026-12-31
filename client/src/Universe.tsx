import { storage } from "./storage";
/* المنظومة العالمية: عالم المعرفة التفاعلي، مختبر الابتكار،
   Champions، ومساحة العمل — كلها مربوطة ببيانات حقيقية من حساب الطالب. */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import {
  AiOrb, arNum, AvatarImg, Empty, ErrorNote, errMsg, fmtDate,
  ProgressBar, SectionTitle, Spinner, useApp, type Route,
} from "./lib";
import { Icon } from "./icons";

/* ---------- عالم المعرفة Knowledge Universe ---------- */

const NODES: { id: string; label: string; icon: string; x: number; y: number; route: Route }[] = [
  { id: "ai", label: "الذكاء الاصطناعي", icon: "ai", x: 50, y: 46, route: { tab: "ai" } },
  { id: "math", label: "الرياضيات", icon: "math", x: 18, y: 16, route: { tab: "curriculum", subject: "math" } },
  { id: "science", label: "العلوم", icon: "science", x: 82, y: 14, route: { tab: "curriculum", subject: "science" } },
  { id: "arabic", label: "العربية", icon: "arabic", x: 12, y: 52, route: { tab: "curriculum", subject: "arabic" } },
  { id: "english", label: "الإنجليزية", icon: "english", x: 88, y: 50, route: { tab: "curriculum", subject: "english" } },
  { id: "social", label: "الدراسات", icon: "globe", x: 26, y: 84, route: { tab: "curriculum", subject: "social" } },
  { id: "code", label: "البرمجة", icon: "code", x: 74, y: 84, route: { tab: "code" } },
  { id: "models", label: "النماذج الرسمية", icon: "models", x: 50, y: 88, route: { tab: "models" } },
  { id: "academy", label: "الأكاديمية", icon: "academy", x: 50, y: 10, route: { tab: "academy" } },
];
const EDGES: [string, string][] = [
  ["ai", "math"], ["ai", "science"], ["ai", "arabic"], ["ai", "english"],
  ["ai", "social"], ["ai", "code"], ["ai", "models"], ["ai", "academy"],
  ["math", "science"], ["math", "code"], ["science", "social"],
  ["arabic", "english"], ["academy", "code"], ["models", "math"],
];

const FUTURE_SKILLS = [
  { icon: "ai", title: "الذكاء الاصطناعي وتعلم الآلة", hint: "ازاي الآلات بتتعلم من البيانات", preset: "اشرح لي يعني إيه ذكاء اصطناعي وتعلم آلة، وإيه أول خطوات أتعلمها في سني؟" },
  { icon: "shield", title: "الأمن السيبراني", hint: "حماية الحسابات والشبكات", preset: "اشرح لي مجال الأمن السيبراني وإيه المهارات اللي أبدأ بيها دلوقتي." },
  { icon: "cloud", title: "الحوسبة السحابية", hint: "ازاي المواقع بتشتغل على الإنترنت", preset: "اشرح لي الحوسبة السحابية ببساطة وإيه مسار تعلمها." },
  { icon: "atom", title: "الروبوتات", hint: "حساسات ومحركات وبرمجة", preset: "عايز أتعلم روبوتات من الصفر، ابدأ معايا بأول خطوة عملية." },
  { icon: "analytics", title: "علم البيانات", hint: "تحويل الأرقام لقرارات", preset: "اشرح لي علم البيانات وعلاقته بالرياضيات اللي بدرسها." },
  { icon: "game", title: "تطوير الألعاب", hint: "من فكرة للعبة شغالة", preset: "عايز أعمل أول لعبة ليا، علّمني أبدأ منين خطوة بخطوة." },
];

export function KnowledgeUniverse() {
  const { nav } = useApp();
  const [selected, setSelected] = useState("ai");
  const [whatIf, setWhatIf] = useState("");
  const node = NODES.find((n) => n.id === selected) ?? NODES[0]!;
  return (
    <div className="mt-4">
      <SectionTitle sub="خريطة معرفة تفاعلية: دوس على أي عقدة عشان تفتح قسمها، والخطوط هي الروابط بين المجالات.">
        عالم المعرفة — Knowledge Universe
      </SectionTitle>
      <div className="card relative overflow-hidden p-2" style={{ height: 380 }}>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {EDGES.map(([a, b]) => {
            const na = NODES.find((n) => n.id === a)!;
            const nb = NODES.find((n) => n.id === b)!;
            const active = a === selected || b === selected;
            return <line key={`${a}-${b}`} x1={na.x} y1={na.y} x2={nb.x} y2={nb.y}
              stroke={active ? "var(--accent)" : "var(--border)"}
              strokeWidth={active ? 0.7 : 0.35} opacity={active ? 0.95 : 0.7} />;
          })}
        </svg>
        {NODES.map((n) => (
          <button key={n.id} type="button" aria-pressed={selected === n.id}
            aria-label={`عقدة ${n.label}`}
            onClick={() => setSelected(n.id)}
            onDoubleClick={() => nav(n.route)}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
            style={{ left: `${n.x}%`, top: `${n.y}%` }}>
            <span className={`flex items-center justify-center rounded-full border-2 ${
              selected === n.id
                ? "btn-grad border-transparent"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--accent-strong)]"}`}
              style={{ width: n.id === "ai" ? 62 : 48, height: n.id === "ai" ? 62 : 48,
                boxShadow: selected === n.id ? "0 0 22px -4px var(--glow-orange)" : undefined }}>
              <Icon name={n.icon} size={n.id === "ai" ? 30 : 23} />
            </span>
            <span className="whitespace-nowrap rounded-full bg-[var(--surface)]/85 px-2 py-0.5 text-[11px] font-black">
              {n.label}
            </span>
          </button>
        ))}
      </div>
      <div className="card mt-3 flex flex-wrap items-center gap-3 p-4">
        <AiOrb size={38} />
        <p className="min-w-0 flex-1 text-sm leading-6">
          اخترت <b>{node.label}</b>. افتح قسمه مباشرة، أو اسأل Ma3refa AI عنه.
        </p>
        <button type="button" className="btn-grad rounded-2xl px-4 py-2.5 font-black"
          onClick={() => nav(node.route)}>افتح {node.label}</button>
        <button type="button" className="chip rounded-2xl px-4 py-2.5 font-black"
          onClick={() => nav({ tab: "ai", preset: `اشرح لي أهم أفكار ${node.label} واربطها بباقي المواد.` })}>
          اسأل AI عنه
        </button>
      </div>

      <SectionTitle sub="أسئلة افتراضية علمية وتقنية يجاوب عليها الذكاء الاصطناعي بجدية: إيه المؤكد وإيه التخمين.">
        ماذا لو؟ — What If
      </SectionTitle>
      <form className="card flex flex-col gap-2 p-4 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!whatIf.trim()) return;
          nav({ tab: "ai", mode: "whatif", preset: whatIf.trim() });
        }}>
        <input value={whatIf} onChange={(e) => setWhatIf(e.target.value)} maxLength={500}
          aria-label="سؤال ماذا لو"
          placeholder="مثال: ماذا لو اختفت الجاذبية فجأة؟" />
        <button type="submit" className="btn-grad shrink-0 rounded-2xl px-5 py-2.5 font-black">
          استكشف
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {["ماذا لو كانت سرعة الضوء أبطأ؟", "ماذا لو عاش البشر على المريخ؟", "ماذا لو اختفى الإنترنت أسبوع؟"].map((q) => (
          <button key={q} type="button" className="chip rounded-full px-3 py-1.5 text-sm font-bold"
            onClick={() => nav({ tab: "ai", mode: "whatif", preset: q })}>{q}</button>
        ))}
      </div>

      <SectionTitle sub="مجالات المستقبل وازاي تبدأها من سنك — دوس على أي مهارة والمدرس الذكي هيبدأ معاك.">
        مستكشف مهارات المستقبل
      </SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FUTURE_SKILLS.map((s) => (
          <button key={s.title} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
            aria-label={`استكشف ${s.title}`}
            onClick={() => nav({ tab: "ai", preset: s.preset })}>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
              <Icon name={s.icon} size={23} />
            </span>
            <span className="mt-2 block font-black">{s.title}</span>
            <span className="block text-sm text-[var(--dim)]">{s.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- مختبر الابتكار Innovation Lab ---------- */

const IDEA_CATS = ["برمجة", "علوم", "تصميم", "ريادة أعمال", "لغات", "عام"];

export function InnovationLab() {
  const { token, requireAuth, nav } = useApp();
  const queryClient = useQueryClient();
  const [idea, setIdea] = useState("");
  const [category, setCategory] = useState("برمجة");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ title: string; plan: string; tasks: string[] } | null>(null);
  const projects = useQuery({
    queryKey: ["projects", token],
    queryFn: () => api.listProjects({ token: token ?? undefined }),
    enabled: !!token,
  });
  const build = useMutation({
    mutationFn: () => api.ideaToReality({ token: token ?? undefined, idea: idea.trim(), category }),
    onSuccess: (r) => {
      setResult(r); setError("");
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["workspace"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const mine = (projects.data?.projects ?? []).filter((p) => p.mine);
  return (
    <div className="mt-4">
      <SectionTitle sub="حوّل فكرتك لمشروع حقيقي: الذكاء الاصطناعي هيقيّمها ويعملك خطة ومهام بتتحفظ في حسابك ومخططك.">
        مختبر الابتكار — Idea to Reality
      </SectionTitle>
      <form className="card p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!token) { requireAuth({ tab: "ecosystem", section: "lab" }); return; }
        if (idea.trim().length < 5) { setError("اكتب فكرتك في جملة أو اتنين على الأقل."); return; }
        setError(""); build.mutate();
      }}>
        <label className="font-black" htmlFor="idea-text">فكرتك إيه؟</label>
        <textarea id="idea-text" {...FIELDS.ideaToReality.idea} rows={3} className="mt-2"
          value={idea} onChange={(e) => setIdea(e.target.value)}
          placeholder="مثال: تطبيق يساعد زمايلي يراجعوا النماذج قبل الامتحان بتنبيهات يومية" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-sm font-bold" htmlFor="idea-cat">المجال</label>
          <select id="idea-cat" className="!w-auto" value={category}
            onChange={(e) => setCategory(e.target.value)}>
            {IDEA_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="submit" className="btn-grad ms-auto flex items-center gap-2 rounded-2xl px-5 py-2.5 font-black"
            disabled={build.isPending}>
            <Icon name="rocket" size={18} />
            {build.isPending ? "بنبني الخطة…" : "حوّلها لمشروع"}
          </button>
        </div>
        <ErrorNote message={error} />
      </form>

      {result && (
        <div className="card mt-4 p-5" aria-live="polite">
          <h3 className="flex items-center gap-2 text-lg font-black">
            <Icon name="rocket" size={22} className="text-[var(--accent-strong)]" /> {result.title}
          </h3>
          <div className="prose-ai mt-2 text-sm leading-7">{result.plan}</div>
          <SectionTitle>مهامك اتحفظت في المخطط</SectionTitle>
          <ol className="list-decimal space-y-1.5 ps-5 text-sm leading-6">
            {result.tasks.map((t) => <li key={t}>{t}</li>)}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-grad rounded-2xl px-4 py-2.5 font-black"
              onClick={() => nav({ tab: "planner" })}>افتح المخطط</button>
            <button type="button" className="chip rounded-2xl px-4 py-2.5 font-black"
              onClick={() => nav({ tab: "ecosystem", section: "projects" })}>شوف مشروعك في المعرض</button>
          </div>
        </div>
      )}

      <SectionTitle sub="لوحة التوجيه: مشاريعك الحالية، واطلب من الذكاء الاصطناعي اقتراح تطوير لأي مشروع.">
        لوحة التوجيه — Mentor Board
      </SectionTitle>
      {!token ? (
        <Empty icon="rocket" title="سجّل دخولك عشان تشوف مشاريعك"
          hint="مشاريعك وخطط الابتكار بتتحفظ في حسابك." />
      ) : projects.isPending ? <Spinner /> : mine.length === 0 ? (
        <Empty icon="rocket" title="لسه ما عندكش مشاريع"
          hint="اكتب أول فكرة فوق وحوّلها لمشروع بخطة ومهام." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {mine.map((p) => (
            <div key={p.id} className="card p-4">
              <p className="font-black">{p.title}</p>
              <p className="mt-0.5 text-xs font-bold text-[var(--dim)]">{p.category} — {p.status}</p>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--dim)]">{p.description}</p>
              <button type="button" className="chip mt-3 rounded-2xl px-4 py-2 text-sm font-black"
                onClick={() => nav({ tab: "ai", mode: "projects",
                  preset: `مشروعي اسمه «${p.title}» في مجال ${p.category}. وصفه: ${p.description.slice(0, 600)} — اقترح لي 3 تطويرات عملية والخطوة الجاية بالتفصيل.` })}>
                اطلب توجيه AI
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Champions ---------- */

export function Champions() {
  const { token, nav } = useApp();
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const q = useQuery({
    queryKey: ["champions", token],
    queryFn: () => api.getChampions({ token: token ?? undefined }),
  });
  const rows = period === "weekly" ? q.data?.weekly ?? [] : q.data?.monthly ?? [];
  const myXp = period === "weekly" ? q.data?.myWeeklyXp ?? 0 : q.data?.myMonthlyXp ?? 0;
  return (
    <div className="mt-4">
      <SectionTitle sub="الأبطال بالنقاط المكتسبة فعليًا من التعلم الحقيقي — حل نماذج ودروس وتحديات — مش تجميع نقاط وخلاص.">
        الأبطال — Champions
      </SectionTitle>
      <div className="flex gap-2" role="group" aria-label="فترة الترتيب">
        {([["weekly", "آخر ٧ أيام"], ["monthly", "آخر ٣٠ يوم"]] as const).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={period === v} onClick={() => setPeriod(v)}
            className={`rounded-full px-4 py-2 font-black ${period === v ? "btn-grad" : "chip"}`}>
            {label}
          </button>
        ))}
      </div>
      {token && (
        <p className="mt-3 flex items-center gap-2 text-sm font-bold">
          <Icon name="zap" size={17} className="text-[var(--accent-strong)]" />
          نقاطك في الفترة دي: {arNum(myXp)} XP
          {q.data && !q.data.optedIn && " — فعّل الظهور في لوحة الأوائل من ملفك عشان اسمك يبان هنا."}
        </p>
      )}
      {q.isPending ? <Spinner /> : rows.length === 0 ? (
        <Empty icon="trophy" title="لسه مفيش أبطال في الفترة دي"
          hint="حل نموذج أو درس واكسب نقاط، واسمك هيظهر هنا." />
      ) : (
        <ol className="mt-4 space-y-2">
          {rows.map((r) => (
            <li key={`${r.rank}-${r.displayName}`}
              className={`card flex items-center gap-3 p-3.5 ${r.isMe ? "card-featured" : ""}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-black ${
                r.rank <= 3 ? "btn-grad" : "bg-[var(--surface2)]"}`} aria-label={`المركز ${r.rank}`}>
                {r.rank <= 3 ? <Icon name={r.rank === 1 ? "crown" : "medal"} size={20} /> : arNum(r.rank)}
              </span>
              <AvatarImg picture={r.picture} avatar={r.avatar} size={38} name={r.displayName} />
              <span className="min-w-0 flex-1 truncate font-black">
                {r.displayName}{r.isMe ? " (إنت)" : ""}
              </span>
              <span className="shrink-0 font-black text-[var(--accent-strong)]">{arNum(r.xp)} XP</span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          { icon: "challenge", title: "معارك البرمجة والتحديات", hint: "اتحدى صاحبك بعدد ووقت من اختيارك", route: { tab: "challenge" } as Route },
          { icon: "award", title: "شاراتي وإنجازاتي", hint: "شارات مرتبطة بتعلم حقيقي", route: { tab: "more", section: "achievements" } as Route },
          { icon: "models", title: "اكسب نقاط دلوقتي", hint: "حل نموذج استرشادي رسمي", route: { tab: "models" } as Route },
        ].map((c) => (
          <button key={c.title} type="button" className="card p-4 text-start transition hover:-translate-y-0.5"
            aria-label={c.title} onClick={() => nav(c.route)}>
            <Icon name={c.icon} size={26} className="text-[var(--accent-strong)]" />
            <span className="mt-1.5 block font-black">{c.title}</span>
            <span className="block text-sm text-[var(--dim)]">{c.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- مساحة العمل Workspace ---------- */

const WS_CARDS = [
  { id: "activity", label: "آخر نشاط" },
  { id: "tasks", label: "مهامي الجاية" },
  { id: "quick", label: "إجراءات سريعة" },
  { id: "counts", label: "محتواي" },
] as const;
type WsCard = (typeof WS_CARDS)[number]["id"];

export function Workspace() {
  const { token, requireAuth, nav } = useApp();
  const [order, setOrder] = useState<WsCard[]>(() => {
    try {
      const saved = JSON.parse(storage.getItem("ma3refa-ws-order") ?? "[]") as string[];
      const valid = saved.filter((id): id is WsCard => WS_CARDS.some((c) => c.id === id));
      return valid.length === WS_CARDS.length ? valid : WS_CARDS.map((c) => c.id);
    } catch { return WS_CARDS.map((c) => c.id); }
  });
  const move = (id: WsCard, dir: -1 | 1) => {
    const i = order.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
    storage.setItem("ma3refa-ws-order", JSON.stringify(next));
  };
  const q = useQuery({
    queryKey: ["workspace", token],
    queryFn: () => api.getWorkspace({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token)
    return (
      <div className="mt-4">
        <Empty icon="layers" title="سجّل دخولك عشان تفتح مساحة عملك"
          hint="نشاطك ومهامك ومشاريعك في مكان واحد."
          action={<button type="button" className="btn-grad rounded-2xl px-5 py-2.5 font-black"
            onClick={() => requireAuth({ tab: "ecosystem", section: "workspace" })}>تسجيل الدخول</button>} />
      </div>
    );
  const kindIcon: Record<string, string> = {
    attempt: "models", note: "pen", project: "rocket", course: "academy",
  };
  const renderCard = (id: WsCard) => {
    if (id === "activity") return (
      q.isPending ? <Spinner /> : (q.data?.activity.length ?? 0) === 0 ? (
        <Empty icon="layers" title="لسه مفيش نشاط" hint="حل نموذج أو اكتب ملاحظة وهيظهر هنا." />
      ) : (
        <ol className="space-y-2.5">
          {q.data!.activity.map((a, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                <Icon name={kindIcon[a.kind] ?? "star"} size={18} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-black">{a.title}</span>
                <span className="block text-[var(--dim)]">{a.detail} — {fmtDate(a.at)}</span>
              </span>
            </li>
          ))}
        </ol>
      )
    );
    if (id === "tasks") return (
      q.isPending ? <Spinner /> : (q.data?.upcomingTasks.length ?? 0) === 0 ? (
        <Empty icon="planner" title="مفيش مهام جاية" hint="ضيف مهمة من المخطط أو حوّل فكرة لمشروع من مختبر الابتكار." />
      ) : (
        <ul className="space-y-2">
          {q.data!.upcomingTasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm">
              <Icon name="planner" size={17} className="shrink-0 text-[var(--accent-strong)]" />
              <span className="min-w-0 flex-1 truncate font-bold">{t.title}</span>
              <span className="shrink-0 text-xs font-bold text-[var(--dim)]">{t.date}</span>
            </li>
          ))}
        </ul>
      )
    );
    if (id === "quick") return (
      <div className="grid grid-cols-2 gap-2">
        {[
          { icon: "ai", label: "اسأل المدرس", route: { tab: "ai" } as Route },
          { icon: "models", label: "حل نموذج", route: { tab: "models" } as Route },
          { icon: "code", label: "تجربة أكواد", route: { tab: "code" } as Route },
          { icon: "focus", label: "وضع التركيز", route: { tab: "focus" } as Route },
          { icon: "rocket", label: "فكرة جديدة", route: { tab: "ecosystem", section: "lab" } as Route },
          { icon: "library", label: "مكتبتي", route: { tab: "more", section: "library" } as Route },
        ].map((a) => (
          <button key={a.label} type="button" className="chip flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-black"
            onClick={() => nav(a.route)}>
            <Icon name={a.icon} size={18} className="text-[var(--accent-strong)]" /> {a.label}
          </button>
        ))}
      </div>
    );
    return (
      <div className="grid grid-cols-2 gap-2 text-center">
        {[
          { label: "ملاحظة", value: q.data?.counts.notes ?? 0 },
          { label: "مشروع", value: q.data?.counts.projects ?? 0 },
          { label: "كورس AI", value: q.data?.counts.courses ?? 0 },
          { label: "محفوظة", value: q.data?.counts.bookmarks ?? 0 },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl bg-[var(--surface2)] p-3">
            <p className="text-2xl font-black text-[var(--accent-strong)]">{arNum(c.value)}</p>
            <p className="text-xs font-bold text-[var(--dim)]">{c.label}</p>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="mt-4">
      <SectionTitle sub="مساحتك الموحدة: رتّب البطاقات بالأسهم وترتيبك بيتحفظ على جهازك.">
        مساحة عملي — My Maarefa Workspace
      </SectionTitle>
      <div className="grid gap-3 lg:grid-cols-2">
        {order.map((id) => (
          <section key={id} className="card p-4" aria-label={WS_CARDS.find((c) => c.id === id)?.label}>
            <div className="mb-3 flex items-center gap-2">
              <h3 className="flex-1 font-black">{WS_CARDS.find((c) => c.id === id)?.label}</h3>
              <button type="button" className="chip rounded-full px-2.5 py-1 text-xs font-black"
                aria-label={`حرّك بطاقة ${WS_CARDS.find((c) => c.id === id)?.label} لفوق`}
                onClick={() => move(id, -1)}>لفوق</button>
              <button type="button" className="chip rounded-full px-2.5 py-1 text-xs font-black"
                aria-label={`حرّك بطاقة ${WS_CARDS.find((c) => c.id === id)?.label} لتحت`}
                onClick={() => move(id, 1)}>لتحت</button>
            </div>
            {renderCard(id)}
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---------- جواز المعرفة (بيظهر في الملف الشخصي) ---------- */

export function KnowledgePassport() {
  const { token } = useApp();
  const q = useQuery({
    queryKey: ["passport", token],
    queryFn: () => api.getPassport({ token: token ?? undefined }),
    enabled: !!token,
  });
  if (!token || q.isPending) return q.isPending && token ? <Spinner /> : null;
  if (!q.data) return null;
  const p = q.data;
  return (
    <div className="card mt-4 overflow-hidden">
      <div className="hero-grad px-5 py-4">
        <p className="flex items-center gap-2 font-black">
          <Icon name="shield" size={22} /> جواز المعرفة — Knowledge Passport
        </p>
        <p className="mt-1 text-sm opacity-90">
          Maarefa ID: <span dir="ltr" className="font-black">{p.maarefaId}</span>
          {" "}— عضو من {fmtDate(p.joinedAt)}
        </p>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
          {[
            { label: "XP", value: p.xp }, { label: "مستوى", value: p.level },
            { label: "سلسلة أيام", value: p.streak }, { label: "نماذج محلولة", value: p.stats.modelsSolved },
            { label: "دروس منهج", value: p.stats.lessonsDone }, { label: "مشاريع", value: p.stats.projects },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-[var(--surface2)] p-2.5">
              <p className="text-lg font-black text-[var(--accent-strong)]">{arNum(s.value)}</p>
              <p className="text-[11px] font-bold text-[var(--dim)]">{s.label}</p>
            </div>
          ))}
        </div>
        {p.skills.length > 0 && (
          <>
            <SectionTitle>مهاراتي من الأكاديمية</SectionTitle>
            <div className="space-y-3">
              {p.skills.map((s) => (
                <div key={s.courseKey}>
                  <div className="flex justify-between text-sm font-bold">
                    <span>{s.title}</span>
                    <span className="text-[var(--dim)]">{arNum(s.done)}/{arNum(s.total)} درس — {arNum(s.pct)}٪</span>
                  </div>
                  <div className="mt-1"><ProgressBar pct={s.pct} /></div>
                </div>
              ))}
            </div>
          </>
        )}
        {p.certificates.length > 0 && (
          <>
            <SectionTitle>شهاداتي</SectionTitle>
            <ul className="space-y-2">
              {p.certificates.map((c) => (
                <li key={c.code} className="flex items-center gap-2.5 text-sm">
                  <Icon name="award" size={20} className="shrink-0 text-[var(--accent-strong)]" />
                  <span className="min-w-0 flex-1 truncate font-bold">{c.courseTitle}</span>
                  <span className="shrink-0 text-xs font-bold text-[var(--dim)]" dir="ltr">{c.code}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {p.skills.length === 0 && p.certificates.length === 0 && (
          <p className="mt-3 text-sm text-[var(--dim)]">
            ابدأ كورس في الأكاديمية ومهاراتك وشهاداتك هتتوثق هنا في جواز معرفتك.
          </p>
        )}
      </div>
    </div>
  );
}
