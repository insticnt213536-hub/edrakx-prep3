/* المدرس الشخصي بالذكاء الاصطناعي + التعلم بالصوت (طلب عبدالعزيز 2026-12-31).
   باين في أول شاشة في الرئيسية: الطالب يكتب أو يتكلم، والمدرس يرد شرحًا
   كاملًا من السيرفر (مفتاح الـ AI على السيرفر بس) ويكمل معاه في نفس
   المحادثة. الصوت من إمكانيات المتصفح: تعرّف على الكلام ونطق بالعربي،
   ولو مش متاح يظهر سبب واضح والكتابة تفضل شغالة. */
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { ErrorNote, errMsg, useApp } from "./lib";
import { Icon } from "./icons";

interface Msg { role: "user" | "ai"; body: string }

type Recog = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
};

function recognitionCtor(): (new () => Recog) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recog) | null;
}

export function PersonalTeacher({ compact = false }: { compact?: boolean }) {
  const { token, requireAuth, term, nav } = useApp();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const recogRef = useRef<Recog | null>(null);
  const lastReply = useRef("");
  const speakToken = useRef(0);

  const history = useQuery({
    queryKey: ["ai-history", token],
    queryFn: () => api.aiHistory({ token: token ?? undefined }),
    enabled: !!token,
  });
  useEffect(() => {
    if (history.data && msgs.length === 0) {
      setMsgs(history.data.messages.slice(-6).map((m) => ({
        role: m.role === "user" ? "user" as const : "ai" as const, body: m.body,
      })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.data]);

  const speak = (text: string) => {
    if (muted || !("speechSynthesis" in window)) {
      if (!("speechSynthesis" in window))
        setVoiceNote("متصفحك مش بيدعم نطق الشرح صوتيًا، لكن الشرح مكتوب قدامك كامل.");
      return;
    }
    stopSpeaking();
    const id = ++speakToken.current;
    const chunks = text.replace(/[*#_`]/g, "")
      .split(/(?<=[.!؟\n])\s+/)
      .flatMap((c) => c.length > 220 ? c.match(/.{1,220}(\s|$)/g) ?? [c] : [c])
      .map((c) => c.trim()).filter(Boolean);
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith("ar"));
    setSpeaking(true);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.lang = arVoice?.lang ?? "ar-EG";
      if (arVoice) u.voice = arVoice;
      u.rate = 0.98;
      if (i === chunks.length - 1)
        u.onend = () => { if (speakToken.current === id) setSpeaking(false); };
      u.onerror = () => { if (speakToken.current === id) setSpeaking(false); };
      window.speechSynthesis.speak(u);
    });
    if (chunks.length === 0) setSpeaking(false);
  };
  const stopSpeaking = () => {
    speakToken.current++;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  };
  useEffect(() => () => {
    recogRef.current?.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const send = useMutation({
    mutationFn: (message: string) => api.aiChat({
      token: token ?? undefined, mode: "teacher", message, subject: "",
      style: "masri", term,
    }),
    onSuccess: (r) => {
      setMsgs((m) => [...m, { role: "ai", body: r.reply }]);
      lastReply.current = r.reply;
      setError("");
      queryClient.invalidateQueries({ queryKey: ["ai-history"] });
      speak(r.reply);
    },
    onError: (e) => setError(
      `المدرس مش متاح دلوقتي: ${errMsg(e)}`),
  });

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    if (!token) { requireAuth({ tab: "home" }); return; }
    stopSpeaking();
    setMsgs((m) => [...m, { role: "user", body: message }]);
    setInput("");
    send.mutate(message);
  };

  const startListening = () => {
    setVoiceNote("");
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setVoiceNote("متصفحك أو جهازك مش بيدعم التعرف على الصوت. جرّب كروم على الموبايل، أو اكتب سؤالك والكتابة شغالة عادي.");
      return;
    }
    if (!token) { requireAuth({ tab: "home" }); return; }
    stopSpeaking();
    const rec = new Ctor();
    rec.lang = "ar-EG";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++)
        text += e.results[i]?.[0]?.transcript ?? "";
      setInput(text);
    };
    rec.onerror = (e) => {
      setListening(false);
      setVoiceNote(e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "إذن المايك مرفوض. اسمح بالمايك من إعدادات المتصفح عشان تتكلم، أو اكتب سؤالك."
        : e.error === "no-speech"
          ? "مسمعتش حاجة، قرّب الموبايل واتكلم تاني أو اكتب سؤالك."
          : "حصلت مشكلة في التعرف على الصوت، اكتب سؤالك والكتابة شغالة.");
    };
    rec.onend = () => {
      setListening(false);
      setInput((cur) => {
        if (cur.trim()) setTimeout(() => submit(cur), 0);
        return cur;
      });
    };
    recogRef.current = rec;
    try { rec.start(); setListening(true); }
    catch { setVoiceNote("مش قادر أشغّل المايك دلوقتي، اكتب سؤالك."); }
  };
  const stopListening = () => { recogRef.current?.stop(); setListening(false); };

  const quick: [string, string][] = [
    ["اشرحلي درس", "اشرحلي درس "],
    ["اشرحلي مسألة", "اشرحلي المسألة دي خطوة بخطوة: "],
    ["راجع معايا قبل الامتحان", "راجع معايا قبل الامتحان، ابدأ بأهم ما ييجي في الامتحان واسألني سؤال سؤال."],
  ];

  return (
    <section aria-label="مدرسك الشخصي بالذكاء الاصطناعي"
      className="card mt-4 !rounded-[1.75rem] border-2 !border-[var(--accent)]/60 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="btn-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" aria-hidden>
          <Icon name="teacher" size={27} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="grad-title text-xl font-black leading-7">مدرسك الشخصي</h2>
          <p className="text-sm font-semibold leading-6 text-[var(--dim)]">
            اطلب شرح درس أو مسألة في أي مادة — كتابة أو بصوتك كأنك في حصة،
            وهيكمل معاك في نفس المحادثة (الترم {term === 1 ? "الأول" : "الثاني"}).
          </p>
        </div>
        {!compact && (
          <button type="button" className="chip shrink-0 px-3 py-2 text-xs font-black"
            onClick={() => nav({ tab: "ai" })}>كل أدوات AI</button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="اختيارات سريعة للمدرس">
        {quick.map(([label, preset]) => (
          <button key={label} type="button" className="chip px-4 py-2 text-sm font-black text-[var(--accent-strong)]"
            onClick={() => preset.endsWith(" ") || preset.endsWith(": ")
              ? setInput(preset) : submit(preset)}>
            {label}
          </button>
        ))}
      </div>

      {msgs.length > 0 && (
        <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pe-1" aria-live="polite">
          {msgs.slice(-8).map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-start" : "flex justify-end"}>
              <div className={m.role === "user"
                ? "max-w-[88%] rounded-2xl rounded-ss-md bg-[var(--surface2)] px-4 py-3"
                : "max-w-[94%] rounded-2xl rounded-se-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3"}>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-[var(--accent-strong)]">
                  <Icon name={m.role === "user" ? "user" : "teacher"} size={15} />
                  {m.role === "user" ? "أنت" : "مدرسك الشخصي"}
                </p>
                <p className="whitespace-pre-wrap leading-8">{m.body}</p>
              </div>
            </div>
          ))}
          {send.isPending && (
            <p className="flex items-center gap-2 font-black text-[var(--accent-strong)]" role="status">
              <Icon name="ai" size={18} className="pulse-soft" /> المدرس بيشرح…
            </p>
          )}
        </div>
      )}

      {(listening || speaking) && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--accent-soft)] px-4 py-2.5 font-black text-[var(--accent-strong)]" role="status">
          <Icon name={listening ? "mic" : "volume"} size={19} className="pulse-soft" />
          {listening ? "بسمعك… اتكلم بالعربي" : "المدرس بيشرح بصوته…"}
        </p>
      )}
      {voiceNote && (
        <p className="alert-warning mt-3 rounded-xl px-4 py-3 text-sm font-semibold" role="alert">{voiceNote}</p>
      )}
      <ErrorNote message={error} />

      <div className="mt-3 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor={compact ? "teacher-input-ai" : "teacher-input-home"}>
            اكتب سؤالك للمدرس الشخصي
          </label>
          <textarea id={compact ? "teacher-input-ai" : "teacher-input-home"} rows={3} className="leading-7"
            {...FIELDS.aiChat.message} value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
            }}
            placeholder="اكتب أي رسالة… مثلًا: اشرحلي درس التيار الكهربي، أو حلّي المسألة دي" />
        </div>
        <button type="button" aria-label={listening ? "وقّف الاستماع" : "اتكلم بصوتك مع المدرس"}
          aria-pressed={listening}
          onClick={() => listening ? stopListening() : startListening()}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${listening ? "btn-danger" : "chip text-[var(--accent-strong)]"}`}>
          <Icon name={listening ? "stop" : "mic"} size={24} />
        </button>
        <button type="button" aria-label="ابعت للمدرس الشخصي"
          disabled={send.isPending || !input.trim()}
          onClick={() => submit(input)}
          className="btn-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-60">
          <Icon name="send" size={23} />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="أزرار صوت المدرس">
        <button type="button" className="chip px-3.5 py-2 text-sm font-black"
          onClick={() => listening ? stopListening() : startListening()}>
          <span className="flex items-center gap-1.5">
            <Icon name="mic" size={17} /> {listening ? "وقّف الكلام" : "ابدأ الكلام"}
          </span>
        </button>
        <button type="button" className="chip px-3.5 py-2 text-sm font-black"
          disabled={!speaking} onClick={stopSpeaking}>
          <span className="flex items-center gap-1.5"><Icon name="stop" size={17} /> وقّف صوت المدرس</span>
        </button>
        <button type="button" className="chip px-3.5 py-2 text-sm font-black"
          disabled={!lastReply.current && msgs.every((m) => m.role !== "ai")}
          onClick={() => speak(lastReply.current ||
            [...msgs].reverse().find((m) => m.role === "ai")?.body || "")}>
          <span className="flex items-center gap-1.5"><Icon name="volume" size={17} /> اسمع الشرح تاني</span>
        </button>
        <button type="button" className="chip px-3.5 py-2 text-sm font-black"
          aria-pressed={muted}
          onClick={() => { setMuted((v) => !v); if (!muted) stopSpeaking(); }}>
          <span className="flex items-center gap-1.5">
            <Icon name={muted ? "volume" : "mute"} size={17} />
            {muted ? "شغّل صوت المدرس" : "اكتم صوت المدرس"}
          </span>
        </button>
      </div>
    </section>
  );
}
