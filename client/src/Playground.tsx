import { storage } from "./storage";
/* مكان تجربة الأكواد في أكاديمية البرمجة.
   - JavaScript وHTML/CSS: تنفيذ حقيقي في متصفح الطالب داخل إطار معزول.
   - لغات مدعومة أخرى: تنفيذ حقيقي في بيئة Paiza.IO الخارجية عبر أكشن
     runCode على الخادم (للمسجلين)، والنتيجة والأخطاء كما رجعت بالضبط.
   - باقي اللغات: شرح وأمثلة ونسخ وتنزيل فقط، مع بيان صريح إن التشغيل
     محتاج بيئة اللغة الرسمية — من غير أي نتيجة وهمية. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "./api";
import { actionFields } from "./fields";
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { arNum, ErrorNote, errMsg, useApp } from "./lib";
import { Icon } from "./icons";
import { CODE_TRACKS, runnableKind, type CodeTrack } from "./catalog";

const STARTERS: Record<string, string> = {
  python: 'grades = [90, 75, 88]\nname = input("اسمك إيه؟ ")\nprint("أهلًا", name)\nprint("المتوسط:", sum(grades) / len(grades))\nfor g in grades:\n    print("درجة:", g)',
  javascript: 'let grades = [90, 75, 88];\nlet name = input("اسمك إيه؟");\nconsole.log("أهلًا", name);\nlet sum = 0;\nfor (let g of grades) sum += g;\nconsole.log("المتوسط:", sum / grades.length);',
  html: '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="utf-8">\n  <style>\n    body { font-family: sans-serif; text-align: center; background: #fdf6ea; }\n    h1 { color: #065f52; }\n    button { background: #f97316; color: #ffffff; border: 0;\n             padding: 10px 22px; border-radius: 14px; font-size: 17px; }\n  </style>\n</head>\n<body>\n  <h1>صفحتي الأولى</h1>\n  <p>أنا بتعلم برمجة في مَعْرِفَة | MA3REFA</p>\n  <button onclick="document.querySelector(\'h1\').textContent = \'برافو عليك!\'">اضغط هنا</button>\n</body>\n</html>',
  css: '<style>\n  body { font-family: sans-serif; background: #050d2b; text-align: center; padding: 40px; }\n  .card { background: white; border-radius: 24px; padding: 28px; max-width: 320px; margin: auto; }\n  h1 { color: #065f52; }\n  .badge { background: #ffa812; color: #065f52; border-radius: 999px; padding: 4px 14px; }\n</style>\n<div class="card">\n  <h1>بطاقتي</h1>\n  <p>طالب ثالثة إعدادي بيتعلم CSS</p>\n  <span class="badge">مستوى مبتدئ</span>\n</div>',
  sql: "CREATE TABLE students (name TEXT, score INT);\nINSERT INTO students VALUES ('Ahmed', 90), ('Mona', 80), ('Omar', 65);\nSELECT name, score FROM students WHERE score >= 80 ORDER BY score DESC;",
};

const EXAMPLES: { id: string; label: string; pick: (t: CodeTrack) => string }[] = [
  { id: "starter", label: "مثال البداية", pick: (t) => STARTERS[t.key] ?? t.hello },
  { id: "hello", label: "أول برنامج", pick: (t) => t.hello },
  { id: "vars", label: "المتغيرات", pick: (t) => t.vars },
  { id: "cond", label: "الشروط", pick: (t) => t.cond },
  { id: "loop", label: "الحلقات", pick: (t) => t.loop },
  { id: "func", label: "الدوال", pick: (t) => t.func },
];

interface RunResult {
  stdout: string; stderr: string; meta: string; ok: boolean;
}

export function CodePlayground({ initialTrackKey, onAskTutor }: {
  initialTrackKey?: string;
  onAskTutor?: (message: string) => void;
}) {
  const { token, requireAuth } = useApp();
  const [trackKey, setTrackKey] = useState(initialTrackKey ?? "python");
  const track = CODE_TRACKS.find((t) => t.key === trackKey) ?? CODE_TRACKS[0]!;
  const kind = runnableKind(track);
  const [code, setCode] = useState<string>(() =>
    storage.getItem(`edrakx-code-${initialTrackKey ?? "python"}`) ??
    STARTERS[initialTrackKey ?? "python"] ??
    CODE_TRACKS.find((t) => t.key === (initialTrackKey ?? "python"))?.hello ?? "");
  const [stdin, setStdin] = useState("أحمد");
  const [result, setResult] = useState<RunResult | null>(null);
  const [preview, setPreview] = useState("");
  const [runDoc, setRunDoc] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const runIdRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const cats = useMemo(() => {
    const map = new Map<string, CodeTrack[]>();
    for (const t of CODE_TRACKS) {
      const cat = t.cat ?? "لغات أخرى";
      map.set(cat, [...(map.get(cat) ?? []), t]);
    }
    return [...map.entries()];
  }, []);

  const selectTrack = (key: string, codeOverride?: string) => {
    setTrackKey(key);
    const t = CODE_TRACKS.find((x) => x.key === key);
    setCode(codeOverride ??
      storage.getItem(`edrakx-code-${key}`) ??
      STARTERS[key] ?? t?.hello ?? "");
    setResult(null); setPreview(""); setError(""); setNotice("");
  };

  /* زر «جرّب المثال» في دروس المسارات يبعت الكود هنا */
  useEffect(() => {
    const onTry = (e: Event) => {
      const detail = (e as CustomEvent<{ trackKey: string; code: string }>).detail;
      if (!detail) return;
      selectTrack(detail.trackKey, detail.code);
      setNotice("المثال وصل هنا. عدّل فيه واضغط «شغّل الكود» عشان تشوف النتيجة.");
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("edrakx-try-code", onTry);
    return () => window.removeEventListener("edrakx-try-code", onTry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { edrakxRunId?: number; stdout?: string; stderr?: string } | null;
      if (!d || d.edrakxRunId !== runIdRef.current) return;
      setRunning(false);
      setResult({
        stdout: d.stdout ?? "", stderr: d.stderr ?? "",
        meta: "اتنفذ في متصفحك داخل بيئة معزولة",
        ok: !d.stderr,
      });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const runExternal = useMutation({
    mutationFn: () => api.runCode({
      token: token ?? undefined, language: track.key, code, stdin,
    }),
    onSuccess: (r) => {
      setRunning(false);
      const stderr = [r.buildOutput, r.stderr].filter(Boolean).join("\n");
      setResult({
        stdout: r.stdout, stderr,
        meta: `اتنفذ في بيئة Paiza.IO الخارجية${r.time ? ` في ${r.time} ثانية` : ""}` +
          `${r.exitCode ? ` — كود الخروج ${r.exitCode}` : ""}`,
        ok: r.result === "success" && !stderr,
      });
    },
    onError: (e) => { setRunning(false); setError(errMsg(e)); },
  });

  const run = () => {
    setError(""); setNotice("");
    if (!code.trim()) { setError("اكتب كود الأول، أو اختر مثالًا من فوق."); return; }
    storage.setItem(`edrakx-code-${track.key}`, code);
    if (track.runnable === "html") {
      setPreview(code);
      setResult({
        stdout: "", stderr: "",
        meta: "المعاينة تحت هي نتيجة الكود كما يعرضها المتصفح",
        ok: true,
      });
      return;
    }
    if (track.runnable === "js") {
      const runId = ++runIdRef.current;
      setRunning(true); setResult(null);
      const safeCode = code.replaceAll("</script", "<\\/script");
      const harness = `<!doctype html><script>
        const __lines = [];
        const __fmt = (v) => {
          if (typeof v === "string") return v;
          try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; }
          catch { return String(v); }
        };
        for (const m of ["log", "info", "warn", "error", "debug"]) {
          console[m] = (...a) => __lines.push(a.map(__fmt).join(" "));
        }
        const __inputs = ${JSON.stringify(stdin.split("\n"))};
        let __inputIndex = 0;
        const input = () => __inputs[__inputIndex++] ?? "";
        const prompt = input;
        (async () => {
          let __error = "";
          try {
            await (async () => { ${safeCode} })();
          } catch (err) {
            __error = String(err && err.message ? err.message : err);
          }
          parent.postMessage({
            edrakxRunId: ${runId},
            stdout: __lines.join("\\n"),
            stderr: __error,
          }, "*");
        })();
      <\/script>`;
      setRunDoc(harness);
      window.setTimeout(() => {
        if (runIdRef.current === runId) {
          setRunning((still) => {
            if (still) {
              setResult({
                stdout: "", ok: false,
                stderr: "الكود خد أكتر من ٥ ثواني ولسه ما خلّصش — غالبًا حلقة لا نهائية. راجع شرط توقف الحلقة.",
                meta: "توقف تلقائي بعد ٥ ثوانٍ",
              });
              setRunDoc("");
            }
            return false;
          });
        }
      }, 5000);
      return;
    }
    if (kind === "external") {
      if (!token) {
        setError("تشغيل اللغات دي بيتم في بيئة خارجية، فمحتاج تسجل دخولك الأول. JavaScript وHTML بيشتغلوا هنا من غير حساب.");
        requireAuth({ tab: "code" });
        return;
      }
      setRunning(true); setResult(null);
      runExternal.mutate();
      return;
    }
    setResult({
      stdout: "", ok: false,
      stderr: `لغة ${track.name} محتاجة بيئة تشغيلها الرسمية، وهي مش متصلة بالمنصة دلوقتي، فمش هنعرض نتيجة وهمية. انسخ الكود أو نزّله وشغّله في بيئة ${track.name}، أو اسأل مدرس البرمجة يشرحه ويصححه.`,
      meta: "التشغيل غير متاح لهذه اللغة داخل المنصة",
    });
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("اتنسخ الكود. الصقه في أي محرر أو بيئة تشغيل.");
    } catch {
      setError("المتصفح منع النسخ التلقائي. حدّد الكود وانسخه يدويًا.");
    }
  };

  const downloadCode = () => {
    const ext = track.ext ?? "txt";
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `ma3refa-${track.key}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`نزل ملف ma3refa-${track.key}.${ext} على جهازك.`);
  };

  const popular = ["python", "javascript", "html", "css", "cpp", "java", "sql", "php"];

  return (
    <div ref={rootRef} id="code-playground" className="card scroll-mt-24 p-4">
      <h2 className="grad-title flex items-center gap-2 text-lg font-black">
        <Icon name="terminal" size={22} className="text-[var(--accent-strong)]" />
        مكان تجربة الأكواد — اكتب وشغّل وشوف النتيجة
      </h2>
      <p className="mt-1 text-sm leading-7 text-[var(--dim)]">
        اختر لغة من {arNum(CODE_TRACKS.length)} لغة وتقنية، عدّل الكود، واضغط
        «شغّل الكود». اللي بيشتغل في المتصفح أو في بيئة خارجية متصلة هتظهر
        نتيجته الحقيقية هنا، واللي محتاج بيئته الرسمية هنقولك بصراحة.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="لغات سريعة">
        {popular.map((key) => {
          const t = CODE_TRACKS.find((x) => x.key === key);
          if (!t) return null;
          return (
            <button key={key} type="button" aria-pressed={trackKey === key}
              onClick={() => selectTrack(key)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold ${trackKey === key ? "btn-grad" : "chip"}`}>
              {t.name}
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-sm font-bold" htmlFor="playground-lang">كل اللغات</label>
          <select id="playground-lang" value={trackKey}
            onChange={(e) => selectTrack(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold">
            {cats.map(([cat, tracks]) => (
              <optgroup key={cat} label={cat}>
                {tracks.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name}{runnableKind(t) ? " — بيشتغل هنا" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm font-bold" htmlFor="playground-example">مثال جاهز من دروس {track.name}</label>
          <select id="playground-example" defaultValue="starter"
            onChange={(e) => {
              const ex = EXAMPLES.find((x) => x.id === e.target.value);
              if (ex) { setCode(ex.pick(track)); setResult(null); setPreview(""); }
            }}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 font-bold">
            {EXAMPLES.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.label}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold" role="status">
        {kind === "browser" && (
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-[var(--good)]">
            <Icon name="check" size={16} /> {track.name} بتتنفذ هنا في متصفحك فورًا
          </span>
        )}
        {kind === "external" && (
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-[var(--accent-strong)]">
            <Icon name="cloud" size={16} /> {track.name} بتتنفذ في بيئة Paiza.IO الخارجية المعزولة
          </span>
        )}
        {kind === null && (
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-[var(--dim)]">
            <Icon name="alert" size={16} /> {track.name}: شرح وأمثلة هنا، والتشغيل محتاج بيئتها الرسمية
          </span>
        )}
        <span className="text-[var(--dim)]">{track.use}</span>
      </p>
      {kind === "external" && (
        <p className="mt-1 text-xs leading-6 text-[var(--dim)]">
          عند التشغيل بيتبعت الكود والإدخال لخدمة Paiza.IO لتنفيذه ورجوع النتيجة.
          ما تكتبش في الكود بيانات شخصية أو كلمات سر.
        </p>
      )}

      <label className="mt-3 block text-sm font-bold" htmlFor="playground-code">
        كود {track.name} — عدّل فيه براحتك
      </label>
      <textarea {...FIELDS.runCode.code} id="playground-code" dir="ltr" rows={10} value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            const el = e.currentTarget;
            const start = el.selectionStart;
            const next = `${code.slice(0, start)}  ${code.slice(el.selectionEnd)}`;
            setCode(next);
            requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2));
          }
        }}
        className="mt-1 text-left font-mono text-sm leading-6" spellCheck={false}
        aria-describedby="playground-code-hint" />
      <p id="playground-code-hint" className="mt-1 text-xs text-[var(--dim)]">
        {arNum(code.split("\n").length)} سطر — كودك بيتحفظ في متصفحك لكل لغة.
        {track.key === "javascript" && " استخدم console.log للطباعة وinput() لقراءة الإدخال تحت."}
        {track.key === "python" && " استخدم print للطباعة وinput() لقراءة الإدخال تحت."}
      </p>

      {(kind === "external" || track.runnable === "js") && (
        <div className="mt-3">
          <label className="text-sm font-bold" htmlFor="playground-stdin">
            إدخال البرنامج (stdin) — سطر لكل input
          </label>
          <textarea {...FIELDS.runCode.stdin} id="playground-stdin" rows={2} value={stdin}
            onChange={(e) => setStdin(e.target.value)} dir="auto"
            placeholder="اكتب القيم اللي البرنامج هيقراها" />
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={run} disabled={running}
          className="btn-grad flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-lg font-black disabled:opacity-60">
          <Icon name="play" size={20} />
          {running ? "الكود بيشتغل…" : "شغّل الكود"}
        </button>
        <button type="button" onClick={copyCode} className="chip flex items-center gap-1.5 rounded-2xl px-4 py-3 font-bold"
          aria-label="نسخ الكود">
          <Icon name="copy" size={17} /> نسخ
        </button>
        <button type="button" onClick={downloadCode} className="chip flex items-center gap-1.5 rounded-2xl px-4 py-3 font-bold"
          aria-label={`تنزيل الكود كملف ${track.ext ?? "txt"}`}>
          <Icon name="download" size={17} /> تنزيل .{track.ext ?? "txt"}
        </button>
        <button type="button" className="chip flex items-center gap-1.5 rounded-2xl px-4 py-3 font-bold"
          aria-label="إرجاع مثال البداية"
          onClick={() => { setCode(STARTERS[track.key] ?? track.hello); setResult(null); setPreview(""); }}>
          <Icon name="reset" size={17} /> مثال البداية
        </button>
        {onAskTutor && (
          <button type="button" className="chip flex items-center gap-1.5 rounded-2xl px-4 py-3 font-bold"
            aria-label="اسأل مدرس البرمجة عن الكود"
            onClick={() => onAskTutor(
              `اشرح لي كود ${track.name} ده سطرًا بسطر، وقول لي نتيجته المتوقعة وأي خطأ فيه:\n\n${code}`)}>
            <Icon name="bot" size={17} /> اسأل المدرس
          </button>
        )}
      </div>

      <ErrorNote message={error} />
      {notice && <p className="mt-2 text-sm font-bold text-[var(--good)]" role="status">{notice}</p>}

      <div className="mt-4" aria-live="polite">
        <h3 className="flex items-center gap-2 font-black">
          <Icon name="terminal" size={18} className="text-[var(--accent-strong)]" /> نتيجة التشغيل
        </h3>
        {running && (
          <p className="mt-2 rounded-xl bg-[var(--navy)] p-4 font-mono text-sm text-[var(--code-text)]" role="status">
            بيشتغل دلوقتي…
          </p>
        )}
        {!running && !result && !preview && (
          <p className="mt-2 rounded-xl bg-[var(--surface2)] p-4 text-sm text-[var(--dim)]">
            لسه ما شغّلتش حاجة. اضغط «شغّل الكود» والنتيجة أو الخطأ هيظهروا هنا.
          </p>
        )}
        {result && (
          <div className="mt-2 overflow-hidden rounded-xl bg-[var(--navy)] text-[var(--code-text)]">
            <p className={`flex items-center gap-2 px-4 py-2 text-xs font-black ${result.ok ? "text-[var(--code-good)]" : "text-[var(--code-bad)]"}`}>
              <Icon name={result.ok ? "check" : "alert"} size={15} />
              {result.ok ? "اشتغل بنجاح" : "فيه خطأ أو التشغيل غير متاح"} — {result.meta}
            </p>
            {result.stdout && (
              <pre dir="auto" className="whitespace-pre-wrap px-4 pb-3 font-mono text-sm leading-6"
                aria-label="مخرجات الكود">{result.stdout}</pre>
            )}
            {result.stderr && (
              <pre dir="auto" className="whitespace-pre-wrap px-4 pb-3 font-mono text-sm leading-6 text-[var(--code-bad)]"
                aria-label="أخطاء الكود">{result.stderr}</pre>
            )}
            {!result.stdout && !result.stderr && (
              <p className="px-4 pb-3 text-sm">(مفيش مخرجات مطبوعة — استخدم أمر الطباعة في لغتك)</p>
            )}
          </div>
        )}
        {preview && (
          <iframe title={`معاينة نتيجة كود ${track.name}`} sandbox="allow-scripts"
            srcDoc={preview}
            className="mt-3 h-72 w-full rounded-xl border border-[var(--border)] bg-white" />
        )}
      </div>

      {runDoc && (
        <iframe title="بيئة تشغيل JavaScript المعزولة" sandbox="allow-scripts"
          srcDoc={runDoc} className="hidden" aria-hidden />
      )}
    </div>
  );
}
