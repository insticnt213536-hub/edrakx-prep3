import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { arNum, Empty, ErrorNote, errMsg, SectionTitle, Spinner, SubTabs, useApp, type Route, AvatarImg } from "./lib";
import { Icon } from "./icons";
import { Champions, InnovationLab, KnowledgeUniverse, Workspace } from "./Universe";

const CATS = ["برمجة", "علوم", "تصميم", "ريادة أعمال", "لغات", "عام"];

export function EcosystemHome({ section }: { section?: string }) {
  const [tab, setTab] = useState(section ?? "hub");
  return (
    <div>
      <div className="hero-grad rounded-3xl px-5 py-6">
        <h1 className="text-2xl font-black">منظومة مَعْرِفَة | MA3REFA</h1>
        <p className="mt-1 text-sm opacity-90" dir="ltr">KNOW MORE. BUILD MORE. BECOME MORE.</p>
        <p className="mt-1 text-sm opacity-90">
          أكاديميات ومشاريع ومجتمع وأصدقاء ومسارات تعلم — كلها شغالة فعليًا ومجانية.
        </p>
      </div>
      <SubTabs label="أقسام المنظومة" value={tab} onChange={setTab} tabs={[
        { id: "hub", label: "الأكاديميات", icon: "academy" },
        { id: "projects", label: "المشاريع", icon: "rocket" },
        { id: "community", label: "المجتمع", icon: "users" },
        { id: "friends", label: "الأصدقاء", icon: "users" },
        { id: "messages", label: "الرسائل", icon: "mail" },
        { id: "path", label: "مسار التعلم", icon: "target" },
        { id: "creator", label: "صانع الكورسات", icon: "pen" },
        { id: "universe", label: "عالم المعرفة", icon: "globe" },
        { id: "lab", label: "مختبر الابتكار", icon: "rocket" },
        { id: "champions", label: "الأبطال", icon: "trophy" },
        { id: "workspace", label: "مساحة عملي", icon: "layers" },
      ]} />
      {tab === "hub" && <Hub />}
      {tab === "projects" && <Projects />}
      {tab === "community" && <Community />}
      {tab === "friends" && <Friends />}
      {tab === "messages" && <Messages />}
      {tab === "path" && <LearningPath />}
      {tab === "creator" && <Creator />}
      {tab === "universe" && <KnowledgeUniverse />}
      {tab === "lab" && <InnovationLab />}
      {tab === "champions" && <Champions />}
      {tab === "workspace" && <Workspace />}
    </div>
  );
}

function Hub() {
  const { nav } = useApp();
  const items: { icon: string; title: string; hint: string; route: Route }[] = [
    { icon: "curriculum", title: "MA3REFA Academy — التعليم المدرسي", hint: "منهج ثالثة إعدادي والنماذج الرسمية", route: { tab: "curriculum" } },
    { icon: "code", title: "MA3REFA Code — البرمجة", hint: "٨٩ لغة وتقنية ومكان تجربة أكواد", route: { tab: "code" } },
    { icon: "ai", title: "MA3REFA AI — الذكاء الاصطناعي", hint: "مدرس ومساعد برمجة وبحث وترجمة وتخطيط", route: { tab: "ai" } },
    { icon: "library", title: "MA3REFA Library — المكتبة", hint: "ملفاتك وملاحظاتك وكتب الوزارة", route: { tab: "more", section: "library" } },
    { icon: "academy", title: "MA3REFA Courses — الكورسات", hint: "كورسات مكتوبة بشهادات إتمام", route: { tab: "academy" } },
    { icon: "palette", title: "MA3REFA Creative — التصميم", hint: "ألوان وتكوين وخطوط وبوستات", route: { tab: "academy", course: "creative-design" } },
    { icon: "zap", title: "MA3REFA Lab — العلوم والروبوتات", hint: "إلكترونيات وحساسات وأول روبوت", route: { tab: "academy", course: "lab-electronics" } },
    { icon: "rocket", title: "MA3REFA Business — ريادة الأعمال", hint: "فكرة وعميل وتكلفة وتسويق", route: { tab: "academy", course: "business-start" } },
    { icon: "languages", title: "MA3REFA Languages — اللغات", hint: "إنجليزية للتواصل اليومي", route: { tab: "academy", course: "languages-english" } },
    { icon: "globe", title: "MA3REFA Universe — الكون والثقافة", hint: "فلك وتاريخ وحضارات", route: { tab: "academy", course: "universe-astro" } },
    { icon: "users", title: "MA3REFA Community — المجتمع", hint: "أسئلة وإجابات ومشاريع الطلاب", route: { tab: "ecosystem", section: "community" } },
    { icon: "challenge", title: "MA3REFA Challenges — التحديات", hint: "تحدي أصدقاء بعدد ووقت من اختيارك", route: { tab: "challenge" } },
    { icon: "globe", title: "Knowledge Universe — عالم المعرفة", hint: "خريطة مجالات تفاعلية وماذا لو ومهارات المستقبل", route: { tab: "ecosystem", section: "universe" } },
    { icon: "rocket", title: "Innovation Lab — مختبر الابتكار", hint: "فكرتك تتحول لمشروع بخطة ومهام حقيقية", route: { tab: "ecosystem", section: "lab" } },
    { icon: "trophy", title: "Champions — الأبطال", hint: "ترتيب أسبوعي وشهري بالنقاط المكتسبة فعليًا", route: { tab: "ecosystem", section: "champions" } },
    { icon: "layers", title: "My Workspace — مساحة عملي", hint: "نشاطك ومهامك ومشاريعك في مكان واحد قابل للترتيب", route: { tab: "ecosystem", section: "workspace" } },
  ];
  return (
    <div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <button key={it.title} type="button" className="card flex items-center gap-3 p-4 text-start transition hover:-translate-y-0.5"
            aria-label={`فتح ${it.title}`} onClick={() => nav(it.route)}>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
              <Icon name={it.icon} size={26} />
            </span>
            <span>
              <span className="block font-black">{it.title}</span>
              <span className="block text-sm text-[var(--dim)]">{it.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <SectionTitle>خدمات لسه محتاجة إعداد خارجي</SectionTitle>
      <div className="card p-4 text-sm leading-7">
        <p>بصراحة ومن غير أزرار شكلية: تسجيل الدخول بـGoogle شغال من شاشة الدخول،
        لكن المحادثة الصوتية واستضافة فيديوهات الكورسات والدفع الإلكتروني محتاجة حسابات ومفاتيح خارجية.
        أول ما تتوفر هتتفعل هنا. كل اللي فوق شغال فعليًا دلوقتي.</p>
      </div>
    </div>
  );
}

function Projects() {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("برمجة");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("قيد التنفيذ");
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["projects", token],
    queryFn: () => api.listProjects({ token: token ?? undefined }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["projects"] });
  const create = useMutation({
    mutationFn: () => api.createProject({ token: token ?? undefined, title: title.trim(), category, description, link, status }),
    onSuccess: () => { setTitle(""); setDescription(""); setLink(""); refresh(); },
    onError: (e) => setError(errMsg(e)),
  });
  const like = useMutation({
    mutationFn: (id: number) => api.likeProject({ token: token ?? undefined, id }),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteProject({ token: token ?? undefined, id }),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="mt-4">
      <form className="card p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!token) { requireAuth({ tab: "ecosystem", section: "projects" }); return; }
        if (title.trim().length < 2) { setError("اكتب عنوان المشروع."); return; }
        setError(""); create.mutate();
      }}>
        <h2 className="grad-title flex items-center gap-2 text-lg font-black">
          <Icon name="rocket" size={22} className="text-[var(--accent-strong)]" /> اعرض مشروعك
        </h2>
        <label className="mt-3 block text-sm font-bold" htmlFor="proj-title">عنوان المشروع</label>
        <input {...FIELDS.createProject.title} id="proj-title" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: آلة حاسبة ببايثون" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-bold" htmlFor="proj-cat">التصنيف</label>
            <select id="proj-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold" htmlFor="proj-status">حالة المشروع</label>
            <select id="proj-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {["فكرة", "قيد التنفيذ", "مكتمل"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <label className="mt-3 block text-sm font-bold" htmlFor="proj-desc">وصف المشروع</label>
        <textarea {...FIELDS.createProject.description} id="proj-desc" rows={3} value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="المشروع بيعمل إيه، وبأدوات إيه، ووصلت لفين؟" />
        <label className="mt-3 block text-sm font-bold" htmlFor="proj-link">رابط المشروع (اختياري)</label>
        <input {...FIELDS.createProject.link} id="proj-link" value={link} dir="ltr" className="text-left"
          onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
        <ErrorNote message={error} />
        <button type="submit" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black" disabled={create.isPending}>
          {create.isPending ? "بينشر…" : "انشر المشروع (+١٠ XP)"}
        </button>
      </form>

      <SectionTitle>معرض المشاريع</SectionTitle>
      {list.isPending ? <Spinner label="بنجهّز المشاريع…" />
        : !list.data?.projects.length ? (
          <Empty icon="rocket" title="لسه ما فيش مشاريع منشورة" hint="كن أول طالب يعرض مشروعه هنا." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {list.data.projects.map((p) => (
              <article key={p.id} className="card p-4">
                <p className="font-black">{p.title}</p>
                <p className="text-xs font-bold text-[var(--dim)]">{p.author} — {p.category} — {p.status}</p>
                {p.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{p.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" aria-pressed={p.liked} aria-label={`الإعجاب بمشروع ${p.title}`}
                    className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-black ${p.liked ? "btn-grad" : "chip"}`}
                    onClick={() => { if (!token) { requireAuth(); return; } like.mutate(p.id); }}>
                    <Icon name="heart" size={16} /> {arNum(p.likes)}
                  </button>
                  {p.link && (
                    <a href={p.link} target="_blank" rel="noreferrer"
                      className="chip rounded-full px-3 py-1.5 text-sm font-black text-[var(--accent-strong)]">
                      افتح المشروع
                    </a>
                  )}
                  {p.mine && (
                    <button type="button" className="chip rounded-full px-3 py-1.5 text-sm font-black text-[var(--bad)]"
                      aria-label={`حذف مشروع ${p.title}`} onClick={() => del.mutate(p.id)}>
                      حذف
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}

function Community() {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("عام");
  const [body, setBody] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["community", token],
    queryFn: () => api.listCommunity({ token: token ?? undefined }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["community"] });
  const create = useMutation({
    mutationFn: () => api.createPost({ token: token ?? undefined, title: title.trim(), category, body }),
    onSuccess: () => { setTitle(""); setBody(""); refresh(); },
    onError: (e) => setError(errMsg(e)),
  });
  const answer = useMutation({
    mutationFn: (postId: number) => api.answerPost({ token: token ?? undefined, postId, body: (answers[postId] ?? "").trim() }),
    onSuccess: (_r, postId) => { setAnswers((a) => ({ ...a, [postId]: "" })); refresh(); },
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (v: { kind: "post" | "answer"; id: number }) =>
      api.deleteCommunity({ token: token ?? undefined, ...v }),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="mt-4">
      <form className="card p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!token) { requireAuth({ tab: "ecosystem", section: "community" }); return; }
        if (title.trim().length < 3) { setError("اكتب عنوان السؤال."); return; }
        setError(""); create.mutate();
      }}>
        <h2 className="grad-title flex items-center gap-2 text-lg font-black">
          <Icon name="users" size={22} className="text-[var(--accent-strong)]" /> اسأل المجتمع
        </h2>
        <label className="mt-3 block text-sm font-bold" htmlFor="post-title">سؤالك</label>
        <input {...FIELDS.createPost.title} id="post-title" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: إزاي أفرّق بين جا وجتا في المسائل؟" />
        <label className="mt-3 block text-sm font-bold" htmlFor="post-cat">التصنيف</label>
        <select id="post-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="mt-3 block text-sm font-bold" htmlFor="post-body">تفاصيل (اختياري)</label>
        <textarea {...FIELDS.createPost.body} id="post-body" rows={2} value={body}
          onChange={(e) => setBody(e.target.value)} placeholder="اشرح وقفت فين بالظبط…" />
        <ErrorNote message={error} />
        <button type="submit" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black" disabled={create.isPending}>
          انشر السؤال
        </button>
      </form>

      <SectionTitle>أسئلة الطلاب</SectionTitle>
      {list.isPending ? <Spinner label="بنجهّز المجتمع…" />
        : !list.data?.posts.length ? (
          <Empty icon="users" title="لسه ما فيش أسئلة" hint="اسأل أول سؤال وخلي زمايلك يجاوبوك." />
        ) : (
          <div className="space-y-3">
            {list.data.posts.map((p) => (
              <article key={p.id} className="card p-4">
                <p className="font-black">{p.title}</p>
                <p className="text-xs font-bold text-[var(--dim)]">{p.author} — {p.category}</p>
                {p.body && <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{p.body}</p>}
                {p.mine && (
                  <button type="button" className="chip mt-2 rounded-full px-3 py-1 text-xs font-black text-[var(--bad)]"
                    aria-label="حذف سؤالي" onClick={() => del.mutate({ kind: "post", id: p.id })}>حذف السؤال</button>
                )}
                <div className="mt-3 space-y-2">
                  {p.answers.map((a) => (
                    <div key={a.id} className="rounded-xl bg-[var(--surface2)] px-3 py-2.5">
                      <p className="text-sm leading-7">{a.body}</p>
                      <p className="text-xs font-bold text-[var(--dim)]">
                        {a.author}
                        {a.mine && (
                          <button type="button" className="ms-2 font-black text-[var(--bad)]"
                            aria-label="حذف إجابتي" onClick={() => del.mutate({ kind: "answer", id: a.id })}>حذف</button>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
                <form className="mt-3 flex gap-2" onSubmit={(e) => {
                  e.preventDefault();
                  if (!token) { requireAuth(); return; }
                  if (!(answers[p.id] ?? "").trim()) { setError("اكتب إجابتك الأول."); return; }
                  setError(""); answer.mutate(p.id);
                }}>
                  <input {...FIELDS.answerPost.body} value={answers[p.id] ?? ""}
                    aria-label={`إجابتك على سؤال ${p.title}`}
                    onChange={(e) => setAnswers((a) => ({ ...a, [p.id]: e.target.value }))}
                    placeholder="اكتب إجابتك وساعد زميلك (+٣ XP)…" />
                  <button type="submit" className="btn-grad shrink-0 rounded-xl px-4 font-black" disabled={answer.isPending}>
                    جاوب
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}

export function Friends() {
  const { token, requireAuth, nav } = useApp();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const friends = useQuery({
    queryKey: ["friends", token],
    queryFn: () => api.listFriends({ token: token ?? undefined }),
    enabled: !!token,
  });
  const search = useMutation({
    mutationFn: (q: string) => api.searchStudents({ token: token ?? undefined, query: q }),
    onError: (e) => setError(errMsg(e)),
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["inbox"] });
  };
  const send = useMutation({
    mutationFn: (id: number) => api.sendFriendRequest({ token: token ?? undefined, studentId: id }),
    onSuccess: () => { setNotice("اتبعث طلب الصداقة، وهيوصله في قسم الرسائل لحد ما يرد."); refresh(); search.mutate(query.trim()); },
    onError: (e) => setError(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.removeFriend({ token: token ?? undefined, studentId: id }),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  if (!token)
    return <div className="mt-4"><Empty icon="users" title="الأصدقاء محتاجين حساب"
      hint="اعمل حساب مجاني عشان تضيف أصدقاءك وتدعوهم للتحديات بسرعة."
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "ecosystem", section: "friends" })}>اعمل حساب أو سجّل دخول</button>} /></div>;
  return (
    <div className="mt-4">
      <form className="card p-5" onSubmit={(e) => {
        e.preventDefault();
        if (query.trim().length < 2) { setError("اكتب اسم صاحبك أو اسم المستخدم."); return; }
        setError(""); setNotice(""); search.mutate(query.trim());
      }}>
        <h2 className="grad-title flex items-center gap-2 text-lg font-black">
          <Icon name="search" size={22} className="text-[var(--accent-strong)]" /> دوّر على صديق وضيفه
        </h2>
        <div className="mt-3 flex gap-2">
          <input {...FIELDS.searchStudents.query} value={query} aria-label="اسم الصديق أو اسم المستخدم"
            onChange={(e) => setQuery(e.target.value)} placeholder="اسم صاحبك أو اسم المستخدم…" />
          <button type="submit" className="btn-grad shrink-0 rounded-xl px-5 font-black" disabled={search.isPending}>
            دوّر
          </button>
        </div>
        <ErrorNote message={error} />
        {notice && <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">{notice}</p>}
        {search.data && (
          <div className="mt-3 space-y-2">
            {search.data.students.length === 0 && <p className="text-sm font-bold text-[var(--dim)]">ما لقيناش طالب بالاسم ده.</p>}
            {search.data.students.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl bg-[var(--surface2)] px-3 py-2.5">
                <span className="text-[var(--accent-strong)]" aria-hidden><AvatarImg picture={s.picture} avatar={s.avatar} size={28} /></span>
                <span className="flex-1">
                  <span className="block font-black">{s.displayName}</span>
                  <span className="block text-xs font-bold text-[var(--dim)]" dir="ltr">@{s.username}</span>
                </span>
                {s.relation === "friend" ? <span className="chip rounded-full px-3 py-1.5 text-sm font-black">صديقك</span>
                  : s.relation === "sent" ? <span className="chip rounded-full px-3 py-1.5 text-sm font-black">طلب مبعوث — مستني الرد</span>
                  : s.relation === "incoming" ? (
                    <button type="button" className="btn-grad rounded-full px-3 py-1.5 text-sm font-black"
                      onClick={() => nav({ tab: "ecosystem", section: "messages" })}>رد على طلبه في الرسائل</button>
                  ) : (
                    <button type="button" className="btn-grad rounded-full px-3 py-1.5 text-sm font-black"
                      aria-label={`إضافة ${s.displayName} صديق`} disabled={send.isPending}
                      onClick={() => send.mutate(s.id)}>ضيف صديق</button>
                  )}
              </div>
            ))}
          </div>
        )}
      </form>

      <SectionTitle>أصدقائي</SectionTitle>
      {friends.isPending ? <Spinner label="بنجهّز أصدقاءك…" />
        : !friends.data?.friends.length ? (
          <Empty icon="users" title="لسه ما عندكش أصدقاء" hint="دوّر على صاحبك فوق وضيفه، وبعدها هتقدر تدعوه لأي تحدي بضغطة." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {friends.data.friends.map((f) => (
              <div key={f.id} className="card flex items-center gap-3 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                  <AvatarImg picture={f.picture} avatar={f.avatar} size={30} />
                </span>
                <span className="flex-1">
                  <span className="block font-black">{f.displayName}</span>
                  <span className="block text-xs font-bold text-[var(--dim)]">
                    <span dir="ltr">@{f.username}</span> — {arNum(f.xp)} XP
                  </span>
                </span>
                <button type="button" className="chip rounded-full px-3 py-1.5 text-sm font-black text-[var(--accent-strong)]"
                  aria-label={`تحدي ${f.displayName}`} onClick={() => nav({ tab: "challenge" })}>
                  تحدّاه
                </button>
                <button type="button" className="chip rounded-full px-3 py-1.5 text-sm font-black text-[var(--bad)]"
                  aria-label={`إزالة ${f.displayName} من الأصدقاء`} onClick={() => remove.mutate(f.id)}>
                  إزالة
                </button>
              </div>
            ))}
          </div>
        )}
      {!!friends.data?.sentPending.length && (
        <>
          <SectionTitle>طلبات بعتّها ولسه ما اتردش عليها</SectionTitle>
          <div className="space-y-2">
            {friends.data.sentPending.map((f) => (
              <p key={f.id} className="card px-4 py-3 font-bold">
                {f.displayName} <span className="text-sm text-[var(--dim)]" dir="ltr">@{f.username}</span>
                <span className="ms-2 text-sm text-[var(--dim)]">— الطلب عنده في الرسائل لحد ما يرد</span>
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function Messages() {
  const { token, requireAuth, nav } = useApp();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const inbox = useQuery({
    queryKey: ["inbox", token],
    queryFn: () => api.listInbox({ token: token ?? undefined }),
    enabled: !!token, refetchInterval: 10000,
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["inbox"] });
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["challenges"] });
  };
  const respondFriend = useMutation({
    mutationFn: (v: { id: number; accept: boolean }) =>
      api.respondFriendRequest({ token: token ?? undefined, ...v }),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  const respondInvite = useMutation({
    mutationFn: (v: { id: number; accept: boolean }) =>
      api.respondChallengeInvite({ token: token ?? undefined, ...v }),
    onSuccess: (_r, v) => { refresh(); if (v.accept) nav({ tab: "challenge" }); },
    onError: (e) => setError(errMsg(e)),
  });
  if (!token)
    return <div className="mt-4"><Empty icon="mail" title="الرسائل محتاجة حساب"
      hint="طلبات الصداقة ودعوات التحديات هتوصلك هنا وتفضل موجودة لحد ما ترد عليها."
      action={<button type="button" className="btn-grad rounded-xl px-5 py-2.5 font-black"
        onClick={() => requireAuth({ tab: "ecosystem", section: "messages" })}>اعمل حساب أو سجّل دخول</button>} /></div>;
  return (
    <div className="mt-4">
      <p className="text-sm font-bold text-[var(--dim)]">
        طلبات الصداقة ودعوات التحديات بتفضل هنا لحد ما ترد عليها بقبول أو رفض.
      </p>
      <ErrorNote message={error} />
      {inbox.isPending ? <Spinner label="بنجهّز رسائلك…" />
        : !inbox.data?.pendingCount ? (
          <div className="mt-4"><Empty icon="mail" title="ما فيش رسائل مستنية رد"
            hint="أي طلب صداقة أو دعوة تحدي هتوصلك هنا على طول." /></div>
        ) : (
          <div className="mt-4 space-y-3">
            {inbox.data.friendRequests.map((r) => (
              <article key={`f${r.id}`} className="card flex flex-wrap items-center gap-3 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                  <AvatarImg picture={r.picture} avatar={r.avatar} size={34} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-black">{r.fromName} عايز يضيفك صديق</span>
                  <span className="block text-xs font-bold text-[var(--dim)]" dir="ltr">@{r.fromUsername}</span>
                </span>
                <button type="button" className="btn-grad rounded-full px-4 py-2 font-black"
                  aria-label={`قبول طلب صداقة ${r.fromName}`}
                  onClick={() => respondFriend.mutate({ id: r.id, accept: true })}>اقبل</button>
                <button type="button" className="chip rounded-full px-4 py-2 font-black text-[var(--bad)]"
                  aria-label={`رفض طلب صداقة ${r.fromName}`}
                  onClick={() => respondFriend.mutate({ id: r.id, accept: false })}>ارفض</button>
              </article>
            ))}
            {inbox.data.challengeInvites.map((inv) => (
              <article key={`c${inv.id}`} className="card flex flex-wrap items-center gap-3 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface2)] text-[var(--accent-strong)]" aria-hidden>
                  <Icon name="challenge" size={26} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-black">{inv.fromName} بيدعوك لتحدي</span>
                  <span className="block text-xs font-bold text-[var(--dim)]">
                    {inv.subjectName} — النموذج {arNum(inv.modelIndex + 1)} — {arNum(inv.maxPlayers)} طلاب
                    {inv.timeLimitMinutes > 0 ? ` — وقت التحدي ${arNum(inv.timeLimitMinutes)} دقيقة` : " — من غير حد للوقت"}
                  </span>
                </span>
                <button type="button" className="btn-grad rounded-full px-4 py-2 font-black"
                  aria-label={`قبول دعوة تحدي ${inv.fromName}`}
                  onClick={() => respondInvite.mutate({ id: inv.id, accept: true })}>اقبل والعب</button>
                <button type="button" className="chip rounded-full px-4 py-2 font-black text-[var(--bad)]"
                  aria-label={`رفض دعوة تحدي ${inv.fromName}`}
                  onClick={() => respondInvite.mutate({ id: inv.id, accept: false })}>ارفض</button>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}

const GOALS: { id: string; title: string; icon: string; steps: [string, string][] }[] = [
  { id: "python", title: "أتعلم Python", icon: "code", steps: [
    ["مسار Python: المتغيرات والطباعة", "برمجة"], ["مسار Python: الشروط والحلقات", "برمجة"],
    ["مسار Python: الدوال والقوائم", "برمجة"], ["مشروع Python: آلة حاسبة وانشره في المشاريع", "برمجة"],
    ["تحدي برمجة في مكان تجربة الأكواد", "برمجة"]] },
  { id: "app", title: "أبقى مطور تطبيقات", icon: "phone", steps: [
    ["أساسيات البرمجة من الأكاديمية", "برمجة"], ["مسار JavaScript: الأساسيات", "برمجة"],
    ["مسار HTML وCSS: أول صفحة ويب", "برمجة"], ["مشروع: صفحة شخصية وانشرها في المشاريع", "برمجة"],
    ["مسار Dart أو Kotlin: مدخل تطبيقات الموبايل", "برمجة"]] },
  { id: "ai", title: "أتعلم الذكاء الاصطناعي", icon: "ai", steps: [
    ["كورس أساسيات الذكاء الاصطناعي", "ذكاء اصطناعي"], ["كورس مشروعات الذكاء الاصطناعي: اختيار الفكرة", "ذكاء اصطناعي"],
    ["مسار Python: الأساسيات", "برمجة"], ["مشروع AI صغير وانشره في المشاريع", "ذكاء اصطناعي"],
    ["اسأل Ma3refa AI يراجع مشروعك", "ذكاء اصطناعي"]] },
  { id: "exam", title: "أستعد لامتحان ثالثة إعدادي", icon: "exams", steps: [
    ["حل نموذج رياضيات كامل بتصحيح فوري", "رياضيات"], ["راجع دفتر الأخطاء وبطاقات المراجعة", "مراجعة"],
    ["حل نموذج علوم كامل", "علوم"], ["حل نموذج عربي كامل", "عربي"],
    ["امتحان بمؤقّت على نموذج من اختيارك", "امتحانات"], ["مراجعة القوانين والتعريفات قبل الامتحان", "مراجعة"]] },
];

function LearningPath() {
  const { token, requireAuth, nav } = useApp();
  const [goal, setGoal] = useState(GOALS[0]?.id ?? "python");
  const [perWeek, setPerWeek] = useState(3);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const chosen = GOALS.find((g) => g.id === goal) ?? GOALS[0];
  const create = useMutation({
    mutationFn: () => {
      const items = (chosen?.steps ?? []).map(([title, subject], i) => {
        const d = new Date();
        d.setDate(d.getDate() + Math.floor(i / perWeek) * 7 + (i % perWeek) * Math.floor(7 / perWeek));
        return { title, subject, date: d.toISOString().slice(0, 10) };
      });
      return api.createPlanTasks({ token: token ?? undefined, items });
    },
    onSuccess: (r) => setDone(`اتعمل مسارك: ${arNum(r.created)} مهمة اتجدولت في مخطط المذاكرة. ابدأ بأول مهمة النهاردة.`),
    onError: (e) => setError(errMsg(e)),
  });
  return (
    <div className="mt-4">
      <div className="card p-5">
        <h2 className="grad-title flex items-center gap-2 text-lg font-black">
          <Icon name="target" size={22} className="text-[var(--accent-strong)]" /> اختر هدفك وهنبني لك مسار
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="هدف التعلم">
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={goal === g.id}
              onClick={() => { setGoal(g.id); setDone(""); }}
              className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-start font-black ${goal === g.id ? "btn-grad" : "chip"}`}>
              <Icon name={g.icon} size={20} /> {g.title}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm font-bold" id="path-per-week">كام جلسة في الأسبوع؟</p>
        <div className="mt-2 flex gap-2" role="group" aria-labelledby="path-per-week">
          {[2, 3, 4, 5, 7].map((n) => (
            <button key={n} type="button" aria-pressed={perWeek === n} aria-label={`${n} جلسات أسبوعيًا`}
              onClick={() => setPerWeek(n)}
              className={`h-11 w-11 rounded-xl font-black ${perWeek === n ? "btn-grad" : "chip"}`}>{arNum(n)}</button>
          ))}
        </div>
        <ol className="mt-4 space-y-2">
          {(chosen?.steps ?? []).map(([title], i) => (
            <li key={title} className="flex items-center gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2.5 font-bold">
              <span className="btn-grad flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black">{arNum(i + 1)}</span>
              {title}
            </li>
          ))}
        </ol>
        <ErrorNote message={error} />
        {done && (
          <div className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">
            {done}
            <button type="button" className="ms-2 font-black text-[var(--accent-strong)]"
              onClick={() => nav({ tab: "planner" })}>افتح المخطط</button>
          </div>
        )}
        <button type="button" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black"
          disabled={create.isPending}
          onClick={() => {
            if (!token) { requireAuth({ tab: "ecosystem", section: "path" }); return; }
            setError(""); create.mutate();
          }}>
          {create.isPending ? "بيجدول المسار…" : "جدول المسار في مخطط المذاكرة"}
        </button>
      </div>
    </div>
  );
}

function Creator() {
  const { token, requireAuth } = useApp();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("عام");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const list = useQuery({
    queryKey: ["creator-lessons", token],
    queryFn: () => api.listCreatorLessons({ token: token ?? undefined }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["creator-lessons"] });
  const submit = useMutation({
    mutationFn: () => api.submitCreatorLesson({ token: token ?? undefined, title: title.trim(), category, body }),
    onSuccess: () => { setTitle(""); setBody(""); setNotice("وصل درسك للمراجعة، وهيظهر هنا أول ما الإدارة تعتمده."); refresh(); },
    onError: (e) => setError(errMsg(e)),
  });
  const review = useMutation({
    mutationFn: (v: { id: number; status: "approved" | "rejected" }) => api.reviewCreatorLesson(v),
    onSuccess: refresh, onError: (e) => setError(errMsg(e)),
  });
  const statusLabel = (s: string) => s === "approved" ? "منشور" : s === "rejected" ? "مرفوض" : "قيد المراجعة";
  return (
    <div className="mt-4">
      <form className="card p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!token) { requireAuth({ tab: "ecosystem", section: "creator" }); return; }
        if (title.trim().length < 3) { setError("اكتب عنوان الدرس."); return; }
        if (body.trim().length < 50) { setError("اكتب شرح الدرس في ٥٠ حرف على الأقل."); return; }
        setError(""); setNotice(""); submit.mutate();
      }}>
        <h2 className="grad-title flex items-center gap-2 text-lg font-black">
          <Icon name="pen" size={22} className="text-[var(--accent-strong)]" /> صانع الكورسات — انشر درسك
        </h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          اكتب درسًا بشرح حقيقي وأمثلة، وابعته للمراجعة. بعد اعتماد الإدارة هيتنشر هنا باسمك لكل الطلاب.
        </p>
        <label className="mt-3 block text-sm font-bold" htmlFor="creator-title">عنوان الدرس</label>
        <input {...FIELDS.submitCreatorLesson.title} id="creator-title" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: إزاي تحل مسائل النسبة المئوية بسرعة" />
        <label className="mt-3 block text-sm font-bold" htmlFor="creator-cat">التصنيف</label>
        <select id="creator-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="mt-3 block text-sm font-bold" htmlFor="creator-body">شرح الدرس</label>
        <textarea {...FIELDS.submitCreatorLesson.body} id="creator-body" rows={6} value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="اشرح الفكرة خطوة بخطوة مع مثال وتمرين في الآخر…" />
        <ErrorNote message={error} />
        {notice && <p className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-3 font-bold" role="status">{notice}</p>}
        <button type="submit" className="btn-grad mt-4 w-full rounded-2xl px-5 py-3 font-black" disabled={submit.isPending}>
          ابعت الدرس للمراجعة
        </button>
      </form>

      <SectionTitle>دروس صانعي المحتوى</SectionTitle>
      {list.isPending ? <Spinner label="بنجهّز الدروس…" />
        : !list.data?.lessons.length ? (
          <Empty icon="pen" title="لسه ما فيش دروس منشورة" hint="اكتب أول درس وابعته للمراجعة." />
        ) : (
          <div className="space-y-3">
            {list.data.lessons.map((l) => (
              <article key={l.id} className="card p-4">
                <p className="font-black">{l.title}</p>
                <p className="text-xs font-bold text-[var(--dim)]">
                  {l.author} — {l.category} — {statusLabel(l.status)}{l.mine ? " — درسك" : ""}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{l.body}</p>
                {list.data.isOwner && l.status === "pending" && (
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="btn-grad rounded-full px-4 py-2 font-black"
                      aria-label={`اعتماد درس ${l.title}`}
                      onClick={() => review.mutate({ id: l.id, status: "approved" })}>اعتمد وانشر</button>
                    <button type="button" className="chip rounded-full px-4 py-2 font-black text-[var(--bad)]"
                      aria-label={`رفض درس ${l.title}`}
                      onClick={() => review.mutate({ id: l.id, status: "rejected" })}>ارفض</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
    </div>
  );
}
