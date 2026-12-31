/* رسوم الأسئلة المعتمدة على شكل/خريطة/رسم بياني.
   كل رسم مرسوم SVG من معطيات السؤال والحل النموذجي نفسه (الأطوال والزوايا
   والعلاقات المذكورة فيهما)، وليس صورة من ورقة الامتحان؛ لذلك قد لا يكون
   بمقياس رسم، لكنه يحمل كل البيانات اللازمة للحل. */

import { Fragment, useId } from "react";
import { Icon } from "./icons";
import map1 from "./assets/maps/social-1.webp";
import map2 from "./assets/maps/social-2.webp";
import map3 from "./assets/maps/social-3.webp";
import map4 from "./assets/maps/social-4.webp";
import map5 from "./assets/maps/social-5.webp";
import map6 from "./assets/maps/social-6.webp";
import map7 from "./assets/maps/social-7.webp";
import map8 from "./assets/maps/social-8.webp";
import map9 from "./assets/maps/social-9.webp";
import map10 from "./assets/maps/social-10.webp";
import map11 from "./assets/maps/social-11.webp";
import map12 from "./assets/maps/social-12.webp";
import map13 from "./assets/maps/social-13.webp";
import map141 from "./assets/maps/social-14-1.webp";
import map142 from "./assets/maps/social-14-2.webp";
import map143 from "./assets/maps/social-14-3.webp";
import map15 from "./assets/maps/social-15.webp";
import map16Am from "./assets/maps/social-16-americas.webp";
import map16Au from "./assets/maps/social-16-australia.webp";
import map17 from "./assets/maps/social-17.webp";
import map18 from "./assets/maps/social-18.webp";

type Pt = [number, number];
type Seg = [string, string, string?, boolean?];

interface GeoSpec {
  pts: Record<string, Pt>;
  segs: Seg[];
  polys?: string[][];
  right?: [string, string, string][];
  angles?: [string, string, number, number][];
  texts?: [number, number, string][];
  desc?: string;
}

const INK = "var(--text)";
const ACC = "var(--accent)";
const ACC2 = "var(--accent2)";

function Frame({ children, desc, en, note }: { children: React.ReactNode; desc?: string; en?: boolean; note?: string }) {
  return (
    <figure className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface2)]/50 px-3 py-3">
      {children}
      <figcaption className="mt-2 text-xs font-semibold leading-6 text-[var(--dim)]">
        {desc ? <span className="block text-[var(--text)]">{desc}</span> : null}
        {note ?? (en
          ? "Figure redrawn from the data in the question and its model solution (not necessarily to scale)."
          : "الشكل مرسوم من معطيات السؤال وحلّه النموذجي — مش شرط يكون بمقياس رسم، لكن كل الأطوال والزوايا اللازمة للحل مكتوبة عليه.")}
      </figcaption>
    </figure>
  );
}

function Svg({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 360 240" className="mx-auto w-full max-w-[430px]" role="img" aria-label={label} style={{ direction: "ltr" }}>
      {children}
    </svg>
  );
}

function T({ x, y, children, size = 14, anchor = "middle", color = INK, weight = 800 }:
  { x: number; y: number; children: string; size?: number; anchor?: string; color?: string; weight?: number }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor as "middle"}
      style={{ fontFamily: "inherit" }}>{children}</text>
  );
}

function Geo({ spec, en }: { spec: GeoSpec; en?: boolean }) {
  const P = (n: string): Pt => spec.pts[n] ?? [0, 0];
  return (
    <Frame desc={spec.desc} en={en}>
      <Svg label={spec.desc ?? "رسم توضيحي للسؤال"}>
        {(spec.polys ?? []).map((poly, i) => (
          <polygon key={i} points={poly.map((n) => P(n).join(",")).join(" ")}
            fill={ACC2} fillOpacity={0.13} stroke="none" />
        ))}
        {spec.segs.map(([a, b, label, dashed], i) => {
          const [x1, y1] = P(a); const [x2, y2] = P(b);
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          const dx = x2 - x1, dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const ox = (-dy / len) * 13, oy = (dx / len) * 13;
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ACC} strokeWidth={2.4}
                strokeDasharray={dashed ? "6 5" : undefined} strokeLinecap="round" />
              {label ? <T x={mx + ox} y={my + oy + 4} size={13} color={INK}>{label}</T> : null}
            </g>
          );
        })}
        {(spec.right ?? []).map(([v, a, b], i) => {
          const [vx, vy] = P(v); const [ax, ay] = P(a); const [bx, by] = P(b);
          const ua = [ax - vx, ay - vy]; const ub = [bx - vx, by - vy];
          const la = Math.hypot(ua[0] ?? 0, ua[1] ?? 0) || 1;
          const lb = Math.hypot(ub[0] ?? 0, ub[1] ?? 0) || 1;
          const s = 15;
          const p1: Pt = [vx + ((ua[0] ?? 0) / la) * s, vy + ((ua[1] ?? 0) / la) * s];
          const p2: Pt = [vx + ((ub[0] ?? 0) / lb) * s, vy + ((ub[1] ?? 0) / lb) * s];
          const pc: Pt = [p1[0] + p2[0] - vx, p1[1] + p2[1] - vy];
          return <polyline key={i} points={`${p1.join(",")} ${pc.join(",")} ${p2.join(",")}`}
            fill="none" stroke={INK} strokeWidth={1.6} />;
        })}
        {(spec.angles ?? []).map(([v, label, dx, dy], i) => {
          const [vx, vy] = P(v);
          return <T key={i} x={vx + dx} y={vy + dy} size={13} color={ACC}>{label}</T>;
        })}
        {Object.entries(spec.pts).map(([n, [x, y]]) => (
          <g key={n}>
            <circle cx={x} cy={y} r={3.2} fill={INK} />
            <T x={x} y={y - 9} size={15}>{n}</T>
          </g>
        ))}
        {(spec.texts ?? []).map(([x, y, s], i) => <T key={i} x={x} y={y} size={13}>{s}</T>)}
      </Svg>
    </Frame>
  );
}

/* ---------- منحنيات ومحاور ---------- */

function Axes({ x0 = 45, y0 = 205, x1 = 335, y1 = 25 }:
  { x0?: number; y0?: number; x1?: number; y1?: number }) {
  return (
    <g stroke={INK} strokeWidth={1.8}>
      <line x1={x0} y1={y0} x2={x1} y2={y0} />
      <line x1={x0} y1={y0} x2={x0} y2={y1} />
      <path d={`M ${x1} ${y0} l -9 -4 v 8 z`} fill={INK} />
      <path d={`M ${x0} ${y1} l -4 9 h 8 z`} fill={INK} />
    </g>
  );
}

/* محاور فارغة لرسم الدالة بنفسك (السؤال نفسه يطلب التمثيل البياني) */
function BlankAxes({ en, desc }: { en?: boolean; desc?: string }) {
  const grid = [];
  for (let i = 0; i <= 10; i++) {
    grid.push(<line key={`v${i}`} x1={55 + i * 27} y1={20} x2={55 + i * 27} y2={215} stroke="var(--border)" strokeWidth={1} />);
    grid.push(<line key={`h${i}`} x1={55} y1={20 + i * 19.5} x2={325} y2={20 + i * 19.5} stroke="var(--border)" strokeWidth={1} />);
  }
  return (
    <Frame en={en} desc={desc ?? (en
      ? "Blank axes for your own graph: plot the table of values, mark the vertex and the axis of symmetry."
      : "محاور جاهزة ترسم عليها بنفسك: اعمل جدول القيم، وعيّن رأس المنحنى ومحور التماثل على الرسم.")}>
      <Svg label="محاور رسم بياني فارغة">
        {grid}
        <line x1={55} y1={215} x2={335} y2={215} stroke={INK} strokeWidth={2} />
        <line x1={190} y1={215} x2={190} y2={15} stroke={INK} strokeWidth={2} />
        <T x={338} y={219}>x</T>
        <T x={190} y={12}>y</T>
        <T x={182} y={230} size={12}>O</T>
      </Svg>
    </Frame>
  );
}

/* منحنى قطع مكافئ رأسه (h,k) — لأسئلة قراءة المنحنى */
function VertexCurve({ h, k, en }: { h: number; k: number; en?: boolean }) {
  const ox = 70, oy = 205, sx = 34, sy = 17;
  const X = (x: number) => ox + x * sx;
  const Y = (y: number) => oy - y * sy;
  let d = "";
  for (let x = h - 2.6; x <= h + 2.61; x += 0.2) {
    const y = (x - h) ** 2 + k;
    d += `${d ? "L" : "M"} ${X(x).toFixed(1)} ${Y(y).toFixed(1)} `;
  }
  return (
    <Frame en={en} desc={en
      ? `The curve is a parabola opening upwards; its vertex is the marked point (${h}, ${k}).`
      : `المنحنى قطع مكافئ فتحته لأعلى، ورأسه هي النقطة المعلّمة (${h} ، ${k}).`}>
      <Svg label="منحنى قطع مكافئ">
        <Axes x0={ox} y0={oy} />
        {[0, 1, 2, 3, 4, 5, 6].map((v) => (
          <g key={v}>
            <line x1={X(v)} y1={oy} x2={X(v)} y2={oy + 5} stroke={INK} />
            <T x={X(v)} y={oy + 20} size={12}>{String(v)}</T>
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10].map((v) => (
          <g key={v}>
            <line x1={ox - 5} y1={Y(v)} x2={ox} y2={Y(v)} stroke={INK} />
            <T x={ox - 14} y={Y(v) + 4} size={12}>{String(v)}</T>
          </g>
        ))}
        <path d={d} fill="none" stroke={ACC} strokeWidth={3} strokeLinecap="round" />
        <line x1={X(h)} y1={Y(k)} x2={X(h)} y2={oy} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.6} />
        <line x1={ox} y1={Y(k)} x2={X(h)} y2={Y(k)} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.6} />
        <circle cx={X(h)} cy={Y(k)} r={5} fill={ACC} />
        <T x={X(h) + 34} y={Y(k) - 8} size={14} color={ACC}>{`(${h}, ${k})`}</T>
        <T x={338} y={209}>x</T><T x={70} y={16}>y</T>
      </Svg>
    </Frame>
  );
}

/* منحنى يقطع محور x عند أصفاره */
function ZerosCurve({ roots, en }: { roots: number[]; en?: boolean }) {
  const ox = 180, oy = 150, sx = 42;
  const X = (x: number) => ox + x * sx;
  const f = (x: number) => roots.reduce((p, r) => p * (x - r), 1);
  let d = "";
  for (let x = -3.1; x <= 2.3; x += 0.1) {
    const y = oy - f(x) * 7;
    if (y < 12 || y > 232) { d += ""; continue; }
    d += `${d && !d.endsWith(" ") ? " " : ""}${d.includes("M") && d.trim().length > 1 ? "L" : "M"} ${X(x).toFixed(1)} ${y.toFixed(1)} `;
  }
  return (
    <Frame en={en} desc={en
      ? "The graph crosses the x-axis at the marked tick values; read them off the axis."
      : "المنحنى بيقطع محور x عند القيم المعلّمة على المحور؛ اقرأها من الرسم."}>
      <Svg label="منحنى دالة يقطع محور السينات">
        <line x1={25} y1={oy} x2={340} y2={oy} stroke={INK} strokeWidth={2} />
        <line x1={ox} y1={228} x2={ox} y2={18} stroke={INK} strokeWidth={2} />
        {[-3, -2, -1, 0, 1, 2].map((v) => (
          <g key={v}>
            <line x1={X(v)} y1={oy - 5} x2={X(v)} y2={oy + 5} stroke={INK} strokeWidth={1.6} />
            <T x={X(v)} y={oy + 22} size={13}>{String(v)}</T>
          </g>
        ))}
        <path d={d} fill="none" stroke={ACC} strokeWidth={3} strokeLinecap="round" />
        {roots.map((r) => <circle key={r} cx={X(r)} cy={oy} r={5} fill={ACC} />)}
        <T x={342} y={oy - 8}>x</T><T x={ox + 14} y={24}>y</T>
      </Svg>
    </Frame>
  );
}

/* مستقيم بميل من مثلث الارتفاع والامتداد */
function SlopeLine({ rise, run, en }: { rise: number; run: number; en?: boolean }) {
  const x0 = 55, y0 = 200, x1 = 315, y1 = y0 - (rise / run) * (x1 - x0);
  return (
    <Frame en={en} desc={en
      ? `Line ℓ passes through the origin; the dashed triangle under it has vertical side ${rise} and horizontal side ${run}.`
      : `المستقيم ℓ مار بنقطة الأصل، والمثلث المنقّط تحته ضلعه الرأسي ${rise} وضلعه الأفقي ${run}.`}>
      <Svg label="مستقيم ومثلث الميل">
        <Axes x0={x0} y0={y0} />
        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={ACC} strokeWidth={3} strokeLinecap="round" />
        <line x1={x1} y1={y1} x2={x1} y2={y0} stroke={ACC2} strokeDasharray="6 5" strokeWidth={2} />
        <line x1={x0} y1={y0} x2={x1} y2={y0} stroke={ACC2} strokeDasharray="6 5" strokeWidth={2} />
        <T x={x1 + 16} y={(y0 + y1) / 2} size={15}>{String(rise)}</T>
        <T x={(x0 + x1) / 2} y={y0 + 22} size={15}>{String(run)}</T>
        <T x={x1 - 38} y={y1 - 12} size={16} color={ACC}>ℓ</T>
        <T x={x0 - 12} y={y0 + 18} size={12}>O</T>
      </Svg>
    </Frame>
  );
}

/* مخطط ساق وأوراق */
function StemLeaf({ en }: { en?: boolean }) {
  const rows: [string, string][] = [["22", "0  4"], ["23", "1  6"], ["24", "5"], ["25", "2  8"], ["26", "3"], ["27", "0"]];
  return (
    <Frame en={en} desc={en
      ? "Stem-and-leaf diagram (key: 22 | 0 means 220). The smallest value is in the first row and the largest in the last row."
      : "مخطط ساق وأوراق (المفتاح: 22 | 0 يعني 220). أصغر قيمة في أول صف وأكبر قيمة في آخر صف."}>
      <div dir="ltr" className="mx-auto w-fit rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 font-mono text-lg font-bold">
        <div className="border-b border-[var(--border)] pb-1 text-sm">Stem | Leaves</div>
        {rows.map(([s, l]) => (
          <div key={s} className="flex gap-3 py-0.5"><span className="w-8 text-end">{s}</span><span>|</span><span>{l}</span></div>
        ))}
      </div>
    </Frame>
  );
}

/* ---------- علوم: دوائر ورسوم ---------- */

function Battery({ x, y, label }: { x: number; y: number; label?: string }) {
  return (
    <g stroke={INK} strokeWidth={2.4}>
      <line x1={x - 4} y1={y - 16} x2={x - 4} y2={y + 16} />
      <line x1={x + 5} y1={y - 9} x2={x + 5} y2={y + 9} strokeWidth={5} />
      {label ? <T x={x} y={y + 34} size={13}>{label}</T> : null}
    </g>
  );
}
function Meter({ x, y, label, sub }: { x: number; y: number; label: string; sub?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={17} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} />
      <T x={x} y={y + 6} size={16} color={ACC}>{label}</T>
      {sub ? <T x={x} y={y + 36} size={12}>{sub}</T> : null}
    </g>
  );
}
function Lamp({ x, y }: { x: number; y: number }) {
  return (
    <g stroke={ACC} strokeWidth={2.2} fill="var(--surface)">
      <circle cx={x} cy={y} r={16} />
      <path d={`M ${x - 11} ${y - 11} L ${x + 11} ${y + 11} M ${x + 11} ${y - 11} L ${x - 11} ${y + 11}`} fill="none" />
    </g>
  );
}
function ResistorBox({ x, y, label }: { x: number; y: number; label?: string }) {
  return (
    <g>
      <rect x={x - 26} y={y - 11} width={52} height={22} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} rx={3} />
      {label ? <T x={x} y={y + 5} size={13}>{label}</T> : null}
    </g>
  );
}
function SwitchOpen({ x, y, closed }: { x: number; y: number; closed?: boolean }) {
  return (
    <g stroke={INK} strokeWidth={2.4} strokeLinecap="round">
      <circle cx={x - 18} cy={y} r={3.4} fill={INK} />
      <circle cx={x + 18} cy={y} r={3.4} fill={INK} />
      <line x1={x - 18} y1={y} x2={x + 18} y2={closed ? y : y - 17} />
    </g>
  );
}
const wire = { stroke: INK, strokeWidth: 2.2, fill: "none" } as const;

/* دائرة قانون أوم: variants: correct | swapped | open | deviceX | deviceY | deviceA */
function OhmCircuit({ variant, en }: { variant: string; en?: boolean }) {
  const swapped = variant === "swapped";
  const seriesLabel = variant === "deviceX" ? "X" : variant === "deviceY" ? "Y" : variant === "deviceA" ? "A" : swapped ? "V" : "A";
  const desc = en
    ? swapped
      ? "The voltmeter (V) is connected in series in the main loop, and the ammeter (A) is connected in parallel across the fixed resistor."
      : variant === "open"
        ? "The ammeter is in series and the voltmeter is in parallel across the resistor, but there is a gap in the loop (the switch contacts do not actually close the circuit)."
        : `Device (${seriesLabel}) is connected in series in the main loop with the lamp/resistor; the other meter is in parallel across it.`
    : swapped
      ? "الفولتميتر (V) موصّل على التوالي في الدائرة الرئيسية، والأميتر (A) موصّل على التوازي بين طرفي المقاومة الثابتة."
      : variant === "open"
        ? "الأميتر موصّل على التوالي والفولتميتر على التوازي مع المقاومة، لكن في فجوة في الدائرة (المفتاح مش قافل الدائرة فعليًا)."
        : `الجهاز (${seriesLabel}) موصّل على التوالي في الدائرة الرئيسية مع المصباح/المقاومة، والجهاز التاني موصّل على التوازي معاه.`;
  return (
    <Frame en={en} desc={desc}>
      <Svg label="دائرة كهربية">
        {/* الحلقة الرئيسية */}
        <path d="M 70 190 L 70 60 L 150 60 M 185 60 L 290 60 L 290 190 L 205 190 M 155 190 L 70 190" {...wire} />
        <Battery x={180} y={190} />
        <SwitchOpen x={105} y={60} closed={variant !== "open"} />
        <ResistorBox x={290} y={125} />
        <Meter x={240} y={60} label={seriesLabel} />
        {/* فرع التوازي حول المقاومة */}
        <path d="M 290 92 L 332 92 L 332 158 L 290 158" {...wire} />
        <Meter x={332} y={125} label={swapped ? "A" : "V"} />
        <T x={105} y={42} size={12}>{en ? "switch" : "المفتاح"}</T>
        <T x={180} y={228} size={12}>{en ? "cell" : "العمود الكهربي"}</T>
      </Svg>
    </Frame>
  );
}

/* مقاومات متماثلة: توازي/توالي في دائرتين */
function ResistorsTwo({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Circuit (1): three identical resistors (3 Ω each) in parallel. Circuit (2): the same three resistors in series."
      : "الدائرة (1): ثلاث مقاومات متماثلة (كل واحدة 3 أوم) موصّلة على التوازي. الدائرة (2): نفس المقاومات الثلاث موصّلة على التوالي."}>
      <Svg label="مقاومات على التوازي والتوالي">
        <T x={90} y={28} size={15}>(1)</T>
        <path d="M 30 200 L 30 55 L 150 55 L 150 200 L 30 200" {...wire} />
        {[75, 115, 155].map((y) => (
          <g key={y}>
            <path d={`M 30 ${y} L 62 ${y} M 118 ${y} L 150 ${y}`} {...wire} />
            <ResistorBox x={90} y={y} label="3Ω" />
          </g>
        ))}
        <Battery x={90} y={200} />
        <T x={272} y={28} size={15}>(2)</T>
        <path d="M 205 200 L 205 55 L 340 55 L 340 200 L 205 200" {...wire} />
        {[85, 125, 165].map((y) => <ResistorBox key={y} x={340} y={y} label="3Ω" />)}
        <Battery x={272} y={200} />
      </Svg>
    </Frame>
  );
}

/* ثلاث مقاومات متماثلة على التوازي مع عمودين وأميتر */
function ResistorsParallelCells({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Two cells (3 V each) in series drive three identical resistors in parallel; the ammeter in the main line reads 2 A."
      : "عمودان (كل واحد 3 فولت) على التوالي يغذّيان ثلاث مقاومات متماثلة على التوازي، والأميتر في الخط الرئيسي قراءته 2 أمبير."}>
      <Svg label="مقاومات متماثلة على التوازي">
        <path d="M 60 195 L 60 55 L 300 55 L 300 195 L 60 195" {...wire} />
        {[85, 120, 155].map((y) => (
          <g key={y}>
            <path d={`M 60 ${y} L 140 ${y} M 220 ${y} L 300 ${y}`} {...wire} />
            <ResistorBox x={180} y={y} label="R" />
          </g>
        ))}
        <Meter x={105} y={55} label="A" sub="2 A" />
        <Battery x={150} y={195} label="3 V" />
        <Battery x={215} y={195} label="3 V" />
      </Svg>
    </Frame>
  );
}

/* ثلاثة أسلاك R1 R2 R3 */
function ThreeWires({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Three wires of the same metal: R₂ has the same length as R₁ but is thicker; R₃ has the same thickness as R₁ but is longer."
      : "ثلاثة أسلاك من نفس المعدن: السلك R₂ له نفس طول R₁ لكنه أسمك، والسلك R₃ له نفس سُمك R₁ لكنه أطول."}>
      <Svg label="ثلاثة أسلاك مختلفة الطول والسمك">
        <rect x={70} y={52} width={180} height={13} fill={ACC2} fillOpacity={0.55} stroke={ACC} strokeWidth={2} rx={6} />
        <T x={42} y={64} size={16}>R₁</T>
        <rect x={70} y={108} width={180} height={26} fill={ACC2} fillOpacity={0.55} stroke={ACC} strokeWidth={2} rx={10} />
        <T x={42} y={126} size={16}>R₂</T>
        <rect x={70} y={172} width={265} height={13} fill={ACC2} fillOpacity={0.55} stroke={ACC} strokeWidth={2} rx={6} />
        <T x={42} y={184} size={16}>R₃</T>
      </Svg>
    </Frame>
  );
}

/* نمو جماعة الأرانب */
function PopulationGraph({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Rabbit population size (vertical axis) against time (horizontal axis). The curve rises slowly, then steeply between X and Y, then levels off from Y to Z and stays constant after Z (stage ZO)."
      : "عدد أفراد جماعة الأرانب (المحور الرأسي) مع مرور الزمن (المحور الأفقي). المنحنى يرتفع ببطء ثم بسرعة كبيرة بين X وY، ثم يتباطأ من Y إلى Z ويثبت بعد Z (المرحلة ZO)."}>
      <Svg label="رسم بياني لنمو جماعة الأرانب">
        <Axes x0={55} y0={205} />
        <path d="M 62 198 C 120 196, 150 185, 185 120 C 205 82, 225 62, 255 56 L 330 54"
          fill="none" stroke={ACC} strokeWidth={3.2} strokeLinecap="round" />
        {([["X", 140, 190], ["Y", 205, 88], ["Z", 262, 55], ["O", 328, 54]] as [string, number, number][]).map(([n, x, y]) => (
          <g key={n}><circle cx={x} cy={y} r={4.6} fill={ACC} /><T x={x} y={y - 13} size={15} color={ACC}>{n}</T></g>
        ))}
        <line x1={55} y1={54} x2={330} y2={54} stroke={ACC2} strokeDasharray="5 5" strokeWidth={1.6} />
        <T x={338} y={209} size={13}>{en ? "time" : "الزمن"}</T>
        <T x={55} y={16} size={13}>{en ? "population" : "عدد الأرانب"}</T>
      </Svg>
    </Frame>
  );
}

/* رسم قانون أوم V-I */
function OhmGraph({ en, point }: { en?: boolean; point?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? point
        ? "Current intensity I (vertical) against potential difference V (horizontal): a straight line through the origin passing through I = 2 A at V = 8 V."
        : "Current intensity I is plotted on the vertical axis against potential difference V on the horizontal axis: a straight line through the origin."
      : point
        ? "شدة التيار I (رأسيًا) مقابل فرق الجهد V (أفقيًا): خط مستقيم مار بنقطة الأصل ويمر بنقطة شدة التيار 2 أمبير عند فرق جهد 8 فولت."
        : "شدة التيار I مرسومة على المحور الرأسي مقابل فرق الجهد V على المحور الأفقي: خط مستقيم مار بنقطة الأصل."}>
      <Svg label="رسم بياني لقانون أوم">
        <Axes x0={60} y0={205} />
        <line x1={60} y1={205} x2={300} y2={45} stroke={ACC} strokeWidth={3.2} strokeLinecap="round" />
        {point ? (
          <g>
            <circle cx={220} cy={98} r={5.4} fill={ACC} />
            <line x1={220} y1={98} x2={220} y2={205} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.6} />
            <line x1={60} y1={98} x2={220} y2={98} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.6} />
            <T x={220} y={226} size={14}>8 V</T>
            <T x={38} y={102} size={14}>2 A</T>
          </g>
        ) : null}
        <T x={338} y={209} size={15}>V</T>
        <T x={60} y={16} size={15}>I</T>
        <T x={48} y={222} size={12}>O</T>
      </Svg>
    </Frame>
  );
}

/* رسما W-Q و Q-t */
function WorkChargeGraphs({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Figure (1): work W against charge Q — the line passes through W = 20 J at Q = 2 C. Figure (2): charge Q against time t — the line passes through Q = 10 C at t = 2 s."
      : "الشكل (1): الشغل W مقابل الشحنة Q — الخط يمر بنقطة W = 20 جول عند Q = 2 كولوم. الشكل (2): الشحنة Q مقابل الزمن t — الخط يمر بنقطة Q = 10 كولوم عند t = 2 ثانية."}>
      <Svg label="رسمان بيانيان للشغل والشحنة والزمن">
        <T x={92} y={24} size={14}>(1)</T>
        <Axes x0={45} y0={200} x1={165} y1={40} />
        <line x1={45} y1={200} x2={150} y2={62} stroke={ACC} strokeWidth={3} />
        <circle cx={118} cy={104} r={5} fill={ACC} />
        <T x={118} y={222} size={12}>Q = 2 C</T>
        <T x={30} y={100} size={12}>20 J</T>
        <T x={168} y={204} size={14}>Q</T><T x={45} y={32} size={14}>W</T>
        <T x={268} y={24} size={14}>(2)</T>
        <Axes x0={215} y0={200} x1={335} y1={40} />
        <line x1={215} y1={200} x2={322} y2={70} stroke={ACC} strokeWidth={3} />
        <circle cx={282} cy={118} r={5} fill={ACC} />
        <T x={282} y={222} size={12}>t = 2 s</T>
        <T x={198} y={114} size={12}>10 C</T>
        <T x={338} y={204} size={14}>t</T><T x={215} y={32} size={14}>Q</T>
      </Svg>
    </Frame>
  );
}

/* سلك بين قطبي مغناطيس */
function MotorWire({ en, reversed }: { en?: boolean; reversed?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? `A straight wire rests on two copper rails between the N and S poles of a magnet, connected to a cell${reversed ? " with its connections reversed" : ""} and a switch.`
      : `سلك مستقيم موضوع على قضيبين من النحاس بين قطبي مغناطيس (N وS)، ومتصل بعمود كهربي${reversed ? " معكوس التوصيل" : ""} ومفتاح.`}>
      <Svg label="سلك بين قطبي مغناطيس">
        <rect x={55} y={70} width={58} height={80} fill="#dc3545" fillOpacity={0.75} rx={6} />
        <rect x={247} y={70} width={58} height={80} fill="#2563eb" fillOpacity={0.75} rx={6} />
        <T x={84} y={116} size={24} color="#fff">N</T>
        <T x={276} y={116} size={24} color="#fff">S</T>
        {[0, 1, 2].map((i) => (
          <g key={i} stroke={ACC2} strokeWidth={2}>
            <line x1={125} y1={88 + i * 24} x2={232} y2={88 + i * 24} />
            <path d={`M 232 ${88 + i * 24} l -9 -4 v 8 z`} fill={ACC2} stroke="none" />
          </g>
        ))}
        <line x1={95} y1={168} x2={265} y2={168} stroke="#b54b00" strokeWidth={5} strokeLinecap="round" />
        <line x1={95} y1={186} x2={265} y2={186} stroke="#b54b00" strokeWidth={5} strokeLinecap="round" />
        <line x1={180} y1={150} x2={180} y2={198} stroke={INK} strokeWidth={5} strokeLinecap="round" />
        <path d="M 95 177 L 45 177 L 45 222 L 140 222 M 220 222 L 315 222 L 315 177 L 265 177" {...wire} />
        <Battery x={180} y={222} label={reversed ? "+ −" : "− +"} />
        <SwitchOpen x={278} y={222} />
      </Svg>
    </Frame>
  );
}

/* مغناطيس كهربي: ملف ومسمار ودبابيس */
function Electromagnet({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A coil of wire wound around an iron nail, connected to a cell; paper clips are attracted to the end of the nail."
      : "ملف من السلك ملفوف حول مسمار حديدي ومتصل بعمود كهربي، ودبابيس الورق منجذبة إلى طرف المسمار."}>
      <Svg label="مغناطيس كهربي ودبابيس ورق">
        <rect x={70} y={88} width={190} height={17} fill="#94a3b8" rx={4} />
        <path d="M 260 88 L 292 96.5 L 260 105 Z" fill="#94a3b8" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <ellipse key={i} cx={95 + i * 20} cy={96} rx={8} ry={27} fill="none" stroke="#b54b00" strokeWidth={3.4} />
        ))}
        <path d="M 88 122 L 88 200 L 150 200 M 215 200 L 280 200 L 280 122" {...wire} />
        <Battery x={182} y={200} />
        {[[306, 78], [318, 102], [304, 126], [322, 82], [320, 124]].map(([x, y], i) => (
          <g key={i} transform={`rotate(${i * 37} ${x} ${y})`}>
            <rect x={(x ?? 0) - 5} y={(y ?? 0) - 14} width={10} height={28} rx={5} fill="none" stroke={ACC} strokeWidth={2.4} />
          </g>
        ))}
        <T x={312} y={162} size={12}>{en ? "paper clips" : "دبابيس ورق"}</T>
      </Svg>
    </Frame>
  );
}

/* كروموسوم: حمض نووي ملتف حول بروتينات */
function Chromosome({ en, cell }: { en?: boolean; cell?: boolean }) {
  const balls = [];
  for (let i = 0; i < 7; i++) {
    balls.push(<circle key={`a${i}`} cx={128 + i * 17} cy={62 + i * 16} r={13} fill={ACC2} fillOpacity={0.5} stroke={ACC} strokeWidth={1.8} />);
    balls.push(<circle key={`b${i}`} cx={232 - i * 17} cy={62 + i * 16} r={13} fill={ACC2} fillOpacity={0.5} stroke={ACC} strokeWidth={1.8} />);
  }
  return (
    <Frame en={en} desc={en
      ? cell
        ? "A living cell: inside its nucleus there are thread-like chromosomes, each made of a long coiled strand wrapped around protein balls."
        : "A chromosome: a very long coiled strand (the nucleic acid) wrapped around balls of protein, forming two arms joined in the middle."
      : cell
        ? "خلية حية: داخل نواتها تراكيب خيطية (الكروموسومات)، كل واحد منها خيط طويل ملتف حول كرات من البروتين."
        : "كروموسوم: خيط طويل جدًا ملتف (الحمض النووي) حول كرات من البروتين، مكوّنًا ذراعين متصلين في المنتصف."}>
      <Svg label="رسم كروموسوم">
        {cell ? (
          <g>
            <ellipse cx={180} cy={120} rx={150} ry={98} fill={ACC2} fillOpacity={0.08} stroke={ACC} strokeWidth={2.4} />
            <circle cx={180} cy={120} r={62} fill="var(--surface)" stroke={ACC} strokeWidth={2} strokeDasharray="6 4" />
            <T x={180} y={36} size={13}>{en ? "cell" : "الخلية"}</T>
            <T x={252} y={196} size={13}>{en ? "nucleus" : "النواة"}</T>
          </g>
        ) : null}
        <path d="M 118 48 C 150 95, 210 145, 242 192" fill="none" stroke={ACC} strokeWidth={4} strokeLinecap="round" />
        <path d="M 242 48 C 210 95, 150 145, 118 192" fill="none" stroke={ACC} strokeWidth={4} strokeLinecap="round" />
        {balls}
        <circle cx={180} cy={120} r={9} fill={INK} />
      </Svg>
    </Frame>
  );
}

/* مروحة/مولد ومصباح LED */
function FanGenerator({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A fan attached to a coil that can rotate between the poles of a magnet; the coil is connected to an LED lamp."
      : "مروحة متصلة بملف قابل للدوران بين قطبي مغناطيس، والملف متصل بمصباح LED."}>
      <Svg label="مروحة ومولد كهربي ومصباح">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx={95} cy={62} rx={17} ry={40} fill={ACC2} fillOpacity={0.45} stroke={ACC} strokeWidth={2}
            transform={`rotate(${a} 95 105)`} />
        ))}
        <circle cx={95} cy={105} r={11} fill={INK} />
        <path d="M 128 88 A 52 52 0 0 1 150 128" fill="none" stroke={ACC} strokeWidth={2.6} />
        <path d="M 150 128 l -12 -2 l 6 10 z" fill={ACC} />
        <rect x={185} y={55} width={34} height={100} fill="#dc3545" fillOpacity={0.75} rx={5} />
        <rect x={262} y={55} width={34} height={100} fill="#2563eb" fillOpacity={0.75} rx={5} />
        <T x={202} y={110} size={19} color="#fff">N</T>
        <T x={279} y={110} size={19} color="#fff">S</T>
        <rect x={228} y={72} width={26} height={66} fill="none" stroke="#b54b00" strokeWidth={4} rx={4} />
        <path d="M 106 105 L 228 105 M 241 138 L 241 205 L 150 205" {...wire} />
        <Lamp x={120} y={205} />
        <path d="M 104 205 L 60 205 L 60 150" {...wire} />
        <T x={120} y={238} size={12}>LED</T>
      </Svg>
    </Frame>
  );
}

/* مربع بانيت */
function Punnett({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Punnett square for the cross: the heterozygous axial-flowered parent (Aa) gives gametes A and a; the terminal-flowered parent (aa) gives gametes a and a. Fill in the four boxes."
      : "مربع بانيت للتهجين: النبات الهجين ذو الأزهار الإبطية (Aa) يعطي جاميتات A وa، والنبات ذو الأزهار الطرفية (aa) يعطي جاميتات a وa. املأ المربعات الأربعة."}>
      <div dir="ltr" className="mx-auto grid w-fit grid-cols-3 text-center text-lg font-black">
        <div className="p-3" /><div className="p-3">A</div><div className="p-3">a</div>
        <div className="p-3">a</div>
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">؟</div>
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">؟</div>
        <div className="p-3">a</div>
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">؟</div>
        <div className="border border-[var(--border)] bg-[var(--surface)] p-5">؟</div>
      </div>
    </Frame>
  );
}

/* وحدات الزمن الجيولوجي */
function GeologicTime({ en }: { en?: boolean }) {
  const rows: [string, string][] = en
    ? [["(1)", "largest unit"], ["Eras", ""], ["Periods", ""], ["(2)", "smallest unit"]]
    : [["(1)", "أكبر وحدة"], ["العصور (Eras)", ""], ["الفترات (Periods)", ""], ["(2)", "أصغر وحدة"]];
  return (
    <Frame en={en} desc={en
      ? "Geologic time is divided from the largest unit (1) down into eras, then periods, then the smallest unit (2)."
      : "الزمن الجيولوجي مقسّم من أكبر وحدة (1) إلى عصور، ثم فترات، ثم أصغر وحدة (2)."}>
      <div className="mx-auto flex w-fit flex-col items-center gap-1.5">
        {rows.map(([a, b], i) => (
          <div key={a} className="flex flex-col items-center">
            <div className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] px-5 py-2 text-center font-black"
              style={{ minWidth: 250 - i * 42 }}>
              {a}{b ? <span className="block text-xs font-bold text-[var(--dim)]">{b}</span> : null}
            </div>
            {i < rows.length - 1 ? <span aria-hidden className="text-[var(--accent)]"><Icon name="down" size={20} /></span> : null}
          </div>
        ))}
      </div>
    </Frame>
  );
}

/* جهاز احتراق الوقود */
function Combustion({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A flame burns fuel (3) under a funnel; the gases pass over paper (1) and then bubble through clear limewater (2)."
      : "لهب يحرق الوقود (3) أسفل قمع، والغازات الناتجة تمر على ورقة (1) ثم تمر في ماء جير رائق (2)."}>
      <Svg label="جهاز اختبار نواتج الاحتراق">
        <path d="M 70 120 L 150 120 L 122 168 L 98 168 Z" fill={ACC2} fillOpacity={0.25} stroke={ACC} strokeWidth={2.4} />
        <path d="M 110 168 L 110 195" stroke={ACC} strokeWidth={4} />
        <path d="M 96 218 C 92 200, 104 192, 110 178 C 117 193, 129 201, 124 218 C 118 228, 101 228, 96 218 Z"
          fill="#ff9133" stroke="#ed6a00" strokeWidth={2} />
        <T x={62} y={232} size={15}>(3)</T>
        <path d="M 122 128 C 180 105, 215 105, 252 128" {...wire} />
        <rect x={168} y={88} width={46} height={26} fill="var(--surface)" stroke={ACC} strokeWidth={2.2} rx={4} />
        <T x={191} y={80} size={15}>(1)</T>
        <path d="M 268 118 L 268 205 L 322 205 L 322 118" fill={ACC2} fillOpacity={0.18} stroke={ACC} strokeWidth={2.4} />
        <path d="M 268 160 L 322 160" stroke={ACC2} strokeWidth={2.4} />
        <path d="M 252 128 L 295 128 L 295 185" {...wire} />
        {[0, 1, 2, 3].map((i) => <circle key={i} cx={288 + (i % 2) * 14} cy={196 - i * 11} r={3.4} fill="none" stroke={ACC} strokeWidth={1.6} />)}
        <T x={295} y={232} size={15}>(2)</T>
      </Svg>
    </Frame>
  );
}

/* مكونات دائرة للرسم بالرموز */
function CircuitComponents({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "The circuit contains: a cell (A), a switch (B), a lamp, an ammeter in series, and a voltmeter in parallel across the lamp. Redraw it with standard symbols."
      : "الدائرة فيها: عمود كهربي (A)، ومفتاح (B)، ومصباح، وأميتر موصّل على التوالي، وفولتميتر موصّل على التوازي بين طرفي المصباح. أعد رسمها بالرموز العلمية."}>
      <Svg label="مكونات دائرة كهربية">
        <path d="M 60 190 L 60 65 L 300 65 L 300 190 L 60 190" {...wire} />
        <Battery x={120} y={190} label="A" />
        <SwitchOpen x={105} y={65} closed />
        <T x={105} y={45} size={14}>B</T>
        <Lamp x={215} y={65} />
        <Meter x={300} y={128} label="A" />
        <path d="M 192 65 L 192 118 L 262 118 M 238 65 L 238 118" {...wire} />
        <Meter x={215} y={118} label="V" />
      </Svg>
    </Frame>
  );
}

/* ---------- خرائط ورسوم أسئلة العلوم ---------- */

/* مربع بانيت فارغ بجاميتات السؤال نفسه — الطالب يملأ المربعات بنفسه */
function PunnettCross({ top, side, desc, en }:
  { top: string[]; side: string[]; desc: string; en?: boolean }) {
  return (
    <Frame en={en} desc={desc}>
      <div dir="ltr" className="mx-auto grid w-fit text-center text-lg font-black"
        style={{ gridTemplateColumns: `auto repeat(${top.length}, minmax(52px, auto))` }}>
        <div className="p-2 text-sm text-[var(--dim)]">{en ? "gametes" : "الجاميتات"}</div>
        {top.map((g, i) => <div key={i} className="p-2">{g}</div>)}
        {side.map((g, r) => (
          <Fragment key={r}>
            <div className="flex items-center justify-center p-2">{g}</div>
            {top.map((_, c) => (
              <div key={c}
                className="border border-[var(--border)] bg-[var(--surface)] px-3 py-4 text-[var(--dim)]">؟</div>
            ))}
          </Fragment>
        ))}
      </div>
    </Frame>
  );
}

/* طبقات صخرية رسوبية متراكبة وفيها حفريات — لأسئلة الحفريات والسجل الصخري */
function RockLayers({ en }: { en?: boolean }) {
  const layers = ["#ff9133", "#ed6a00", "#b54b00", "#913d00"];
  return (
    <Frame en={en} desc={en
      ? "Sedimentary rock layers stacked one above another, with fossils preserved inside them. Use the order of the layers and the fossils in your answer."
      : "خريطة طبقات صخرية رسوبية متراكبة فوق بعضها، وبداخلها حفريات محفوظة. استخدم ترتيب الطبقات والحفريات اللي فيها في إجابتك."}>
      <Svg label="طبقات صخرية وحفريات">
        {layers.map((c, i) => (
          <g key={i}>
            <rect x={55} y={38 + i * 44} width={250} height={44} fill={c} fillOpacity={0.32 + i * 0.14}
              stroke={ACC} strokeWidth={1.8} />
            <T x={80} y={65 + i * 44} size={13}>{en ? `layer ${i + 1}` : `طبقة ${i + 1}`}</T>
          </g>
        ))}
        {/* حفرية أمونيت (قوقعة حلزونية) */}
        <g fill="none" stroke={INK} strokeWidth={2.4}>
          <circle cx={215} cy={82} r={17} />
          <circle cx={215} cy={82} r={10} />
          <circle cx={215} cy={82} r={4} />
          <path d="M 232 82 L 248 96" />
        </g>
        {/* حفرية سمكة */}
        <g fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round">
          <path d="M 150 170 q 26 -16 52 0 q -26 16 -52 0 Z" />
          <path d="M 202 170 L 220 156 M 202 170 L 220 184" />
          <circle cx={162} cy={166} r={2.6} fill={INK} />
        </g>
        {/* حفرية ورقة نبات */}
        <g fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round">
          <path d="M 255 196 q 22 -26 8 -40 q -24 8 -20 34 q 2 8 12 6 Z" />
          <path d="M 248 194 q 6 -18 13 -32" />
        </g>
        <T x={180} y={232} size={13}>{en ? "fossils in sedimentary layers" : "حفريات داخل طبقات رسوبية"}</T>
      </Svg>
    </Frame>
  );
}

/* مثلث الاحتراق */
function FireTriangle({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "The fire triangle: combustion needs its three sides together — fuel, heat and oxygen. Removing any one side stops the fire."
      : "مثلث الاحتراق: الاحتراق محتاج أضلاعه الثلاثة معًا — الوقود والحرارة والأكسجين — وإبعاد أي ضلع منها يوقف الحريق."}>
      <Svg label="مثلث الاحتراق">
        <polygon points="180,42 78,198 282,198" fill="#ff9133" fillOpacity={0.16}
          stroke="#ed6a00" strokeWidth={3} strokeLinejoin="round" />
        <path d="M 168 152 C 162 132, 176 122, 180 104 C 186 124, 200 133, 193 152 C 187 164, 174 164, 168 152 Z"
          fill="#ff9133" stroke="#ed6a00" strokeWidth={2} />
        <T x={180} y={30} size={16}>{en ? "heat" : "الحرارة"}</T>
        <T x={62} y={222} size={16}>{en ? "fuel" : "الوقود"}</T>
        <T x={298} y={222} size={16}>{en ? "oxygen" : "الأكسجين"}</T>
      </Svg>
    </Frame>
  );
}

/* ملف قابل للدوران بين قطبي مغناطيس مع فرشتين — المحرك والمولد */
function CoilMagnet({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A coil that can rotate between the N and S poles of a magnet, touching two graphite brushes connected to the external circuit."
      : "ملف قابل للدوران بين قطبي مغناطيس (N وS)، ويلامس فرشتين من الجرافيت متصلتين بالدائرة الخارجية."}>
      <Svg label="ملف بين قطبي مغناطيس وفرشتان">
        <rect x={58} y={48} width={46} height={112} fill="#dc3545" fillOpacity={0.75} rx={6} />
        <rect x={256} y={48} width={46} height={112} fill="#2563eb" fillOpacity={0.75} rx={6} />
        <T x={81} y={112} size={24} color="#fff">N</T>
        <T x={279} y={112} size={24} color="#fff">S</T>
        {[0, 1, 2].map((i) => (
          <g key={i} stroke={ACC2} strokeWidth={2}>
            <line x1={112} y1={76 + i * 28} x2={248} y2={76 + i * 28} />
            <path d={`M 248 ${76 + i * 28} l -9 -4 v 8 z`} fill={ACC2} stroke="none" />
          </g>
        ))}
        <rect x={152} y={62} width={56} height={84} fill="none" stroke="#b54b00" strokeWidth={4.5} rx={5} />
        <line x1={180} y1={146} x2={180} y2={182} stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <path d="M 138 128 A 58 58 0 0 1 196 48" fill="none" stroke={ACC} strokeWidth={2.6} />
        <path d="M 196 48 l -13 1 l 7 10 z" fill={ACC} />
        <rect x={158} y={182} width={16} height={26} fill="#64748b" rx={3} />
        <rect x={188} y={182} width={16} height={26} fill="#64748b" rx={3} />
        <path d="M 166 208 L 166 226 L 120 226 M 196 208 L 196 226 L 244 226" {...wire} />
        <T x={180} y={238} size={12}>{en ? "graphite brushes" : "فرشتا الجرافيت"}</T>
        <T x={180} y={40} size={12}>{en ? "rotating coil" : "الملف الدوّار"}</T>
      </Svg>
    </Frame>
  );
}

/* مجال مغناطيسي حول سلك مستقيم يمر به تيار */
function WireField({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A straight wire carrying an electric current, with circular field lines around it."
      : "سلك مستقيم يمر به تيار كهربي، وحوله خطوط مجال دائرية."}>
      <Svg label="مجال مغناطيسي حول سلك مستقيم">
        {[34, 58, 82].map((r) => (
          <g key={r}>
            <circle cx={180} cy={118} r={r} fill="none" stroke={ACC2} strokeWidth={2.2} strokeDasharray="7 5" />
            <path d={`M ${180 + r} 118 l -4 -12 l 11 6 z`} fill={ACC2} />
          </g>
        ))}
        <line x1={180} y1={14} x2={180} y2={222} stroke="#b54b00" strokeWidth={6} strokeLinecap="round" />
        <path d="M 180 14 l -8 16 h 16 z" fill="#b54b00" />
        <T x={212} y={30} size={14}>{en ? "current" : "التيار"}</T>
        <T x={180} y={238} size={13}>{en ? "magnetic field around the wire" : "المجال المغناطيسي حول السلك"}</T>
      </Svg>
    </Frame>
  );
}

/* أعمدة كهربية متماثلة على التوالي أو التوازي */
function CellsConnection({ mode, count = 4, en }:
  { mode: "series" | "parallel"; count?: number; en?: boolean }) {
  const xs = Array.from({ length: count }, (_, i) => 78 + i * 68);
  return (
    <Frame en={en} desc={en
      ? `${count} identical cells connected in ${mode}.`
      : `${count} أعمدة كهربية متماثلة موصّلة على ${mode === "series" ? "التوالي" : "التوازي"}.`}>
      <Svg label="أعمدة كهربية متماثلة">
        {mode === "series" ? (
          <>
            <path d="M 40 120 L 320 120" {...wire} />
            {xs.map((x) => <Battery key={x} x={x} y={120} />)}
          </>
        ) : (
          <>
            <path d="M 40 62 L 320 62 M 40 178 L 320 178" {...wire} />
            {xs.map((x) => (
              <g key={x}>
                <path d={`M ${x} 62 L ${x} 96 M ${x} 144 L ${x} 178`} {...wire} />
                <Battery x={x} y={120} />
              </g>
            ))}
          </>
        )}
        <T x={180} y={222} size={14}>
          {en ? (mode === "series" ? "in series" : "in parallel")
            : (mode === "series" ? "التوصيل على التوالي" : "التوصيل على التوازي")}
        </T>
      </Svg>
    </Frame>
  );
}

/* مقاومات على التوالي أو التوازي مع مصدر */
function ResistorNetwork({ mode, count = 3, label = "R", source = "", en }:
  { mode: "series" | "parallel"; count?: number; label?: string; source?: string; en?: boolean }) {
  const ys = Array.from({ length: count }, (_, i) => 72 + i * 46);
  const xs = Array.from({ length: count }, (_, i) => 105 + i * 78);
  return (
    <Frame en={en} desc={en
      ? `${count} resistor(s) (${label}) connected in ${mode}${source ? ` to a ${source} source` : ""}.`
      : `${count} مقاومة (${label}) موصّلة على ${mode === "series" ? "التوالي" : "التوازي"}${source ? ` مع مصدر ${source}` : ""}.`}>
      <Svg label="مقاومات موصلة مع مصدر كهربي">
        {mode === "parallel" ? (
          <>
            <path d="M 60 200 L 60 50 L 300 50 L 300 200 L 60 200" {...wire} />
            {ys.map((y) => (
              <g key={y}>
                <path d={`M 60 ${y} L 132 ${y} M 228 ${y} L 300 ${y}`} {...wire} />
                <ResistorBox x={180} y={y} label={label} />
              </g>
            ))}
            <Battery x={180} y={200} label={source || undefined} />
          </>
        ) : (
          <>
            <path d="M 45 195 L 45 80 L 70 80 M 315 80 L 315 195 L 45 195" {...wire} />
            {xs.map((x, i) => (
              <g key={x}>
                {i > 0 ? <path d={`M ${x - 52} 80 L ${x - 26} 80`} {...wire} /> : null}
                <ResistorBox x={x} y={80} label={label} />
              </g>
            ))}
            <path d={`M ${(xs[xs.length - 1] ?? 0) + 26} 80 L 315 80`} {...wire} />
            <Battery x={180} y={195} label={source || undefined} />
          </>
        )}
      </Svg>
    </Frame>
  );
}

/* دائرة بسيطة: مصدر ومصباح أو مقاومة */
function SimpleCircuit({ lamp = true, label = "", en }:
  { lamp?: boolean; label?: string; en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? `A simple circuit: a source connected to ${lamp ? "a lamp" : "a resistor"}${label ? ` (${label})` : ""}.`
      : `دائرة كهربية بسيطة: مصدر كهربي متصل بـ${lamp ? "مصباح" : "مقاومة"}${label ? ` (${label})` : ""}.`}>
      <Svg label="دائرة كهربية بسيطة">
        <path d="M 70 195 L 70 65 L 290 65 L 290 195 L 70 195" {...wire} />
        {lamp ? <Lamp x={180} y={65} /> : <ResistorBox x={180} y={65} label={label || "R"} />}
        <Battery x={180} y={195} label={lamp ? label || undefined : undefined} />
        <T x={180} y={34} size={13}>{en ? (lamp ? "lamp" : "resistor") : (lamp ? "المصباح" : "المقاومة")}</T>
      </Svg>
    </Frame>
  );
}

/* ورقة كلوريد الكوبلت اللامائي */
function CobaltTest({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "A strip of anhydrous cobalt chloride paper (blue) held over the gas being tested."
      : "شريط من ورق كلوريد الكوبلت اللامائي (الأزرق) معرّض للغاز المراد الكشف عنه."}>
      <Svg label="ورقة كلوريد الكوبلت اللامائي">
        <path d="M 120 210 L 120 110 L 240 110 L 240 210 Z" fill={ACC2} fillOpacity={0.14}
          stroke={ACC} strokeWidth={2.4} />
        <path d="M 120 160 L 240 160" stroke={ACC2} strokeWidth={2.4} />
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M ${150 + i * 32} 150 q 8 -16 0 -30 q -8 -14 0 -28`}
            fill="none" stroke={ACC} strokeWidth={2.2} strokeLinecap="round" />
        ))}
        <rect x={138} y={52} width={84} height={34} rx={5} fill="#2563eb" fillOpacity={0.8}
          stroke="#2563eb" strokeWidth={2.2} transform="rotate(-8 180 69)" />
        <T x={180} y={36} size={13}>{en ? "cobalt chloride paper" : "ورقة كلوريد الكوبلت"}</T>
        <T x={180} y={232} size={13}>{en ? "the gas" : "الغاز"}</T>
      </Svg>
    </Frame>
  );
}

/* تراكيب متماثلة (نفس عظام الطرف الأمامي) أو متناظرة (جناحان) */
function Structures({ variant, en }: { variant: "homologous" | "analogous"; en?: boolean }) {
  if (variant === "analogous")
    return (
      <Frame en={en} desc={en
        ? "A bat wing (bones covered with skin) and a butterfly wing (a thin membrane): same function, different structure."
        : "جناح خفاش (عظام مغطاة بجلد) وجناح فراشة (غشاء رقيق): نفس الوظيفة وتركيب مختلف."}>
        <Svg label="جناح خفاش وجناح فراشة">
          <path d="M 60 90 q 40 -46 78 -8 q -18 4 -22 20 q -20 -12 -30 8 q -16 -14 -26 -20 Z"
            fill="#64748b" fillOpacity={0.55} stroke={INK} strokeWidth={2.2} />
          <path d="M 70 88 L 132 84 M 74 94 L 112 104 M 78 100 L 96 112" stroke={INK} strokeWidth={2} />
          <T x={100} y={150} size={14}>{en ? "bat wing" : "جناح الخفاش"}</T>
          <ellipse cx={238} cy={82} rx={42} ry={30} fill="#2b6194" fillOpacity={0.45} stroke="#17395e" strokeWidth={2.2}
            transform="rotate(-24 238 82)" />
          <ellipse cx={252} cy={128} rx={34} ry={24} fill="#ff9133" fillOpacity={0.5} stroke="#ed6a00" strokeWidth={2.2}
            transform="rotate(20 252 128)" />
          <line x1={212} y1={66} x2={222} y2={150} stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
          <T x={248} y={186} size={14}>{en ? "butterfly wing" : "جناح الفراشة"}</T>
        </Svg>
      </Frame>
    );
  const limb = (x: number, label: string) => (
    <g>
      <path d={`M ${x} 52 L ${x + 16} 104`} stroke="#dc3545" strokeWidth={7} strokeLinecap="round" />
      <path d={`M ${x + 16} 104 L ${x + 6} 152 M ${x + 16} 104 L ${x + 28} 150`} stroke="#2563eb" strokeWidth={5.4} strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M ${x + 8 + i * 7} 152 L ${x + 2 + i * 10} 184`} stroke="#16865c" strokeWidth={3.6} strokeLinecap="round" />
      ))}
      <T x={x + 16} y={210} size={14}>{label}</T>
    </g>
  );
  return (
    <Frame en={en} desc={en
      ? "The forelimb bones of human, whale and bat: the same basic bone pattern (same colours) with different functions."
      : "عظام الطرف الأمامي للإنسان والحوت والخفاش: نفس نمط العظام الأساسي (نفس الألوان) مع اختلاف الوظيفة."}>
      <Svg label="عظام الطرف الأمامي للإنسان والحوت والخفاش">
        {limb(52, en ? "human" : "الإنسان")}
        {limb(152, en ? "whale" : "الحوت")}
        {limb(252, en ? "bat" : "الخفاش")}
      </Svg>
    </Frame>
  );
}

/* منحنى التحلل الإشعاعي وعمر النصف */
function IsotopeDecay({ en }: { en?: boolean }) {
  return (
    <Frame en={en} desc={en
      ? "Radioactive decay curve: the amount of the isotope falls to half of its value after each half-life period."
      : "منحنى التحلل الإشعاعي: كمية العنصر المشع تقل إلى نصف قيمتها بعد كل فترة عمر نصف."}>
      <Svg label="منحنى التحلل الإشعاعي وعمر النصف">
        <Axes x0={60} y0={205} />
        <path d="M 60 48 C 120 52, 150 118, 205 152 C 255 182, 300 196, 332 200"
          fill="none" stroke={ACC} strokeWidth={3.2} strokeLinecap="round" />
        <line x1={60} y1={126} x2={158} y2={126} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.8} />
        <line x1={158} y1={126} x2={158} y2={205} stroke={ACC2} strokeDasharray="5 4" strokeWidth={1.8} />
        <circle cx={158} cy={126} r={5.4} fill={ACC} />
        <T x={38} y={52} size={13}>100%</T>
        <T x={38} y={130} size={13}>50%</T>
        <T x={158} y={228} size={13}>{en ? "half-life" : "عمر النصف"}</T>
        <T x={60} y={16} size={13}>{en ? "amount left" : "الكمية المتبقية"}</T>
        <T x={322} y={190} size={13}>{en ? "time" : "الزمن"}</T>
      </Svg>
    </Frame>
  );
}

/* ---------- أشكال هندسية من معطيات الأسئلة ---------- */

const G = {
  similarPerim: {
    pts: { A: [55, 185], B: [150, 185], C: [95, 70], D: [215, 185], E: [262, 185], F: [232, 118] },
    segs: [["A", "B", "6"], ["B", "C"], ["C", "A"], ["D", "E", "3"], ["E", "F", "5"], ["F", "D", "4"]],
    polys: [["A", "B", "C"], ["D", "E", "F"]],
    desc: "المثلثان متشابهان △ABC ∼ △DEF: أطوال أضلاع DEF هي 3 و4 و5، والضلع AB المناظر للضلع DE طوله 6.",
  } as GeoSpec,
  sin60: {
    pts: { A: [80, 190], B: [300, 190], C: [300, 55] },
    segs: [["A", "B"], ["B", "C", "20√3"], ["C", "A", "x"]],
    right: [["B", "A", "C"]],
    angles: [["A", "60°", 34, -8]],
    desc: "مثلث قائم الزاوية: إحدى زواياه الحادة 60°، والضلع المقابل لها طوله 20√3، والوتر طوله x.",
  } as GeoSpec,
  parallelTrap: {
    pts: { A: [90, 52], B: [272, 52], C: [242, 192], D: [122, 192], E: [186, 119] },
    segs: [["A", "B", "6"], ["B", "C"], ["C", "D", "4"], ["D", "A"], ["A", "E", "7.5"], ["E", "C"], ["B", "E"], ["E", "D"]],
    polys: [["A", "B", "C", "D"]],
    desc: "AB ∥ DC، والقطرين AC وBD يتقاطعان في E، وAB = 6 سم، وDC = 4 سم، وAE = 7.5 سم.",
  } as GeoSpec,
  isoscelesSinB: {
    pts: { A: [180, 42], B: [70, 195], C: [290, 195], D: [180, 195] },
    segs: [["A", "B", "13"], ["A", "C", "13"], ["B", "C", "10"], ["A", "D", "", true]],
    right: [["D", "A", "B"]],
    polys: [["A", "B", "C"]],
    desc: "مثلث متساوي الساقين: طولا الساقين 13 سم و13 سم، والقاعدة BC = 10 سم، والزاوية المطلوب جيبها هي B عند القاعدة. العمود AD منقّط.",
  } as GeoSpec,
  dilation: {
    pts: { B: [55, 125], A: [185, 42], D: [322, 68], C: [302, 195], E: [142, 70], F: [233, 92], G: [220, 172] },
    segs: [["A", "B"], ["B", "C"], ["C", "D", "6"], ["D", "A", "9"], ["E", "B"], ["B", "G"], ["G", "F", "4"], ["F", "E", "x"]],
    polys: [["A", "B", "C", "D"], ["E", "B", "G", "F"]],
    desc: "المضلع EBGF صورة المضلع ABCD بتمدد مركزه B: الضلع AD = 9 ونظيره EF = x، والضلع CD = 6 ونظيره GF = 4.",
  } as GeoSpec,
  nestedD: {
    pts: { A: [150, 42], B: [55, 195], C: [325, 195], D: [175, 195] },
    segs: [["A", "B", "12"], ["B", "D", "8"], ["D", "C", "10"], ["A", "C", "2x + 3"], ["A", "D", "x + 4"]],
    polys: [["A", "B", "C"]],
    desc: "النقطة D على BC: ‏AB = 12 سم، وBD = 8 سم، وDC = 10 سم، وAC = 2x + 3، وAD = x + 4.",
  } as GeoSpec,
  coordTri: {
    pts: { A: [150, 35], B: [150, 160], C: [55, 160] },
    segs: [["A", "B"], ["B", "C"], ["C", "A"]],
    right: [["B", "A", "C"]],
    polys: [["A", "B", "C"]],
    texts: [[150, 222, "محور y"], [300, 152, "y = 2"], [118, 42, "A(0, 8)"], [112, 182, "B(0, 2)"]],
    desc: "النقطة A(0, 8) والنقطة B(0, 2) على محور y، والنقطة C على المستقيم y = 2 يسار محور y، ومساحة المثلث ABC تساوي 12 وحدة مربعة.",
  } as GeoSpec,
  rhombus: {
    pts: { A: [95, 60], B: [185, 60], C: [150, 150], D: [60, 150], H: [240, 75], L: [320, 75], K: [290, 150], J: [210, 150] },
    segs: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["H", "L"], ["L", "K"], ["K", "J"], ["J", "H"]],
    polys: [["A", "B", "C", "D"], ["H", "L", "K", "J"]],
    angles: [["A", "x", 26, 22], ["H", "60°", 28, 24]],
    desc: "المعين ABCD يشابه المعين HLKJ: الزاوية عند A قياسها x، والزاوية المناظرة لها عند H قياسها 60°.",
  } as GeoSpec,
  bisector: {
    pts: { B: [55, 190], A: [115, 42], C: [325, 190], E: [235, 190], D: [155, 88] },
    segs: [["B", "A", "12"], ["A", "C", "x"], ["B", "C"], ["B", "E", "6"], ["E", "C", "3"], ["B", "D", "8"], ["D", "E", "4"]],
    polys: [["A", "B", "C"], ["D", "B", "E"]],
    desc: "الشعاع BC ينصف الزاوية ABD، والنقطة E على BC: ‏BA = 12، وBD = 8، وBE = 6، وEC = 3، وDE = 4، وAC = x.",
  } as GeoSpec,
  rightABC6810: {
    pts: { A: [70, 55], B: [305, 190], C: [70, 190] },
    segs: [["A", "C", "6"], ["C", "B", "8"], ["A", "B", "10"]],
    right: [["C", "A", "B"]],
    polys: [["A", "B", "C"]],
    desc: "المثلث ABC قائم الزاوية في C: ‏AC = 6 سم، وBC = 8 سم، وAB = 10 سم.",
  } as GeoSpec,
  bowtie: {
    pts: { A: [68, 50], E: [292, 50], D: [112, 192], C: [252, 192], B: [180, 121] },
    segs: [["A", "E"], ["A", "B", "x + 3"], ["B", "C", "2x − 8"], ["E", "B", "5"], ["B", "D", "3"], ["D", "C"]],
    polys: [["A", "E", "B"], ["C", "D", "B"]],
    desc: "AE ∥ DC، والمستقيمان AC وED يتقاطعان في B: ‏AB = x + 3 سم، وBC = 2x − 8 سم، وEB = 5 سم، وBD = 3 سم.",
  } as GeoSpec,
  sinTheta35: {
    pts: { A: [75, 190], B: [300, 190], C: [300, 70] },
    segs: [["A", "B", "4"], ["B", "C", "3"], ["A", "C", "5"]],
    right: [["B", "A", "C"]],
    angles: [["A", "θ", 36, -8]],
    desc: "مثلث قائم الزاوية أطوال أضلاعه 3 و4 و5، والزاوية θ عند رأس المثلث مقابلها الضلع الذي طوله 3.",
  } as GeoSpec,
  nestedXY: {
    pts: { X: [55, 120], L: [312, 45], Z: [312, 202], M: [141, 95], Y: [141, 147] },
    segs: [["X", "M", "2"], ["M", "L", "4"], ["X", "Y", "3"], ["Y", "Z", "6"], ["L", "Z"], ["M", "Y"]],
    polys: [["X", "L", "Z"], ["X", "M", "Y"]],
    desc: "النقطة M على XL والنقطة Y على XZ: ‏XM = 2 سم، وML = 4 سم، وXY = 3 سم، وYZ = 6 سم.",
  } as GeoSpec,
  def725: {
    pts: { D: [75, 60], E: [75, 195], F: [312, 195] },
    segs: [["D", "E", "7"], ["E", "F", "?"], ["D", "F", "25"]],
    right: [["E", "D", "F"]],
    polys: [["D", "E", "F"]],
    desc: "المثلث DEF قائم الزاوية في E: ‏DE = 7 سم، وDF = 25 سم (الوتر).",
  } as GeoSpec,
  adeInAbc: {
    pts: { A: [180, 35], B: [55, 205], C: [325, 205], E: [132, 103], D: [219, 82] },
    segs: [["A", "E", "6"], ["E", "B", "9"], ["A", "D", "5"], ["D", "C", "13"], ["E", "D", "7"], ["B", "C", "?"]],
    polys: [["A", "B", "C"], ["A", "D", "E"]],
    desc: "النقطة E على AB والنقطة D على AC: ‏AE = 6 سم، وEB = 9 سم، وAD = 5 سم، وDC = 13 سم، وED = 7 سم.",
  } as GeoSpec,
  tan940: {
    pts: { A: [60, 195], B: [315, 195], C: [315, 95] },
    segs: [["A", "B", "40"], ["B", "C", "9"], ["A", "C"]],
    right: [["B", "A", "C"]],
    angles: [["A", "x", 34, -8]],
    desc: "مثلث قائم الزاوية: الضلع المقابل للزاوية x طوله 9، والضلع المجاور لها طوله 40.",
  } as GeoSpec,
  acbDce: {
    pts: { A: [68, 45], B: [305, 42], C: [182, 122], D: [242, 192], E: [102, 192] },
    segs: [["A", "C", "9"], ["B", "C", "12"], ["A", "B", "?"], ["D", "C", "6"], ["E", "C", "8"], ["D", "E", "10"]],
    polys: [["A", "B", "C"], ["D", "E", "C"]],
    desc: "قياس الزاوية ACB يساوي قياس الزاوية DCE: ‏AC = 9، وBC = 12، وDC = 6، وEC = 8، وDE = 10.",
  } as GeoSpec,
  thetaXY: {
    pts: { A: [85, 42], C: [85, 195], B: [305, 195] },
    segs: [["A", "C", "y"], ["C", "B", "x"], ["A", "B", "10"]],
    right: [["C", "A", "B"]],
    angles: [["A", "θ", 24, 34]],
    desc: "مثلث قائم الزاوية في C: الوتر AB = 10، والضلع المقابل للزاوية θ هو BC = x، والضلع الآخر AC = y، ومعطى أن جا θ = 3/5.",
  } as GeoSpec,
  sinA45: {
    pts: { A: [70, 190], B: [300, 70], C: [300, 190] },
    segs: [["A", "C", "3"], ["C", "B", "4"], ["A", "B", "5"]],
    right: [["C", "A", "B"]],
    polys: [["A", "B", "C"]],
    desc: "المثلث ABC قائم الزاوية في C، أطوال أضلاعه 3 و4 و5، والضلع المقابل للزاوية A طوله 4.",
  } as GeoSpec,
  abcAde: {
    pts: { A: [180, 35], B: [55, 205], C: [325, 205], E: [112, 131], D: [242, 111] },
    segs: [["A", "E", "4.5"], ["E", "B", "3.5"], ["A", "D", "4"], ["D", "C", "5"], ["E", "D", "3"], ["B", "C", "6"]],
    polys: [["A", "B", "C"], ["A", "D", "E"]],
    desc: "النقطة E على AB والنقطة D على AC: ‏AE = 4.5 وEB = 3.5، وAD = 4 وDC = 5، وED = 3، وBC = 6.",
  } as GeoSpec,
  squares: {
    pts: { A: [55, 55], B: [175, 55], C: [175, 175], D: [55, 175], X: [225, 85], Y: [305, 85], Z: [305, 165], M: [225, 165] },
    segs: [["A", "B", "6"], ["B", "C"], ["C", "D"], ["D", "A"], ["X", "Y", "?"], ["Y", "Z"], ["Z", "M"], ["M", "X"]],
    polys: [["A", "B", "C", "D"], ["X", "Y", "Z", "M"]],
    desc: "مربعان: ABCD طول ضلعه 6 سم، وXYZM طول ضلعه مجهول، ونسبة محيط ABCD إلى محيط XYZM تساوي 3 : 2.",
  } as GeoSpec,
  sinY: {
    pts: { X: [70, 195], Y: [70, 60], Z: [300, 195] },
    segs: [["X", "Y", "3"], ["X", "Z", "4"], ["Y", "Z", "5"]],
    right: [["X", "Y", "Z"]],
    polys: [["X", "Y", "Z"]],
    desc: "مثلث قائم الزاوية في X، أطوال أضلاعه 3 و4 و5، والضلع المقابل للزاوية Y طوله 4 والوتر YZ طوله 5.",
  } as GeoSpec,
  altitudeBC: {
    pts: { A: [50, 195], C: [325, 195], B: [185, 55], D: [185, 195] },
    segs: [["A", "D", "5"], ["D", "C", "4"], ["A", "B"], ["B", "C", "?"], ["B", "D"]],
    right: [["B", "A", "C"], ["D", "B", "A"]],
    polys: [["A", "B", "C"]],
    desc: "المثلث ABC قائم الزاوية في B، وBD عمودي على AC: ‏AD = 5 سم، وDC = 4 سم، والمطلوب طول BC.",
  } as GeoSpec,
  rectangles: {
    pts: { A: [45, 60], B: [185, 60], C: [185, 165], D: [45, 165], E: [225, 85], F: [318, 85], H: [318, 165], G: [225, 165] },
    segs: [["A", "B", "12"], ["B", "C", "x"], ["C", "D"], ["D", "A"], ["E", "F", "8"], ["F", "H", "12"], ["H", "G"], ["G", "E"]],
    polys: [["A", "B", "C", "D"], ["E", "F", "H", "G"]],
    desc: "المستطيلان ABCD وEFGH متشابهان: أبعاد ABCD هي 12 وx، وأبعاد EFGH هي 8 و12 (الأضلاع المتناظرة بنفس الترتيب).",
  } as GeoSpec,
  midsegment28: {
    pts: { A: [180, 40], B: [50, 200], C: [322, 200], K: [115, 120], M: [251, 120] },
    segs: [["A", "B"], ["A", "C"], ["B", "C", "28"], ["K", "M", "?"]],
    polys: [["A", "B", "C"]],
    desc: "النقطتان K وM منتصفا ضلعي المثلث، والقطعة KM تصل بينهما، وقاعدة المثلث طولها 28 سم.",
  } as GeoSpec,
  rightB1520: {
    pts: { A: [70, 55], B: [70, 195], C: [312, 195] },
    segs: [["A", "B", "15"], ["B", "C", "20"], ["A", "C"]],
    right: [["B", "A", "C"]],
    polys: [["A", "B", "C"]],
    desc: "المثلث ABC قائم الزاوية في B: ‏AB = 15 سم، وBC = 20 سم.",
  } as GeoSpec,
  tanC512: {
    pts: { A: [70, 60], B: [70, 195], C: [312, 195] },
    segs: [["A", "B", "5"], ["B", "C", "12"], ["A", "C", "13"]],
    right: [["B", "A", "C"]],
    polys: [["A", "B", "C"]],
    desc: "مثلث قائم الزاوية في B: الضلع المقابل للزاوية C طوله 5، والضلع المجاور لها طوله 12، والوتر 13.",
  } as GeoSpec,
  parallelogramExp: {
    pts: { A: [95, 60], B: [285, 60], C: [325, 185], D: [135, 185] },
    segs: [["A", "B", "3^(x−1)"], ["B", "C"], ["C", "D", "27"], ["D", "A"]],
    polys: [["A", "B", "C", "D"]],
    desc: "ABCD متوازي أضلاع: الضلع AB = 3^(x−1)، والضلع المقابل له DC = 27.",
  } as GeoSpec,
  axy: {
    pts: { A: [180, 38], B: [55, 205], C: [325, 205], Y: [130, 105], X: [238, 105] },
    segs: [["A", "Y", "4"], ["Y", "B", "6"], ["A", "X", "5"], ["X", "C", "?"], ["Y", "X"], ["B", "C"]],
    polys: [["A", "B", "C"], ["A", "X", "Y"]],
    desc: "النقطة Y على AB والنقطة X على AC: ‏AY = 4، وYB = 6، وAX = 5 سم، وقياس الزاوية AYX يساوي قياس الزاوية C.",
  } as GeoSpec,
  xymXzl: {
    pts: { X: [52, 122], L: [315, 45], Z: [315, 205], M: [140, 96], Y: [140, 150] },
    segs: [["X", "M", "3"], ["M", "L", "6"], ["X", "Y", "4"], ["Y", "Z", "8"], ["L", "Z", "6"], ["M", "Y", "?"]],
    polys: [["X", "L", "Z"], ["X", "M", "Y"]],
    desc: "النقطة M على XL والنقطة Y على XZ: ‏XM = 3، وML = 6، وXY = 4، وYZ = 8، وLZ = 6 سم.",
  } as GeoSpec,
  trapezoid: {
    pts: { A: [112, 58], D: [250, 58], B: [45, 195], C: [318, 195] },
    segs: [["A", "B", "10"], ["A", "D", "10"], ["D", "C", "10"], ["B", "C", "22"]],
    polys: [["A", "B", "C", "D"]],
    desc: "ABCD شبه منحرف متساوي الساقين: AB = AD = DC = 10 سم، والقاعدة الكبرى BC = 22 سم.",
  } as GeoSpec,
  xyRatio: {
    pts: { A: [60, 185], B: [150, 185], C: [95, 80], D: [215, 185], E: [275, 185], F: [238, 115] },
    segs: [["A", "B", "x"], ["B", "C", "9"], ["C", "A", "6"], ["D", "E", "y"], ["E", "F", "4"], ["F", "D", "6"]],
    polys: [["A", "B", "C"], ["D", "E", "F"]],
    desc: "مثلثان متشابهان: أضلاع الأكبر x و9 و6 تناظر على الترتيب أضلاع الأصغر y و6 و4.",
  } as GeoSpec,
  parallelogramCoords: {
    pts: { A: [300, 62], B: [238, 150], C: [112, 150], D: [175, 62] },
    segs: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"]],
    polys: [["A", "B", "C", "D"]],
    angles: [["C", "؟", 34, -14]],
    texts: [[300, 40, "A(6, 2)"], [238, 178, "B(4, 0)"], [70, 222, "محور x"], [112, 30, "محور y"]],
    desc: "ABCD متوازي أضلاع على المستوى الإحداثي: A(6, 2) وB(4, 0)، والضلعان AD وBC أفقيان. المطلوب قياس الزاوية BCD.",
  } as GeoSpec,
  midsegment14: {
    pts: { A: [180, 40], B: [50, 200], C: [322, 200], K: [115, 120], M: [251, 120] },
    segs: [["A", "B"], ["A", "C"], ["B", "C", "14"], ["K", "M", "x"]],
    polys: [["A", "B", "C"]],
    desc: "القطعة الواصلة بين منتصفي ضلعي المثلث طولها x، وقاعدة المثلث الموازية لها طولها 14 سم.",
  } as GeoSpec,
  parallelogramEF: {
    pts: { A: [92, 55], B: [272, 55], C: [322, 195], D: [142, 195], E: [68, 195], F: [118, 133] },
    segs: [["A", "B"], ["B", "C", "15"], ["C", "D"], ["D", "E", "6"], ["D", "A"], ["B", "F"], ["F", "E", "7"], ["D", "F", "5"]],
    polys: [["A", "B", "C", "D"]],
    desc: "ABCD متوازي أضلاع، والنقطة E على امتداد CD، والمستقيم BE يقطع AD في F: ‏BC = 15 سم، وDF = 5 سم، وFE = 7 سم، وDE = 6 سم.",
  } as GeoSpec,
  xSimilar2: {
    pts: { A: [55, 185], B: [155, 185], C: [95, 70], D: [220, 185], E: [280, 185], F: [242, 118] },
    segs: [["A", "B", "6"], ["B", "C", "4"], ["C", "A"], ["D", "E", "3"], ["E", "F", "x"], ["F", "D"]],
    polys: [["A", "B", "C"], ["D", "E", "F"]],
    desc: "مثلثان متشابهان: ضلعان في الأكبر طولاهما 6 و4، والضلع المناظر للضلع 6 في الأصغر طوله 3، والمناظر للضلع 4 طوله x.",
  } as GeoSpec,
};

/* ---------- خرائط الدراسات: وصف دقيق لموقع الرقم ---------- */

interface MapSpec { region: string; x: number; y: number; num: string; desc: string }

/* خرائط الدراسات بأسلوب الأطلس المدرسي: تقسيم سياسي ملوّن + مظاهر سطح
   (جبال وأنهار وسهول وصحارى) + محيطات ومدارات وبوصلة ومقياس رسم وخريطة
   موقع مصغّرة في العالم. الأسماء المكتوبة أسماء دول ومحيطات ومواضع عامة،
   واسم المظهر اللي عليه الرقم مش مكتوب عشان الطالب يفتكره بنفسه. */

interface MapLabel { x: number; y: number; text: string; size?: number; color?: string; rotate?: number }
interface MapCfg {
  title: string;
  land: string[];
  islands?: string[];
  tints: { d: string; fill: string }[];
  borders: string[];
  labels: MapLabel[];
  oceans: MapLabel[];
  mountains: Pt[];
  trees?: Pt[];
  rivers: string[];
  lakes?: { cx: number; cy: number; rx: number; ry: number }[];
  desert?: { x: number; y: number; w: number; h: number };
  plateau?: { x: number; y: number; w: number; h: number };
  tropic?: { y: number; text: string };
  scale: string;
  world: "na" | "sa" | "americas" | "au";
}

const chain = (pts: Pt[], step: number): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i] ?? [0, 0]; const b = pts[i + 1] ?? [0, 0];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const last = pts[pts.length - 1];
  if (last) out.push(last);
  return out;
};

const MAPS: Record<string, MapCfg> = {
  "أمريكا الشمالية": {
    title: "أمريكا الشمالية — التقسيم السياسي ومظاهر السطح",
    land: ["M22 98 L34 78 L52 70 L64 56 L86 58 L102 46 L128 50 L148 38 L176 44 L198 34 L222 42 L232 58 L246 66 L254 52 L272 44 L292 50 L300 64 L290 78 L304 94 L294 110 L290 130 L282 148 L294 172 L281 173 L267 152 L241 159 L220 166 L216 184 L204 198 L190 216 L178 224 L172 206 L176 188 L163 171 L139 160 L117 147 L97 131 L74 117 L50 110 L30 107 Z"],
    islands: ["M292 40 L318 34 L332 48 L326 70 L308 82 L294 68 L288 52 Z", "M70 44 L92 38 L100 48 L84 56 L68 52 Z"],
    tints: [
      { d: "M16 28 L334 28 L334 104 L292 100 L268 92 L254 100 L238 92 L214 98 L150 95 L96 97 L62 101 L16 106 Z", fill: "#ffc999" },
      { d: "M62 101 L96 97 L150 95 L214 98 L238 92 L254 100 L268 92 L292 100 L306 112 L298 178 L250 166 L214 168 L186 164 L150 158 L118 148 L92 128 L70 114 Z", fill: "#aec5dc" },
      { d: "M118 148 L150 158 L186 164 L214 168 L216 184 L204 198 L190 218 L176 226 L170 204 L176 188 L162 170 L139 160 Z", fill: "#ffad66" },
      { d: "M288 30 L340 30 L340 90 L292 90 Z", fill: "#dce7f1" },
    ],
    borders: [
      "M66 100 L120 94 L214 98 L238 92 L254 100 L268 92 L292 100",
      "M118 148 L150 158 L186 164 L214 168",
    ],
    labels: [
      { x: 124, y: 66, text: "كندا", size: 14 },
      { x: 52, y: 88, text: "ألاسكا", size: 9 },
      { x: 232, y: 138, text: "الولايات المتحدة", size: 11 },
      { x: 152, y: 180, text: "المكسيك", size: 11 },
      { x: 312, y: 60, text: "جرينلاند", size: 8.5 },
      { x: 196, y: 212, text: "أمريكا الوسطى", size: 8.5 },
    ],
    oceans: [
      { x: 46, y: 138, text: "المحيط الهادي", size: 10.5, color: "#17395e" },
      { x: 322, y: 140, text: "المحيط", size: 10.5, color: "#17395e" },
      { x: 322, y: 154, text: "الأطلنطي", size: 10.5, color: "#17395e" },
      { x: 180, y: 22, text: "المحيط القطبي الشمالي", size: 10, color: "#17395e" },
      { x: 238, y: 190, text: "خليج المكسيك", size: 9.5, color: "#17395e" },
    ],
    mountains: [
      ...chain([[86, 66], [98, 92], [106, 118], [118, 142]], 13),
      ...chain([[286, 94], [280, 116], [274, 138]], 12),
    ],
    trees: chain([[120, 76], [170, 70], [220, 72]], 16),
    rivers: ["M212 100 C 202 116, 196 128, 200 144 C 203 156, 210 162, 218 166"],
    lakes: [
      { cx: 240, cy: 92, rx: 11, ry: 5 }, { cx: 258, cy: 98, rx: 9, ry: 5 },
      { cx: 228, cy: 102, rx: 8, ry: 4.5 }, { cx: 246, cy: 62, rx: 10, ry: 13 },
    ],
    desert: { x: 118, y: 132, w: 34, h: 22 },
    plateau: { x: 238, y: 44, w: 34, h: 30 },
    tropic: { y: 168, text: "مدار السرطان" },
    scale: "١٠٠٠ كم",
    world: "na",
  },
  "أمريكا الجنوبية": {
    title: "أمريكا الجنوبية — التقسيم السياسي ومظاهر السطح",
    land: ["M84 66 L112 50 L150 44 L196 48 L234 60 L264 80 L278 104 L262 130 L234 154 L212 184 L196 216 L184 232 L172 230 L164 198 L146 166 L120 142 L98 122 L82 100 Z"],
    tints: [
      { d: "M140 74 L196 66 L250 74 L282 104 L262 132 L234 154 L226 160 L176 138 L140 96 Z", fill: "#aec5dc" },
      { d: "M140 140 L226 160 L212 196 L196 234 L168 234 L150 180 Z", fill: "#ffc999" },
      { d: "M76 44 L150 40 L140 96 L120 142 L146 166 L164 198 L168 234 L150 234 L96 140 L76 96 Z", fill: "#ffad66" },
      { d: "M80 62 L112 48 L152 44 L198 48 L196 66 L140 74 L120 74 L96 70 Z", fill: "#779fc5" },
    ],
    borders: [
      "M140 96 L176 138 L226 160",
      "M150 180 L212 196",
      "M120 74 L176 74",
      "M146 166 L150 180 L164 198",
    ],
    labels: [
      { x: 216, y: 104, text: "البرازيل", size: 14 },
      { x: 190, y: 196, text: "الأرجنتين", size: 10.5 },
      { x: 122, y: 112, text: "بيرو", size: 10 },
      { x: 112, y: 66, text: "كولومبيا", size: 9.5 },
      { x: 168, y: 62, text: "فنزويلا", size: 9.5 },
      { x: 152, y: 208, text: "تشيلي", size: 9.5, rotate: -72 },
    ],
    oceans: [
      { x: 42, y: 140, text: "المحيط", size: 10.5, color: "#17395e" },
      { x: 42, y: 154, text: "الهادي", size: 10.5, color: "#17395e" },
      { x: 316, y: 128, text: "المحيط", size: 10.5, color: "#17395e" },
      { x: 316, y: 142, text: "الأطلنطي", size: 10.5, color: "#17395e" },
      { x: 180, y: 26, text: "البحر الكاريبي", size: 10, color: "#17395e" },
    ],
    mountains: chain([[96, 62], [100, 92], [108, 122], [126, 150], [146, 178], [162, 206]], 13),
    trees: chain([[150, 84], [196, 80], [238, 86]], 17),
    rivers: [
      "M118 92 C 156 82, 196 86, 232 80 C 248 78, 260 82, 270 90",
      "M196 150 C 200 172, 198 192, 204 210",
    ],
    desert: { x: 118, y: 140, w: 26, h: 26 },
    plateau: { x: 206, y: 112, w: 52, h: 40 },
    tropic: { y: 96, text: "خط الاستواء" },
    scale: "١٠٠٠ كم",
    world: "sa",
  },
  "الأمريكتان": {
    title: "موقع أمريكا الشمالية والجنوبية بالنسبة للعالم",
    land: [
      "M36 84 L58 58 L96 42 L150 34 L210 36 L256 46 L282 62 L272 82 L252 94 L258 110 L240 122 L222 116 L204 128 L188 142 L176 130 L168 112 L140 104 L104 100 L70 96 Z",
      "M168 140 L204 130 L244 140 L262 162 L248 190 L220 216 L202 232 L190 204 L172 176 L158 156 Z",
    ],
    tints: [
      { d: "M30 30 L290 30 L290 96 L200 100 L110 98 L40 96 Z", fill: "#ffc999" },
      { d: "M110 96 L262 96 L262 132 L190 146 L168 112 Z", fill: "#aec5dc" },
      { d: "M150 128 L270 136 L270 196 L214 234 L186 234 L156 170 Z", fill: "#ffad66" },
    ],
    borders: ["M70 98 L150 96 L230 94", "M168 140 L204 130 L244 140"],
    labels: [
      { x: 128, y: 70, text: "أمريكا الشمالية", size: 12.5 },
      { x: 212, y: 186, text: "أمريكا الجنوبية", size: 11.5 },
      { x: 150, y: 52, text: "كندا", size: 10 },
      { x: 216, y: 112, text: "الولايات المتحدة", size: 9.5 },
      { x: 226, y: 158, text: "البرازيل", size: 10 },
    ],
    oceans: [
      { x: 34, y: 118, text: "المحيط الهادي", size: 10, color: "#17395e", rotate: -90 },
      { x: 342, y: 140, text: "المحيط الأطلنطي", size: 10, color: "#17395e", rotate: -90 },
      { x: 180, y: 22, text: "المحيط القطبي الشمالي", size: 10, color: "#17395e" },
    ],
    mountains: [
      ...chain([[84, 60], [96, 82], [108, 100]], 13),
      ...chain([[166, 146], [172, 172], [186, 202]], 13),
    ],
    rivers: ["M196 96 C 190 108, 192 118, 200 126", "M178 152 C 206 146, 232 148, 252 158"],
    lakes: [{ cx: 226, cy: 82, rx: 10, ry: 5 }, { cx: 244, cy: 88, rx: 8, ry: 4.5 }],
    tropic: { y: 150, text: "خط الاستواء" },
    scale: "٢٠٠٠ كم",
    world: "americas",
  },
  "أستراليا": {
    title: "أستراليا — التقسيم السياسي ومظاهر السطح",
    land: ["M58 128 L66 96 L88 72 L118 60 L148 66 L172 54 L196 62 L222 52 L240 34 L250 22 L256 44 L272 72 L286 104 L284 140 L268 168 L240 186 L198 190 L150 188 L112 180 L82 162 L62 146 Z"],
    islands: ["M258 198 L282 196 L288 208 L272 216 L256 208 Z"],
    tints: [
      { d: "M52 52 L150 52 L150 196 L52 196 Z", fill: "#ffc999" },
      { d: "M150 52 L224 52 L224 128 L150 128 Z", fill: "#ffad66" },
      { d: "M224 20 L296 20 L296 140 L224 140 Z", fill: "#aec5dc" },
      { d: "M150 128 L296 128 L296 196 L150 196 Z", fill: "#779fc5" },
    ],
    borders: ["M150 60 L150 188", "M224 54 L224 186", "M150 128 L282 128"],
    labels: [
      { x: 102, y: 122, text: "أستراليا الغربية", size: 10 },
      { x: 186, y: 104, text: "الإقليم الشمالي", size: 9.5 },
      { x: 252, y: 92, text: "كوينزلاند", size: 10 },
      { x: 254, y: 150, text: "نيو ساوث ويلز", size: 9 },
      { x: 188, y: 162, text: "جنوب أستراليا", size: 9.5 },
      { x: 272, y: 230, text: "تاسمانيا", size: 9 },
    ],
    oceans: [
      { x: 30, y: 152, text: "المحيط", size: 10.5, color: "#17395e" },
      { x: 30, y: 166, text: "الهندي", size: 10.5, color: "#17395e" },
      { x: 326, y: 118, text: "المحيط", size: 10.5, color: "#17395e" },
      { x: 326, y: 132, text: "الهادي", size: 10.5, color: "#17395e" },
      { x: 150, y: 34, text: "بحر أرافورا", size: 10, color: "#17395e" },
      { x: 150, y: 222, text: "المحيط الجنوبي", size: 10, color: "#17395e" },
    ],
    mountains: chain([[252, 52], [268, 82], [278, 112], [272, 142], [256, 166]], 13),
    trees: chain([[238, 128], [252, 146], [244, 164]], 15),
    rivers: ["M246 146 C 236 156, 230 162, 218 168 C 208 173, 198 176, 188 178"],
    lakes: [{ cx: 196, cy: 132, rx: 9, ry: 5 }],
    desert: { x: 96, y: 96, w: 84, h: 62 },
    tropic: { y: 112, text: "مدار الجدي" },
    scale: "١٠٠٠ كم",
    world: "au",
  },
};

function ML({ l }: { l: MapLabel }) {
  return (
    <text x={l.x} y={l.y} fontSize={l.size ?? 11} fontWeight={800} fill={l.color ?? "#102947"}
      textAnchor="middle"
      transform={l.rotate ? `rotate(${l.rotate} ${l.x} ${l.y})` : undefined}
      style={{ fontFamily: "inherit", paintOrder: "stroke", stroke: "rgba(255,255,255,.8)", strokeWidth: 3 }}>
      {l.text}
    </text>
  );
}

function WorldInset({ highlight, x, y }: { highlight: MapCfg["world"]; x: number; y: number }) {
  const hot = "#dc3545"; const cold = "#94a3b8";
  const na = highlight === "na" || highlight === "americas" ? hot : cold;
  const sa = highlight === "sa" || highlight === "americas" ? hot : cold;
  const au = highlight === "au" ? hot : cold;
  return (
    <g>
      <rect x={x} y={y} width={76} height={46} rx={8} fill="#f2f6fa" stroke="#204c78" strokeWidth={1.4} />
      <path d={`M${x + 6} ${y + 16} L${x + 14} ${y + 8} L${x + 24} ${y + 10} L${x + 22} ${y + 18} L${x + 16} ${y + 22} L${x + 8} ${y + 20} Z`} fill={na} />
      <path d={`M${x + 18} ${y + 24} L${x + 26} ${y + 24} L${x + 24} ${y + 36} L${x + 20} ${y + 40} L${x + 17} ${y + 30} Z`} fill={sa} />
      <path d={`M${x + 34} ${y + 10} L${x + 44} ${y + 8} L${x + 46} ${y + 16} L${x + 38} ${y + 18} Z`} fill={cold} />
      <path d={`M${x + 38} ${y + 20} L${x + 46} ${y + 20} L${x + 44} ${y + 34} L${x + 39} ${y + 30} Z`} fill={cold} />
      <path d={`M${x + 48} ${y + 10} L${x + 66} ${y + 8} L${x + 68} ${y + 20} L${x + 54} ${y + 22} L${x + 48} ${y + 17} Z`} fill={cold} />
      <path d={`M${x + 58} ${y + 28} L${x + 68} ${y + 28} L${x + 67} ${y + 36} L${x + 59} ${y + 35} Z`} fill={au} />
      <text x={x + 38} y={y + 58} fontSize={8.5} fontWeight={800} fill="#17395e" textAnchor="middle"
        style={{ fontFamily: "inherit", paintOrder: "stroke", stroke: "rgba(255,255,255,.85)", strokeWidth: 3 }}>
        موقعها في العالم
      </text>
    </g>
  );
}

function MapFigure({ spec }: { spec: MapSpec }) {
  const cfg = MAPS[spec.region];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!cfg) return null;
  const dots = (b: { x: number; y: number; w: number; h: number }, color: string, gap: number) => {
    const out: React.ReactNode[] = [];
    for (let gx = b.x; gx < b.x + b.w; gx += gap)
      for (let gy = b.y; gy < b.y + b.h; gy += gap) {
        const jx = Math.sin(gx * 12.9898 + gy * 78.233) * 3;
        const jy = Math.cos(gx * 4.7 + gy * 9.1) * 3;
        out.push(<circle key={`${gx}-${gy}`} cx={gx + jx} cy={gy + jy} r={1.5} fill={color} opacity={0.75} />);
      }
    return out;
  };
  const insetAt: Pt = cfg.world === "au" ? [12, 36] : [14, 178];
  return (
    <Frame desc={spec.desc} note="خريطة مرسومة بأسلوب الأطلس المدرسي من بيانات السؤال: أسماء الدول والمحيطات مكتوبة، واسم المظهر اللي عليه الرقم عليك تفتكره.">
      <Svg label={`خريطة ${spec.region} وموقع الرقم ${spec.num} عليها`}>
        <defs>
          <linearGradient id={`sea${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dce7f1" />
            <stop offset="100%" stopColor="#aec5dc" />
          </linearGradient>
          <clipPath id={`land${uid}`}>
            {[...cfg.land, ...(cfg.islands ?? [])].map((d, i) => <path key={i} d={d} />)}
          </clipPath>
        </defs>
        <rect x={4} y={4} width={352} height={232} rx={16} fill={`url(#sea${uid})`} stroke="#204c78" strokeWidth={1.6} />
        {[60, 120, 180, 240, 300].map((gx) => (
          <path key={gx} d={`M${gx} 6 Q ${gx + (gx < 180 ? -14 : 14)} 120 ${gx} 234`} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="4 5" />
        ))}
        {[55, 105, 155, 205].map((gy) => (
          <path key={gy} d={`M6 ${gy} Q 180 ${gy + 12} 354 ${gy}`} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="4 5" />
        ))}
        <g clipPath={`url(#land${uid})`}>
          {cfg.tints.map((t, i) => <path key={i} d={t.d} fill={t.fill} fillOpacity={0.82} />)}
          {cfg.plateau ? dots(cfg.plateau, "#913d00", 11) : null}
          {cfg.desert ? dots(cfg.desert, "#b54b00", 10) : null}
          {cfg.borders.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#713000" strokeWidth={1.5} strokeDasharray="6 4" strokeLinecap="round" />
          ))}
          {(cfg.trees ?? []).map(([tx, ty], i) => (
            <path key={i} d={`M${tx} ${ty - 7} L${tx + 5} ${ty + 4} L${tx - 5} ${ty + 4} Z`} fill="#16865c" opacity={0.85} />
          ))}
          {cfg.mountains.map(([mx, my], i) => (
            <g key={i}>
              <path d={`M${mx - 7} ${my + 6} L${mx} ${my - 8} L${mx + 7} ${my + 6} Z`} fill="#913d00" stroke="#713000" strokeWidth={1.1} strokeLinejoin="round" />
              <path d={`M${mx - 2.6} ${my - 2.8} L${mx} ${my - 8} L${mx + 2.6} ${my - 2.8} L${mx} ${my - 0.6} Z`} fill="#ffffff" />
            </g>
          ))}
          {cfg.rivers.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#204c78" strokeWidth={2.6} strokeLinecap="round" />
          ))}
          {(cfg.lakes ?? []).map((l, i) => (
            <ellipse key={i} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} fill="#aec5dc" stroke="#204c78" strokeWidth={1.2} />
          ))}
        </g>
        {[...cfg.land, ...(cfg.islands ?? [])].map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#913d00" strokeWidth={2.2} strokeLinejoin="round" />
        ))}
        {cfg.tropic ? (
          <g>
            <line x1={8} y1={cfg.tropic.y} x2={352} y2={cfg.tropic.y} stroke="#dc3545" strokeWidth={1.4} strokeDasharray="9 6" opacity={0.75} />
            <ML l={{ x: 304, y: cfg.tropic.y - 5, text: cfg.tropic.text, size: 9, color: "#c22737" }} />
          </g>
        ) : null}
        {cfg.oceans.map((l, i) => <ML key={i} l={l} />)}
        {cfg.labels.map((l, i) => <ML key={i} l={l} />)}
        {/* العنوان */}
        <rect x={26} y={8} width={278} height={22} rx={11} fill="#0b1b32" opacity={0.92} />
        <text x={165} y={23.5} fontSize={11.5} fontWeight={900} fill="#ffffff" textAnchor="middle" style={{ fontFamily: "inherit" }}>
          {cfg.title}
        </text>
        {/* البوصلة */}
        <g transform="translate(330 56)">
          <circle r={13} fill="#ffffff" fillOpacity={0.9} stroke="#204c78" strokeWidth={1.4} />
          <path d="M0 -11 L3.5 0 L0 11 L-3.5 0 Z" fill="#dc3545" />
          <path d="M-11 0 L0 -3.5 L11 0 L0 3.5 Z" fill="#204c78" opacity={0.75} />
          <text x={0} y={-16} fontSize={9.5} fontWeight={900} fill="#c22737" textAnchor="middle" style={{ fontFamily: "inherit" }}>شمال</text>
        </g>
        {/* مقياس الرسم */}
        <g transform={`translate(${cfg.world === "americas" ? 252 : 268} 208)`}>
          <rect x={0} y={0} width={34} height={6} fill="#102947" />
          <rect x={34} y={0} width={34} height={6} fill="#ffffff" stroke="#102947" strokeWidth={1} />
          <text x={0} y={-4} fontSize={8.5} fontWeight={800} fill="#102947" textAnchor="middle" style={{ fontFamily: "inherit" }}>٠</text>
          <text x={68} y={-4} fontSize={8.5} fontWeight={800} fill="#102947" textAnchor="middle" style={{ fontFamily: "inherit" }}>{cfg.scale}</text>
          <text x={34} y={17} fontSize={8.5} fontWeight={800} fill="#17395e" textAnchor="middle" style={{ fontFamily: "inherit" }}>مقياس الرسم</text>
        </g>
        <WorldInset highlight={cfg.world} x={insetAt[0]} y={insetAt[1]} />
        {/* الرقم المطلوب */}
        <circle cx={spec.x} cy={spec.y} r={21} fill="#dc3545" opacity={0.22} />
        <circle cx={spec.x} cy={spec.y} r={15} fill="#dc3545" stroke="#ffffff" strokeWidth={3} />
        <text x={spec.x} y={spec.y + 6} fontSize={17} fontWeight={900} fill="#ffffff" textAnchor="middle" style={{ fontFamily: "inherit" }}>
          {spec.num}
        </text>
      </Svg>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-[var(--dim)]">
        <span><span className="text-[#913d00]">▲</span> جبال</span>
        <span><span className="text-[#204c78]">〜</span> أنهار وبحيرات</span>
        <span><span className="text-[#16865c]">▲</span> غابات</span>
        <span><span className="text-[#b54b00]">•••</span> صحارى وهضاب</span>
        <span><span className="text-[#713000]">- -</span> حدود سياسية</span>
        <span><span className="text-[#dc3545]">- -</span> مدار / خط استواء</span>
      </div>
    </Frame>
  );
}

const SOCIAL: Record<string, MapSpec> = {
  "social:1:1": { region: "أمريكا الشمالية", x: 180, y: 72, num: "1", desc: "الرقم (1) في أقصى شمال أمريكا الشمالية على سواحل المحيط القطبي الشمالي، في منطقة باردة جدًا تكسوها حشائش قصيرة." },
  "social:1:2": { region: "أمريكا الجنوبية", x: 92, y: 128, num: "2", desc: "الرقم (2) على سلسلة جبلية طويلة تمتد على الساحل الغربي لأمريكا الجنوبية من الشمال إلى الجنوب." },
  "social:1:3": { region: "أمريكا الشمالية", x: 185, y: 128, num: "3", desc: "الرقم (3) على نهر كبير يجري في وسط أمريكا الشمالية من الشمال إلى الجنوب ويصب في خليج المكسيك." },
  "social:2:1": { region: "الأمريكتان", x: 72, y: 125, num: "1", desc: "الرقم (1) في المسطح المائي الواسع غرب قارتي أمريكا الشمالية والجنوبية." },
  "social:2:2": { region: "أمريكا الشمالية", x: 282, y: 112, num: "2", desc: "الرقم (2) على سلسلة جبال في شرق أمريكا الشمالية قريبة من ساحل المحيط الأطلنطي." },
  "social:2:3": { region: "أمريكا الشمالية", x: 205, y: 182, num: "3", desc: "الرقم (3) على سواحل استوائية منخفضة حول خليج المكسيك والبحر الكاريبي تنمو فيها أشجار تتحمل ملوحة مياه البحر." },
  "social:3:1": { region: "أمريكا الشمالية", x: 105, y: 108, num: "1", desc: "الرقم (1) على سلسلة جبال مرتفعة في غرب أمريكا الشمالية تمتد من كندا إلى الولايات المتحدة." },
  "social:3:2": { region: "أمريكا الشمالية", x: 190, y: 130, num: "2", desc: "الرقم (2) على نهر وسط أمريكا الشمالية الذي يصب في خليج المكسيك." },
  "social:3:3": { region: "أمريكا الشمالية", x: 268, y: 105, num: "3", desc: "الرقم (3) في شرق أمريكا الشمالية المعتدل، حيث غابات تسقط أوراقها في فصل الشتاء." },
  "social:4:1": { region: "أستراليا", x: 282, y: 122, num: "1", desc: "الرقم (1) على سلسلة جبال تمتد على طول الساحل الشرقي لقارة أستراليا." },
  "social:4:2": { region: "أستراليا", x: 180, y: 78, num: "2", desc: "الرقم (2) في شمال أستراليا المداري، حيث حشائش طويلة تنمو في موسم المطر وتجف في موسم الجفاف." },
  "social:4:3": { region: "أستراليا", x: 185, y: 48, num: "3", desc: "الرقم (3) في البحر الواقع شمال أستراليا بينها وبين جزيرة غينيا الجديدة." },
  "social:5:1": { region: "أمريكا الشمالية", x: 105, y: 108, num: "1", desc: "الرقم (1) على جبال غرب أمريكا الشمالية الممتدة من الشمال إلى الجنوب." },
  "social:5:2": { region: "أمريكا الشمالية", x: 185, y: 185, num: "2", desc: "الرقم (2) في شبه جزيرة يوكاتان وأمريكا الوسطى، موطن حضارة قديمة بنت المعابد المدرجة في الغابات المدارية." },
  "social:5:3": { region: "أمريكا الشمالية", x: 185, y: 78, num: "3", desc: "الرقم (3) في شمال كندا البارد، حيث غابات أشجار إبرية الأوراق دائمة الخضرة." },
  "social:6:1": { region: "الأمريكتان", x: 70, y: 125, num: "1", desc: "الرقم (1) في المحيط الواقع غرب الأمريكتين، وهو أكبر محيطات العالم." },
  "social:6:2": { region: "أمريكا الشمالية", x: 188, y: 185, num: "2", desc: "الرقم (2) في يوكاتان وأمريكا الوسطى، موطن حضارة قديمة اشتهرت بالفلك والتقويم والمعابد المدرجة." },
  "social:6:3": { region: "أمريكا الجنوبية", x: 232, y: 132, num: "3", desc: "الرقم (3) على هضبة واسعة في شرق ووسط أمريكا الجنوبية، وهي أكبر هضاب القارة." },
  "social:7:1": { region: "أمريكا الشمالية", x: 282, y: 112, num: "1", desc: "الرقم (1) على جبال شرق أمريكا الشمالية الموازية لساحل المحيط الأطلنطي." },
  "social:7:2": { region: "أمريكا الشمالية", x: 118, y: 152, num: "2", desc: "الرقم (2) في جنوب غرب أمريكا الشمالية الجاف قليل المطر." },
  "social:7:3": { region: "أمريكا الشمالية", x: 182, y: 66, num: "3", desc: "الرقم (3) في أقصى شمال أمريكا الشمالية حول القطب، حيث حشائش قصيرة في مناخ شديد البرودة." },
  "social:8:1": { region: "أستراليا", x: 40, y: 128, num: "1", desc: "الرقم (1) في المسطح المائي الواقع غرب قارة أستراليا." },
  "social:8:2": { region: "أستراليا", x: 272, y: 158, num: "2", desc: "الرقم (2) في شرق وجنوب شرق أستراليا المعتدل، حيث غابات تسقط أوراقها شتاءً." },
  "social:8:3": { region: "أستراليا", x: 238, y: 162, num: "3", desc: "الرقم (3) على نهر في جنوب شرق أستراليا الداخلي يعاني تذبذب منسوب المياه، وهو أطول أنهار القارة مع رافده." },
  "social:9:1": { region: "أمريكا الشمالية", x: 105, y: 108, num: "1", desc: "الرقم (1) على سلسلة الجبال المرتفعة في غرب أمريكا الشمالية." },
  "social:9:2": { region: "أمريكا الشمالية", x: 182, y: 66, num: "2", desc: "الرقم (2) في أقصى الشمال البارد حول المحيط القطبي، حيث حشائش قصيرة." },
  "social:9:3": { region: "أمريكا الجنوبية", x: 98, y: 112, num: "3", desc: "الرقم (3) في جبال الأنديز ببيرو غرب أمريكا الجنوبية، موطن حضارة قديمة بنت مدينة ماتشو بيتشو الحجرية." },
  "social:10:1": { region: "أمريكا الجنوبية", x: 92, y: 128, num: "1", desc: "الرقم (1) على السلسلة الجبلية الطويلة على الساحل الغربي لأمريكا الجنوبية." },
  "social:10:2": { region: "أمريكا الجنوبية", x: 195, y: 88, num: "2", desc: "الرقم (2) على أكبر أنهار أمريكا الجنوبية الذي يجري في شمالها وسط الغابات الاستوائية ويصب في المحيط الأطلنطي." },
  "social:10:3": { region: "أمريكا الجنوبية", x: 218, y: 182, num: "3", desc: "الرقم (3) في جنوب البرازيل وشمال الأرجنتين، حيث غابات أشجار إبرية الأوراق (الأراوكاريا)." },
  "social:11:1": { region: "أمريكا الجنوبية", x: 300, y: 105, num: "3", desc: "الرقم (3) في المحيط الواقع شرق أمريكا الجنوبية بينها وبين أفريقيا." },
  "social:11:2": { region: "أمريكا الجنوبية", x: 232, y: 132, num: "6", desc: "هضبة البرازيل الواسعة في شرق ووسط أمريكا الجنوبية يمثلها الرقم (6) على الخريطة." },
  "social:11:3": { region: "أمريكا الجنوبية", x: 140, y: 162, num: "4", desc: "غابات البحر المتوسط في وسط تشيلي على الساحل الغربي لأمريكا الجنوبية يمثلها الرقم (4) على الخريطة." },
  "social:12:1": { region: "الأمريكتان", x: 262, y: 72, num: "1", desc: "الرقم (1) على هضبة في شمال شرق كندا حول خليج هدسن." },
  "social:12:2": { region: "الأمريكتان", x: 185, y: 78, num: "2", desc: "الرقم (2) في شمال أمريكا الشمالية البارد، حيث غابات إبرية الأوراق دائمة الخضرة." },
  "social:12:3": { region: "الأمريكتان", x: 165, y: 168, num: "3", desc: "الرقم (3) على سلسلة الجبال الطويلة على الساحل الغربي لأمريكا الجنوبية." },
  "social:13:1": { region: "الأمريكتان", x: 168, y: 118, num: "1", desc: "الرقم (1) في يوكاتان وأمريكا الوسطى، موطن حضارة قديمة بنت المعابد المدرجة." },
  "social:13:2": { region: "الأمريكتان", x: 232, y: 152, num: "2", desc: "الرقم (2) على أكبر هضاب أمريكا الجنوبية في شرق ووسط القارة." },
  "social:13:3": { region: "الأمريكتان", x: 222, y: 72, num: "3", desc: "الرقم (3) على أكبر البحيرات العذبة في العالم من حيث المساحة، ضمن البحيرات العظمى شمال أمريكا الشمالية على حدود كندا." },
  "social:14:1": { region: "أمريكا الشمالية", x: 292, y: 62, num: "3", desc: "الرقم (3) على جزيرة ضخمة مغطاة بالجليد شمال شرق أمريكا الشمالية، بها نظام الصحاري الباردة." },
  "social:14:2": { region: "أمريكا الجنوبية", x: 178, y: 224, num: "2", desc: "الرقم (2) على مضيق بحري في أقصى جنوب أمريكا الجنوبية يصل المحيطين الأطلنطي والهادي." },
  "social:14:3": { region: "أستراليا", x: 272, y: 206, num: "3", desc: "الرقم (3) على جزيرة جنوب شرق أستراليا منفصلة عنها بمضيق باس." },
  "social:15:1": { region: "أمريكا الشمالية", x: 66, y: 122, num: "2", desc: "الرقم (2) في المحيط الواقع غرب أمريكا الشمالية، وهو أكبر محيطات العالم." },
  "social:15:2": { region: "أمريكا الشمالية", x: 112, y: 108, num: "1", desc: "الرقم (1) على سلسلة الجبال المرتفعة في غرب أمريكا الشمالية." },
  "social:15:3": { region: "أمريكا الشمالية", x: 205, y: 178, num: "3", desc: "الرقم (3) على خليج واسع جنوب الولايات المتحدة وشمال المكسيك يصب فيه نهر المسيسيبي." },
};

/* ---------- تربية فنية ---------- */

function ArtFigure({ variant }: { variant: string }) {
  const collage = (x: number, label?: string) => (
    <g>
      <rect x={x} y={42} width={118} height={150} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} rx={6} />
      <circle cx={x + 38} cy={88} r={24} fill="#ff9133" fillOpacity={0.75} />
      <path d={`M ${x + 12} 178 L ${x + 58} 105 L ${x + 104} 178 Z`} fill="#16865c" fillOpacity={0.6} />
      <rect x={x + 66} y={58} width={36} height={30} fill="#2b6194" fillOpacity={0.55} transform={`rotate(14 ${x + 84} 73)`} />
      <path d={`M ${x + 14} 150 q 22 -18 44 0 q 22 18 44 0`} fill="none" stroke="#4a7eae" strokeWidth={4} />
      {label ? <T x={x + 59} y={216} size={15}>{label}</T> : null}
    </g>
  );
  const content: Record<string, { desc: string; body: React.ReactNode }> = {
    mirvat: {
      desc: "العمل المعروض لوحة من توليف الخامات: قصاصات وخامات مختلفة مجمّعة في تكوين واحد، وهو الأسلوب المعروف به أعمال الفنانة صاحبة العمل (وليست تمثالًا نحتيًا).",
      body: <Svg label="لوحة توليف خامات">{collage(121)}</Svg>,
    },
    leather: {
      desc: "المشغولة المعروضة مصنوعة من قطع مجمّعة ومخيطة بخياطة ظاهرة على الحواف، وهي خامة طبيعية تأتي من جلود الحيوانات.",
      body: (
        <Svg label="مشغولة من قطع مخيطة">
          <path d="M 110 55 L 250 55 L 275 190 L 85 190 Z" fill="#b54b00" fillOpacity={0.55} stroke="#913d00" strokeWidth={2.6} />
          <path d="M 110 55 L 180 190 M 250 55 L 180 190 M 97 125 L 263 125" stroke="#913d00" strokeWidth={2.2} strokeDasharray="7 6" />
          <circle cx={180} cy={92} r={20} fill="#ed6a00" fillOpacity={0.7} stroke="#913d00" strokeWidth={2.2} strokeDasharray="6 5" />
        </Svg>
      ),
    },
    treeLines: {
      desc: "المساحة فيها خط رأسي طويل في المنتصف وخطوط مائلة متفرعة منه لأعلى يمينًا ويسارًا، وهي بداية رسم غير مكتمل تستكمله وتلوّنه.",
      body: (
        <Svg label="خطوط بداية رسم">
          <rect x={70} y={30} width={220} height={185} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} rx={6} />
          <path d="M 180 205 L 180 95 M 180 140 L 125 92 M 180 128 L 238 82 M 180 108 L 148 62 M 180 100 L 216 55"
            stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
        </Svg>
      ),
    },
    geoShapes: {
      desc: "الأشكال المعروضة: مستطيلان (أحدهما طويل)، ومثلثان، ودائرة. أعد ترتيبها في تكوين مناسب وزخرفه بالألوان.",
      body: (
        <Svg label="أشكال هندسية">
          <rect x={48} y={70} width={92} height={62} fill={ACC2} fillOpacity={0.35} stroke={ACC} strokeWidth={2.6} />
          <rect x={168} y={42} width={42} height={118} fill="#ff9133" fillOpacity={0.4} stroke="#ed6a00" strokeWidth={2.6} />
          <path d="M 238 132 L 282 58 L 326 132 Z" fill="#16865c" fillOpacity={0.35} stroke="#16865c" strokeWidth={2.6} />
          <path d="M 70 205 L 108 152 L 146 205 Z" fill="#2b6194" fillOpacity={0.3} stroke="#2b6194" strokeWidth={2.6} />
          <circle cx={262} cy={182} r={34} fill="#4a7eae" fillOpacity={0.3} stroke="#4a7eae" strokeWidth={2.6} />
        </Svg>
      ),
    },
    geoShapesOval: {
      desc: "الأشكال المعروضة: مستطيلان (أحدهما طويل)، ومثلثان، وشكل بيضاوي. أعد ترتيبها في تكوين مناسب وزخرفه بالألوان.",
      body: (
        <Svg label="أشكال هندسية">
          <rect x={48} y={70} width={92} height={62} fill={ACC2} fillOpacity={0.35} stroke={ACC} strokeWidth={2.6} />
          <rect x={168} y={42} width={42} height={118} fill="#ff9133" fillOpacity={0.4} stroke="#ed6a00" strokeWidth={2.6} />
          <path d="M 238 132 L 282 58 L 326 132 Z" fill="#16865c" fillOpacity={0.35} stroke="#16865c" strokeWidth={2.6} />
          <path d="M 70 205 L 108 152 L 146 205 Z" fill="#2b6194" fillOpacity={0.3} stroke="#2b6194" strokeWidth={2.6} />
          <ellipse cx={262} cy={182} rx={46} ry={30} fill="#4a7eae" fillOpacity={0.3} stroke="#4a7eae" strokeWidth={2.6} />
        </Svg>
      ),
    },
    twoPaintings: {
      desc: "لوحتان من توليف الخامات: اللوحة (1) لفنانة معروفة بهذا المجال، واللوحة (2) لفنان معروف به أيضًا.",
      body: <Svg label="لوحتان">{collage(48, "(1)")}{collage(196, "(2)")}</Svg>,
    },
    mosaic: {
      desc: "الشكل منفّذ بقطع صغيرة ملوّنة متراصة جنبًا إلى جنب كالفسيفساء، تملأ المساحة كلها بلا فراغات.",
      body: (
        <Svg label="عمل من قطع صغيرة ملونة">
          {Array.from({ length: 8 }, (_, r) =>
            Array.from({ length: 12 }, (_, c) => (
              <rect key={`${r}-${c}`} x={62 + c * 20} y={42 + r * 20} width={17} height={17} rx={3}
                fill={["#2563eb", "#779fc5", "#ff9133", "#2b6194", "#16865c"][(r * 3 + c * 7) % 5]} fillOpacity={0.75} />
            )))}
        </Svg>
      ),
    },
    craft: {
      desc: "العمل المعروض مشغولة يدوية مصنوعة من خامات مجمّعة ومشكّلة باليد، وليس مبنى أو منشأة معمارية.",
      body: <Svg label="مشغولة يدوية">{collage(121)}</Svg>,
    },
    morcos: {
      desc: "الصورة المعروضة لوحة من توليف الخامات بأسلوب الفنان صاحبها المعروف بهذا المجال في الفن المصري الحديث.",
      body: <Svg label="لوحة توليف خامات">{collage(121)}</Svg>,
    },
    vase: {
      desc: "الشكل المرسوم: فازة فيها ثلاث زهور بأوراقها، مرسوم بخطوط خارجية فقط لتلوّنه بالقص واللصق الملون.",
      body: (
        <Svg label="فازة وزهور للتلوين">
          <g fill="none" stroke={INK} strokeWidth={2.8}>
            <path d="M 150 128 L 210 128 L 222 205 Q 180 222 138 205 Z" fill="var(--surface)" />
            <path d="M 180 128 L 180 78 M 168 128 L 128 88 M 192 128 L 232 88" />
            <path d="M 180 105 q -34 -6 -40 -30 q 30 2 40 30 M 180 112 q 34 -6 40 -30 q -30 2 -40 30" />
          </g>
          {[[180, 58], [122, 72], [238, 72]].map(([x, y], i) => (
            <g key={i} fill="none" stroke={INK} strokeWidth={2.6}>
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx={x} cy={(y ?? 0) - 15} rx={10} ry={16} transform={`rotate(${a} ${x} ${y})`} fill="var(--surface)" />
              ))}
              <circle cx={x} cy={y} r={8} fill="var(--surface)" />
            </g>
          ))}
        </Svg>
      ),
    },
    paperCrafts: {
      desc: "المشغولتان: (1) ريش نسر مكوّن من قصاصات وشرائط متراكبة، و(2) وجه وزهور مكوّنة من قصاصات مقصوصة ومطوية وملصوقة — والخامة في الحالتين خامة خفيفة تُقص وتُطوى وتُلصق.",
      body: (
        <Svg label="مشغولتان من قصاصات">
          <g stroke={ACC} strokeWidth={2.2}>
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d={`M ${58 + i * 8} 190 Q ${40 + i * 22} ${90 - i * 6} ${88 + i * 18} 42 Q ${96 + i * 14} 120 ${86 + i * 10} 190 Z`}
                fill={ACC2} fillOpacity={0.3 + i * 0.09} />
            ))}
          </g>
          <T x={98} y={220} size={15}>(1)</T>
          <circle cx={262} cy={105} r={52} fill="#ff9133" fillOpacity={0.3} stroke="#ed6a00" strokeWidth={2.4} />
          <circle cx={244} cy={94} r={6} fill={INK} /><circle cx={280} cy={94} r={6} fill={INK} />
          <path d="M 240 128 q 22 16 44 0" fill="none" stroke={INK} strokeWidth={2.6} />
          {[[216, 52], [308, 52], [262, 36]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={13} fill="#2b6194" fillOpacity={0.55} stroke="#2b6194" strokeWidth={2} />
          ))}
          <T x={262} y={220} size={15}>(2)</T>
        </Svg>
      ),
    },
    paper: {
      desc: "الشكل منفّذ بقصاصات خفيفة مقصوصة وملصوقة على سطح، وليس بقطع صلبة لامعة من أصداف البحر.",
      body: (
        <Svg label="عمل من قصاصات ملصوقة">
          <path d="M 180 38 L 300 195 L 60 195 Z" fill={ACC2} fillOpacity={0.25} stroke={ACC} strokeWidth={2.4} />
          <circle cx={180} cy={105} r={38} fill="#ff9133" fillOpacity={0.6} stroke="#ed6a00" strokeWidth={2.2} />
          <path d="M 92 195 L 150 128 L 205 195 Z" fill="#16865c" fillOpacity={0.5} />
          <path d="M 180 195 L 232 140 L 282 195 Z" fill="#2b6194" fillOpacity={0.45} />
        </Svg>
      ),
    },
    copyShape: {
      desc: "الشكل المطلوب نقله مرسوم داخل مستطيل، وتنقله بنفس النسب في مساحة 10 × 15 سم (يمكنك تقسيم الشكل والمساحة إلى مربعات متساوية).",
      body: (
        <Svg label="شكل للنقل">
          <rect x={85} y={32} width={190} height={180} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} rx={6} />
          <path d="M 180 62 q 42 30 30 72 q -6 26 -30 34 q -24 -8 -30 -34 q -12 -42 30 -72 Z" fill="none" stroke={INK} strokeWidth={3} />
          <circle cx={166} cy={98} r={5} fill={INK} />
          <path d="M 196 92 l 30 8 l -28 12 M 158 168 l -8 26 M 202 168 l 8 26" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M 150 128 q -44 4 -52 40 q 38 6 56 -18" fill="none" stroke={INK} strokeWidth={3} />
        </Svg>
      ),
    },
    lantern: {
      desc: "مستطيل بداخله نصف رسم فانوس (النصف الأيسر) وخط رأسي في المنتصف هو خط التماثل؛ استكمل النصف الثاني بنفس الأبعاد ثم لوّن.",
      body: (
        <Svg label="نصف فانوس">
          <rect x={75} y={28} width={210} height={192} fill="var(--surface)" stroke={ACC} strokeWidth={2.4} rx={6} />
          <line x1={180} y1={28} x2={180} y2={220} stroke={ACC2} strokeDasharray="6 5" strokeWidth={2} />
          <g fill="none" stroke={INK} strokeWidth={3}>
            <path d="M 180 52 a 13 13 0 1 0 0.1 0 M 180 65 L 150 92 L 180 92" />
            <path d="M 150 92 L 138 168 L 180 168 M 150 92 L 180 108 M 138 168 L 180 152" />
            <path d="M 138 168 L 152 196 L 180 196 M 180 78 L 158 78" />
            <path d="M 163 108 L 156 152" />
          </g>
          <ellipse cx={168} cy={130} rx={7} ry={15} fill="#ff9133" fillOpacity={0.8} />
        </Svg>
      ),
    },
  };
  const item = content[variant] ?? content.mirvat;
  return <Frame desc={item?.desc}>{item?.body}</Frame>;
}

/* ---------- ربط كل سؤال معتمد على رسم برسمه ---------- */

const geo = (spec: GeoSpec, en = false) => <Geo spec={spec} en={en} />;
const blank = (en = false) => <BlankAxes en={en} />;
const pop = (en = false) => <PopulationGraph en={en} />;
const chrom = (en = false, cell = false) => <Chromosome en={en} cell={cell} />;
const motor = (en = false, reversed = false) => <MotorWire en={en} reversed={reversed} />;
const ohm = (variant: string, en = false) => <OhmCircuit variant={variant} en={en} />;
const wires = (en = false) => <ThreeWires en={en} />;
const magnet = (en = false) => <Electromagnet en={en} />;
const rock = (en = false) => <RockLayers en={en} />;
const fire = (en = false) => <FireTriangle en={en} />;
const coil = (en = false) => <CoilMagnet en={en} />;
const wireField = (en = false) => <WireField en={en} />;
const cobalt = (en = false) => <CobaltTest en={en} />;
const decay = (en = false) => <IsotopeDecay en={en} />;
const homo = (en = false) => <Structures variant="homologous" en={en} />;
const analo = (en = false) => <Structures variant="analogous" en={en} />;
const pun = (top: string[], side: string[], desc: string) =>
  <PunnettCross top={top} side={side} desc={desc} />;

const FIGURES: Record<string, React.ReactNode> = {
  /* الرياضيات */
  "math:1:4": geo(G.similarPerim), "math:1:14": geo(G.sin60),
  "math:1:16": geo(G.parallelTrap), "math:1:17": blank(),
  "math:2:3": <VertexCurve h={2} k={4} />, "math:2:5": geo(G.isoscelesSinB),
  "math:2:6": geo(G.dilation), "math:2:9": <SlopeLine rise={5} run={12} />,
  "math:2:15": geo(G.nestedD), "math:2:17": geo(G.coordTri),
  "math:3:6": geo(G.rhombus), "math:3:14": geo(G.bisector),
  "math:3:15": geo(G.rightABC6810), "math:3:17": blank(),
  "math:4:15": geo(G.bowtie), "math:4:17": blank(),
  "math:5:7": geo(G.sinTheta35), "math:5:14": geo(G.nestedXY), "math:5:15": blank(),
  "math:6:12": geo(G.def725), "math:6:15": geo(G.adeInAbc), "math:6:17": blank(),
  "math:7:2": geo(G.tan940), "math:7:12": geo(G.acbDce), "math:7:17": blank(),
  "math:8:14": geo(G.thetaXY), "math:8:16": geo(G.bisector), "math:8:17": blank(),
  "math:9:5": geo(G.sinA45), "math:9:12": geo(G.abcAde),
  "math:10:3": geo(G.squares), "math:10:4": geo(G.sinY), "math:10:7": geo(G.altitudeBC),
  "math:11:5": geo(G.rectangles), "math:11:6": geo(G.midsegment28), "math:11:14": geo(G.rightB1520),
  "math:12:4": <ZerosCurve roots={[-2, -1, 1]} />, "math:12:7": geo(G.tanC512),
  "math:12:10": geo(G.parallelogramExp), "math:12:14": geo(G.axy),
  "math:13:16": geo(G.xymXzl),
  "math:14:12": geo(G.bowtie), "math:14:15": geo(G.trapezoid),
  "math:15:6": geo(G.xyRatio), "math:15:13": geo(G.parallelTrap),

  /* Math لغات */
  "mathen:1:4": geo(G.similarPerim, true), "mathen:1:14": geo(G.sin60, true),
  "mathen:1:16": geo(G.parallelTrap, true),
  "mathen:2:12": geo(G.def725, true), "mathen:2:15": geo(G.adeInAbc, true),
  "mathen:3:15": geo(G.bowtie, true),
  "mathen:4:3": geo(G.squares, true), "mathen:4:4": geo(G.sinY, true),
  "mathen:4:7": geo(G.altitudeBC, true),
  "mathen:5:7": geo(G.parallelogramCoords, true), "mathen:5:9": geo(G.midsegment14, true),
  "mathen:5:15": geo(G.parallelogramEF, true),
  "mathen:6:6": geo(G.rhombus, true), "mathen:6:14": geo(G.bisector, true),
  "mathen:6:16": geo(G.rightABC6810, true),
  "mathen:7:2": geo(G.tan940, true), "mathen:7:12": geo(G.acbDce, true),
  "mathen:8:3": <VertexCurve h={2} k={4} en />, "mathen:8:5": geo(G.isoscelesSinB, true),
  "mathen:8:6": geo(G.dilation, true), "mathen:8:9": <SlopeLine rise={5} run={12} en />,
  "mathen:8:15": geo(G.nestedD, true), "mathen:8:18": geo(G.coordTri, true),
  "mathen:9:13": geo(G.rightABC6810, true), "mathen:9:15": geo(G.parallelogramEF, true),
  "mathen:10:2": geo(G.rectangles, true), "mathen:10:5": <StemLeaf en />,
  "mathen:10:9": geo(G.xSimilar2, true), "mathen:10:16": geo(G.trapezoid, true),
  "mathen:11:5": geo(G.rectangles, true), "mathen:11:6": geo(G.midsegment28, true),
  "mathen:11:14": geo(G.rightB1520, true),
  "mathen:12:4": <ZerosCurve roots={[-2, -1, 1]} en />, "mathen:12:7": geo(G.tanC512, true),
  "mathen:12:10": geo(G.parallelogramExp, true), "mathen:12:14": geo(G.axy, true),
  "mathen:13:16": geo(G.xymXzl, true),
  "mathen:14:12": geo(G.bowtie, true), "mathen:14:15": geo(G.trapezoid, true),
  "mathen:15:6": geo(G.xyRatio, true), "mathen:15:13": geo(G.parallelTrap, true),

  /* العلوم */
  "science:1:13": motor(), "science:1:14": pop(),
  "science:2:13": ohm("open"), "science:2:14": pop(),
  "science:3:13": ohm("deviceY"), "science:3:14": chrom(),
  "science:4:13": chrom(), "science:4:14": <OhmGraph point />,
  "science:5:10": ohm("deviceX"), "science:5:13": <ResistorsTwo />, "science:5:14": pop(),
  "science:6:13": ohm("swapped"),
  "science:7:13": magnet(), "science:7:14": chrom(),
  "science:8:13": motor(), "science:8:14": pop(),
  "science:9:13": pop(), "science:9:14": motor(),
  "science:10:13": magnet(), "science:10:14": pop(),
  "science:11:12": wires(), "science:11:13": ohm("deviceA"), "science:11:14": chrom(false, true),
  "science:12:13": motor(), "science:12:14": pop(),
  "science:13:13": wires(),
  "science:14:1": <OhmGraph />, "science:14:10": <WorkChargeGraphs />,
  "science:14:13": ohm("swapped"), "science:14:15": chrom(),
  "science:15:13": <CircuitComponents />, "science:15:14": pop(),

  /* خرائط ورسوم إضافية لأسئلة العلوم: وراثة وحفريات ودوائر ومغناطيسية */
  "science:1:6": coil(), "science:1:7": cobalt(), "science:1:8": wireField(),
  "science:1:9": <ResistorNetwork mode="parallel" count={3} />,
  "science:1:11": chrom(), "science:1:16": rock(), "science:1:18": homo(),
  "science:1:19": fire(), "science:1:22": decay(), "science:1:24": rock(),
  "science:1:25": <SimpleCircuit lamp label="6 V" />,
  "science:1:26": pun(["T", "t"], ["T", "t"], "مربع بانيت لتلقيح نباتين هجينين (Tt × Tt): جاميتات كل أب T وt، املأ المربعات الأربعة بالطرز الجينية للنسل."),
  "science:2:5": <CellsConnection mode="parallel" count={4} />,
  "science:2:6": pun(["Y", "y"], ["Y", "y"], "مربع بانيت لتهجين نباتين بذورهما صفراء هجينة (Yy × Yy): جاميتات كل أب Y وy، املأ المربعات وحدد نسبة البذور الخضراء."),
  "science:2:9": cobalt(), "science:2:10": magnet(), "science:2:12": coil(),
  "science:2:16": rock(), "science:2:17": <ResistorsTwo />, "science:2:18": homo(),
  "science:2:22": rock(), "science:2:24": rock(),
  "science:2:26": pun(["HB", "Hb", "hB", "hb"], ["hb"], "مربع بانيت لصفتين: جاميتات الرجل (HhBb) هي HB وHb وhB وhb، وجاميت المرأة (hhbb) هي hb. املأ المربعات بالطرز الجينية للأبناء."),
  "science:3:3": pun(["A", "a"], ["A", "a"], "مربع بانيت لتزاوج فردين هجينين لصفة ما (Aa × Aa): جاميتات كل فرد A وa، املأ المربعات وحدد نسبة الصفة السائدة النقية."),
  "science:3:6": <SimpleCircuit lamp={false} label="6 Ω" />,
  "science:3:7": fire(), "science:3:8": pop(), "science:3:9": magnet(),
  "science:3:10": <ResistorNetwork mode="parallel" count={3} />,
  "science:3:16": rock(), "science:3:17": rock(), "science:3:18": magnet(),
  "science:3:22": rock(), "science:3:24": rock(),
  "science:3:25": <ResistorNetwork mode="parallel" count={2} label="4 Ω" source="12 V" />,
  "science:3:26": pun(["Y", "y"], ["y", "y"], "مربع بانيت لتزاوج نبات أصفر هجين (Yy) مع نبات أخضر (yy): املأ المربعات وحدد نسبة البذور الصفراء الهجينة."),
  "science:4:2": wireField(),
  "science:4:4": <ResistorNetwork mode="parallel" count={3} />,
  "science:4:5": pun(["A", "a"], ["A", "a"], "مربع بانيت لتزاوج فردين هجينين (Aa × Aa): املأ المربعات وحدد نسبة ظهور الصفة المتنحية."),
  "science:4:10": pop(), "science:4:12": coil(), "science:4:16": homo(),
  "science:4:17": rock(), "science:4:20": fire(), "science:4:22": rock(),
  "science:4:24": rock(),
  "science:5:3": fire(), "science:5:9": coil(), "science:5:11": chrom(),
  "science:5:16": decay(), "science:5:18": rock(), "science:5:21": homo(),
  "science:5:24": rock(), "science:5:25": <SimpleCircuit lamp label="6 V" />,
  "science:5:26": pun(["R", "r"], ["R", "r"], "مربع بانيت لأبوين حاملين لمرض وراثي (Rr × Rr): املأ المربعات وحدد نسبة ولادة طفل مصاب (rr)."),
  "science:6:3": pop(), "science:6:5": coil(), "science:6:6": chrom(),
  "science:6:14": pun(["T", "t"], ["T", "t"], "أكمل مربع بانيت لتلقيح نباتين هجينين من الجيل الأول (Tt × Tt) وحدد نسبة النباتات طويلة الساق."),
  "science:6:16": rock(), "science:6:17": magnet(), "science:6:18": rock(),
  "science:6:22": rock(), "science:6:24": rock(),
  "science:6:25": <ResistorNetwork mode="series" count={3} source="12 V" />,
  "science:6:26": pun(["B", "B"], ["b", "b"], "مربع بانيت لتزاوج رجل بني العينين (BB) مع امرأة زرقاء العينين (bb): املأ المربعات بالطرز الجينية والمظهرية للجيل الناتج."),
  "science:7:7": <CellsConnection mode="parallel" count={4} />,
  "science:7:9": coil(),
  "science:7:10": <ResistorNetwork mode="series" count={3} />,
  "science:7:17": ohm("deviceA"), "science:7:18": rock(), "science:7:19": fire(),
  "science:7:22": decay(), "science:7:24": homo(),
  "science:7:25": <ResistorNetwork mode="parallel" count={4} source="15 V" />,
  "science:7:26": pun(["T", "t"], ["T", "t"], "مربع بانيت لتهجين نباتين طويلَي الساق هجينين (Tt × Tt): املأ المربعات وأوجد نسبة النباتات طويلة الساق."),
  "science:8:3": cobalt(),
  "science:8:7": <ResistorNetwork mode="parallel" count={3} />,
  "science:8:9": wireField(), "science:8:10": coil(), "science:8:17": coil(),
  "science:8:18": rock(), "science:8:22": rock(), "science:8:24": homo(),
  "science:8:27": pun(["Y", "y"], ["y", "y"], "مربع بانيت لتزاوج نبات أصفر هجين (Yy) مع نبات أخضر (yy): املأ المربعات وحدد نسبة البذور الخضراء."),
  "science:9:5": wireField(), "science:9:8": magnet(),
  "science:9:11": <CellsConnection mode="series" count={4} />,
  "science:9:15": homo(), "science:9:17": coil(), "science:9:18": rock(),
  "science:9:21": rock(), "science:9:23": rock(),
  "science:9:27": pun(["HB", "Hb", "hB", "hb"], ["hb"], "مربع بانيت لصفتي الشعر ولون العينين: جاميتات الرجل (HhBb) هي HB وHb وhB وhb، وجاميت المرأة (hhbb) هي hb. املأ المربعات وحدد نسب الطرز المظهرية."),
  "science:10:6": <CellsConnection mode="series" count={4} />,
  "science:10:7": cobalt(), "science:10:11": coil(), "science:10:16": homo(),
  "science:10:18": decay(), "science:10:22": rock(), "science:10:23": rock(),
  "science:10:25": <ResistorNetwork mode="parallel" count={2} label="6 Ω" source="21 V" />,
  "science:10:26": pun(["A", "a"], ["a", "a"], "مربع بانيت لتزاوج نبات هجين ذي أزهار جانبية (Aa) مع نبات ذي أزهار طرفية (aa): املأ المربعات بالطرز الجينية والمظهرية."),
  "science:11:6": pun(["A", "a"], ["A", "a"], "مربع بانيت لتزاوج فردين هجينين (Aa × Aa): املأ المربعات وحدد نسبة ظهور الصفة المتنحية."),
  "science:11:9": <CellsConnection mode="series" count={4} />,
  "science:11:10": wireField(), "science:11:15": rock(), "science:11:17": coil(),
  "science:11:18": rock(), "science:11:20": pop(), "science:11:22": rock(),
  "science:11:24": rock(), "science:11:25": <SimpleCircuit lamp={false} label="R" />,
  "science:11:26": pun(["Y", "Y"], ["y", "y"], "مربع بانيت لتزاوج بذور صفراء نقية (YY) مع بذور خضراء (yy): املأ المربعات بالطرز الجينية والمظهرية للنسل."),
  "science:12:7": chrom(), "science:12:12": coil(), "science:12:16": rock(),
  "science:12:17": ohm("deviceA"), "science:12:18": rock(), "science:12:22": analo(),
  "science:12:24": rock(),
  "science:12:25": <ResistorNetwork mode="series" count={2} label="3 Ω" source="12 V" />,
  "science:12:26": pun(["PA", "Pa", "pA", "pa"], ["pa"], "مربع بانيت لصفتين: جاميتات النبات الهجين للصفتين (PpAa) هي PA وPa وpA وpa، وجاميت النبات الأبيض الطرفي (ppaa) هي pa. املأ المربعات وحدد نسب الطرز المظهرية."),
  "science:13:1": coil(),
  "science:13:3": <CellsConnection mode="series" count={4} />,
  "science:13:4": cobalt(),
  "science:13:9": <ResistorNetwork mode="parallel" count={3} />,
  "science:13:11": chrom(), "science:13:16": rock(), "science:13:17": ohm("deviceA"),
  "science:13:18": rock(), "science:13:19": fire(), "science:13:22": decay(),
  "science:13:25": <SimpleCircuit lamp={false} label="R" />,
  "science:13:26": pun(["A", "a"], ["a", "a"], "مربع بانيت لتهجين نبات ذي أزهار جانبية هجين (Aa) مع نبات ذي أزهار طرفية (aa): املأ المربعات بالطرز الجينية والمظهرية."),
  "science:14:5": pun(["Y", "y"], ["Y", "y"], "مربع بانيت لتهجين نباتين بذورهما صفراء هجينة (Yy × Yy): املأ المربعات وحدد نسبة النباتات ذات البذور الخضراء."),
  "science:14:7": <CellsConnection mode="series" count={4} />,
  "science:14:9": fire(), "science:14:16": rock(), "science:14:18": homo(),
  "science:14:19": coil(), "science:14:23": rock(), "science:14:25": rock(),
  "science:14:28": pun(["P", "P"], ["p", "p"], "مربع بانيت للجيل الأول: أزهار أرجوانية نقية (PP) × أزهار بيضاء نقية (pp). املأ المربعات، ثم فكّر في تزاوج أفراد الجيل الأول (Pp × Pp) للجيل الثاني."),
  "science:15:9": magnet(), "science:15:10": coil(), "science:15:11": chrom(),
  "science:15:12": pun(["Y", "y"], ["Y", "y"], "مربع بانيت لتهجين نباتين بذورهما صفراء هجينة (Yy × Yy): املأ المربعات وحدد نسبة النباتات ذات البذور الخضراء."),
  "science:15:16": analo(), "science:15:17": coil(), "science:15:18": rock(),
  "science:15:20": pop(), "science:15:22": decay(), "science:15:24": rock(),
  "science:15:25": <ResistorNetwork mode="parallel" count={3} source="12 V" />,
  "science:15:27": pun(["T", "t"], ["t", "t"], "مربع بانيت لتلقيح نبات طويل الساق هجين (Tt) مع نبات قصير الساق نقي (tt): املأ المربعات وحدد نسب صفات الجيل الأول."),

  /* Science لغات */
  "scienceen:1:13": <ResistorsParallelCells en />, "scienceen:1:14": pop(true),
  "scienceen:2:13": ohm("deviceY", true), "scienceen:2:14": chrom(true),
  "scienceen:3:13": <FanGenerator en />, "scienceen:3:14": <Punnett en />,
  "scienceen:4:7": wires(true), "scienceen:4:13": magnet(true),
  "scienceen:4:14": pop(true), "scienceen:4:20": chrom(true),
  "scienceen:5:17": <GeologicTime en />, "scienceen:5:18": <Combustion en />,
  "scienceen:6:13": chrom(true), "scienceen:6:14": <OhmGraph en point />,
  "scienceen:7:13": motor(true), "scienceen:7:14": pop(true),
  "scienceen:8:6": ohm("deviceX", true), "scienceen:8:13": pop(true), "scienceen:8:14": motor(true),
  "scienceen:9:6": ohm("deviceX", true), "scienceen:9:13": motor(true, true), "scienceen:9:14": pop(true),
  "scienceen:10:10": ohm("deviceX", true), "scienceen:10:13": <ResistorsTwo en />, "scienceen:10:14": pop(true),
  "scienceen:11:12": wires(true), "scienceen:11:13": ohm("deviceA", true), "scienceen:11:14": chrom(true, true),
  "scienceen:12:13": motor(true), "scienceen:12:14": pop(true),
  "scienceen:13:13": wires(true),
  "scienceen:14:1": <OhmGraph en />, "scienceen:14:10": <WorkChargeGraphs en />,
  "scienceen:14:13": ohm("swapped", true), "scienceen:14:14": chrom(true),
  "scienceen:15:13": <CircuitComponents en />, "scienceen:15:14": pop(true),

  /* التربية الفنية */
  "art:1:7": <ArtFigure variant="mirvat" />, "art:1:8": <ArtFigure variant="leather" />,
  "art:2:7": <ArtFigure variant="treeLines" />,
  "art:3:7": <ArtFigure variant="geoShapes" />,
  "art:4:7": <ArtFigure variant="twoPaintings" />, "art:4:8": <ArtFigure variant="twoPaintings" />,
  "art:5:7": <ArtFigure variant="geoShapesOval" />,
  "art:6:7": <ArtFigure variant="mosaic" />, "art:6:8": <ArtFigure variant="craft" />,
  "art:7:7": <ArtFigure variant="morcos" />, "art:7:8": <ArtFigure variant="vase" />,
  "art:8:8": <ArtFigure variant="paperCrafts" />,
  "art:9:7": <ArtFigure variant="paper" />, "art:9:8": <ArtFigure variant="copyShape" />,
  "art:10:7": <ArtFigure variant="lantern" />,
  /* النماذج الجديدة 16-18 والمواد غير المضافة 11-15 (2026-12-31) */
  "science:16:25": <ResistorNetwork mode="parallel" count={2} />,
  "scienceen:16:25": <ResistorNetwork mode="parallel" count={2} en />,
  "science:16:26": pun(["A", "a"], ["a", "a"], "مربع بانيت للتزاوج بين فرد هجين (Aa) وفرد متنحٍّ (aa): الأمشاج A وa من الهجين، وa وa من المتنحي."),
  "scienceen:16:26": pun(["A", "a"], ["a", "a"], "Punnett square: heterozygous parent (Aa) gametes A, a; recessive parent (aa) gametes a, a."),
  "science:17:9": <OhmGraph />, "scienceen:17:9": <OhmGraph en />,
  "science:17:10": magnet(), "scienceen:17:10": magnet(true),
  "science:17:15": motor(), "scienceen:17:15": motor(true),
  "science:17:16": pop(), "scienceen:17:16": pop(true),
  "science:18:13": motor(), "scienceen:18:13": motor(true),
  "science:18:14": chrom(), "scienceen:18:14": chrom(true),
  "math:16:12": blank(), "math:17:17": blank(), "math:18:15": blank(),
  "mathen:17:17": blank(true),
  "math:16:15": geo({ pts: { A: [90, 45], B: [60, 200], C: [320, 200], D: [185, 200] },
    segs: [["A", "B"], ["B", "C"], ["C", "A"], ["B", "D"]], polys: [["A", "B", "C"]],
    desc: "النقطة D على AC: ‏AD = 9 سم، وDC = 3 سم، والمثلثان BDC وABC متشابهان، والمطلوب طول BC." } as GeoSpec),
  "mathen:16:15": geo({ pts: { A: [90, 45], B: [60, 200], C: [320, 200], D: [185, 200] },
    segs: [["A", "B"], ["B", "C"], ["C", "A"], ["B", "D"]], polys: [["A", "B", "C"]],
    desc: "D lies on AC: AD = 9 cm, DC = 3 cm, triangles BDC and ABC are similar; find BC." } as GeoSpec, true),
  "math:17:14": geo({ pts: { A: [70, 55], B: [300, 55], C: [320, 200], D: [55, 200], M: [188, 128] },
    segs: [["A", "B", "4"], ["B", "C"], ["C", "D"], ["D", "A"], ["A", "C"], ["B", "D"]],
    polys: [["A", "B", "M"], ["C", "D", "M"]],
    desc: "القطران AC وBD يتقاطعان في M: ‏AB = 4 سم، وAM = 6 سم، وBM = 3 سم، وMD = 5 سم، وMC = 10 سم." } as GeoSpec),
  "mathen:17:14": geo({ pts: { A: [70, 55], B: [300, 55], C: [320, 200], D: [55, 200], M: [188, 128] },
    segs: [["A", "B", "4"], ["B", "C"], ["C", "D"], ["D", "A"], ["A", "C"], ["B", "D"]],
    polys: [["A", "B", "M"], ["C", "D", "M"]],
    desc: "Diagonals AC and BD intersect at M: AB = 4 cm, AM = 6 cm, BM = 3 cm, MD = 5 cm, MC = 10 cm." } as GeoSpec, true),
  "math:18:14": geo({ pts: { A: [80, 40], X: [150, 110], Y: [235, 105], E: [235, 205], F: [330, 200] },
    segs: [["A", "E"], ["A", "F"], ["X", "Y", "7"], ["E", "F", "21"]], polys: [["A", "X", "Y"], ["A", "E", "F"]],
    desc: "المثلث AXY صورة المثلث AEF بتمدد مركزه A: ‏XY = 7 سم، وEF = 21 سم، وAX = 5 سم." } as GeoSpec),

  "math:16:6": geo({ pts: { X: [60, 190], Y: [150, 190], Z: [105, 70], K: [230, 190], L: [300, 190], M: [265, 110] },
    segs: [["X", "Y", "8"], ["Y", "Z", "5"], ["Z", "X", "7"], ["K", "L"], ["L", "M"], ["M", "K"]],
    polys: [["X", "Y", "Z"], ["K", "L", "M"]], angles: [["Y", "60°", 30, -6]],
    desc: "المثلثان XYZ وKLM متشابهان: XY = 8 سم، وYZ = 5 سم، وXZ = 7 سم، وقياس زاوية Y يساوي 60°." } as GeoSpec),
  "mathen:16:6": geo({ pts: { X: [60, 190], Y: [150, 190], Z: [105, 70], K: [230, 190], L: [300, 190], M: [265, 110] },
    segs: [["X", "Y", "8"], ["Y", "Z", "5"], ["Z", "X", "7"], ["K", "L"], ["L", "M"], ["M", "K"]],
    polys: [["X", "Y", "Z"], ["K", "L", "M"]], angles: [["Y", "60°", 30, -6]],
    desc: "Triangles XYZ and KLM are similar: XY = 8 cm, YZ = 5 cm, XZ = 7 cm, angle Y = 60°." } as GeoSpec, true),
  "math:16:9": geo({ pts: { A: [80, 60], B: [80, 200], C: [300, 200], D: [300, 60] },
    segs: [["A", "B", "40"], ["B", "C", "30"], ["C", "A"], ["A", "D", "", true]], right: [["B", "A", "C"]],
    polys: [["A", "B", "C"]],
    desc: "المثلث ABC قائم الزاوية في B: ‏AB = 40 سم، وBC = 30 سم، والشعاع AD أفقي موازٍ للقطعة BC، وθ هي الزاوية بين AD والوتر AC." } as GeoSpec),
  "mathen:16:9": geo({ pts: { A: [80, 60], B: [80, 200], C: [300, 200], D: [300, 60] },
    segs: [["A", "B", "40"], ["B", "C", "30"], ["C", "A"], ["A", "D", "", true]], right: [["B", "A", "C"]],
    polys: [["A", "B", "C"]],
    desc: "Triangle ABC is right-angled at B: AB = 40 cm, BC = 30 cm, ray AD is horizontal and parallel to BC, θ is the angle between AD and hypotenuse AC." } as GeoSpec, true),
  "math:17:9": <SlopeLine rise={1} run={3} />, "mathen:17:9": <SlopeLine rise={1} run={3} en />,
  "art:11:7": <ArtFigure variant="paper" />, "art:12:7": <ArtFigure variant="mosaic" />,
  "art:13:7": <ArtFigure variant="geoShapesOval" />, "art:14:7": <ArtFigure variant="vase" />,
  "art:15:7": <ArtFigure variant="lantern" />,
};

export const FIGURE_COUNT =
  Object.keys(FIGURES).length + Object.keys(SOCIAL).length;

export const SCIENCE_FIGURE_COUNT = Object.keys(FIGURES)
  .filter((k) => k.startsWith("science:") || k.startsWith("scienceen:")).length;


/* خرائط الدراسات الاجتماعية الأصلية مقصوصة من ملفات النماذج الاسترشادية
   نفسها بأرقامها كما هي (طلب عبدالعزيز 2026-12-31: الخرائط المرسومة وحشة). */
const SOCIAL_MAPS: Record<string, string> = {};
[map1, map2, map3, map4, map5, map6, map7, map8, map9, map10, map11, map12, map13, null, map15]
  .forEach((src, i) => {
    if (!src) return;
    for (const q of [1, 2, 3]) SOCIAL_MAPS[`social:${i + 1}:${q}`] = src;
  });
SOCIAL_MAPS["social:14:1"] = map141;
SOCIAL_MAPS["social:14:2"] = map142;
SOCIAL_MAPS["social:14:3"] = map143;
SOCIAL_MAPS["social:16:1"] = map16Am;
SOCIAL_MAPS["social:16:2"] = map16Am;
SOCIAL_MAPS["social:16:3"] = map16Au;
for (const q of [1, 2, 3]) {
  SOCIAL_MAPS[`social:17:${q}`] = map17;
  SOCIAL_MAPS[`social:18:${q}`] = map18;
}

function OriginalMap({ src, model }: { src: string; model: number }) {
  return (
    <figure className="mt-3 rounded-2xl border border-[var(--border)] bg-white px-2 py-2">
      <img src={src} loading="lazy"
        alt={`خريطة النموذج الاسترشادي رقم ${model} في الدراسات الاجتماعية بأرقامها الأصلية`}
        className="mx-auto max-h-[520px] w-full object-contain" />
      <figcaption className="mt-2 text-center text-xs font-semibold text-slate-600">
        خريطة النموذج الأصلية بأرقامها كما هي في ملف النموذج الاسترشادي
      </figcaption>
    </figure>
  );
}

export function QuestionFigure({ subject, model, num }:
  { subject: string; model: number; num: string }) {
  const key = `${subject}:${model + 1}:${num}`;
  const original = SOCIAL_MAPS[key];
  if (original) return <OriginalMap src={original} model={model + 1} />;
  const map = SOCIAL[key];
  if (map) return <MapFigure spec={map} />;
  const fig = FIGURES[key];
  return fig ? <>{fig}</> : null;
}

export function hasFigure(subject: string, model: number, num: string): boolean {
  const key = `${subject}:${model + 1}:${num}`;
  return key in FIGURES || key in SOCIAL || key in SOCIAL_MAPS;
}
