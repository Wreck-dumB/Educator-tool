// Renderers for the ready-made printables library (src/lib/printables).
// Everything here is drawn procedurally from static data — SVG paths,
// emoji and seeded randomness — so printing never touches the AI or an
// image service. Seeds come from the sheet id so a sheet always prints
// the same way.

import type { ReactNode } from "react";
import type { SheetSpec, StrokeKind, TraceShape, CutKind } from "@/lib/printables/catalogue";
import { PATH_STROKES } from "@/lib/printables/catalogue";
import type { PrintableTheme, ThemeItem } from "@/lib/printables/themes";
import {
  PIXEL_COLOURS, PIXEL_DESIGNS, DOT_COPY_DESIGNS, PICTURE_SEQUENCES, SOUND_WORDS, SAME_SOUND,
} from "@/lib/printables/designs";
import { DOT_TO_DOT_SHAPES } from "@/lib/dotToDot";
import { CraftSheet } from "./sheetsCraft";
import {
  PlayCardSheet, MiniCardsSheet, HuntSheet, TrackerSheet, WordSearchSheet, ProjectSheet, HighContrastSheet,
  BigShapeSheet, WordTableSheet, FirstThenSheet,
} from "./sheetsAllAges";

// ─── Seeded randomness ────────────────────────────────────────────────────────
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed: number | string) {
  let a = typeof seed === "string" ? hashString(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffle that never leaves any item in its original slot (when n > 1). */
function derange<T>(arr: T[], rng: () => number): T[] {
  if (arr.length < 2) return arr;
  for (let attempt = 0; attempt < 50; attempt++) {
    const out = shuffled(arr, rng);
    if (out.every((v, i) => v !== arr[i])) return out;
  }
  return [...arr.slice(1), arr[0]];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

// ─── Shared page chrome ───────────────────────────────────────────────────────
export function SheetPage({ title, instruction, name, children, showName = true, footer }: {
  title: string; instruction: string; name: string; children: ReactNode; showName?: boolean; footer?: string;
}) {
  return (
    <div className="mx-auto max-w-[820px] px-4 py-6 print:px-0 print:py-2">
      <div className="mb-3 flex items-end justify-between gap-4 rounded-xl bg-coral-light px-5 py-3">
        <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
        {showName && <div className="flex shrink-0 items-end gap-2">
          <span className="text-sm font-semibold text-ink/70">Name:</span>
          {name ? (
            <span className="min-w-[140px] border-b-2 border-ink/30 px-1 text-xl font-bold text-ink">{name}</span>
          ) : (
            <span className="inline-block h-6 w-44 border-b-2 border-dashed border-ink/30" />
          )}
        </div>}
      </div>
      <p className="mb-4 text-center text-base font-semibold text-ink/70">{instruction}</p>
      {children}
      <p className="mt-3 flex justify-between gap-4 text-xs text-ink/70"><span>{footer}</span><span>DR. SparkPlay</span></p>
    </div>
  );
}

const DOTTED = { fill: "none", stroke: "#9a9a9a", strokeWidth: 3, strokeDasharray: "1 8", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const MODEL = { fill: "none", stroke: "#333", strokeWidth: 3.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const CUT = { fill: "none", stroke: "#333", strokeWidth: 4, strokeDasharray: "14 9", strokeLinejoin: "round" as const };

function StartDot({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="6" fill="#43a047" />;
}

// ─── Path geometry ────────────────────────────────────────────────────────────
function polyline(pts: [number, number][]): string {
  return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${r1(x)} ${r1(y)}`).join(" ");
}

function sample(x0: number, x1: number, f: (x: number) => number, step = 4): [number, number][] {
  const pts: [number, number][] = [];
  for (let x = x0; x < x1; x += step) pts.push([x, f(x)]);
  pts.push([x1, f(x1)]);
  return pts;
}

/** A left-to-right path for the "path" stroke kinds and line-cutting strips. */
function linePath(kind: StrokeKind | CutKind, x0: number, x1: number, cy: number, A: number): { d: string; start: [number, number] } {
  const w = x1 - x0;
  switch (kind) {
    case "horizontal":
    case "straight":
      return { d: `M ${x0} ${cy} L ${x1} ${cy}`, start: [x0, cy] };
    case "wave": {
      const period = 120;
      const pts = sample(x0, x1, (x) => cy - A * Math.sin((2 * Math.PI * (x - x0)) / period));
      return { d: polyline(pts), start: pts[0] };
    }
    case "zigzag": {
      const half = 50;
      const pts: [number, number][] = [];
      for (let i = 0, x = x0; x <= x1 + 0.1; i++, x = x0 + i * half) pts.push([Math.min(x, x1), i % 2 === 0 ? cy + A : cy - A]);
      return { d: polyline(pts), start: pts[0] };
    }
    case "arches":
    case "cups": {
      const period = Math.max(80, w / Math.round(w / 100));
      const sign = kind === "arches" ? 1 : -1;
      const pts = sample(x0, x1, (x) => cy + sign * (A - 2 * A * Math.abs(Math.sin((Math.PI * (x - x0)) / period))), 3);
      return { d: polyline(pts), start: pts[0] };
    }
    case "loops": {
      const a = 14, b = 34;
      const T = w / a;
      const pts: [number, number][] = [];
      // Prolate cycloid: the backwards part of each turn (a loop) sits at the
      // top, like joined cursive "l" loops. Starts at the bottom (t = π).
      for (let t = Math.PI; t <= Math.PI + T; t += 0.12) pts.push([x0 + a * (t - Math.PI) - b * Math.sin(t), cy - A * 1.1 * Math.cos(t)]);
      return { d: polyline(pts), start: pts[0] };
    }
    case "steps": {
      const seg = 55;
      const pts: [number, number][] = [[x0, cy + A]];
      let up = true;
      for (let x = x0 + seg; x < x1; x += seg) {
        const yPrev = pts[pts.length - 1][1];
        pts.push([x, yPrev]);
        pts.push([x, up ? cy - A : cy + A]);
        up = !up;
      }
      pts.push([x1, pts[pts.length - 1][1]]);
      return { d: polyline(pts), start: pts[0] };
    }
    case "curve": {
      return { d: `M ${x0} ${cy + A} Q ${(x0 + x1) / 2} ${cy - A * 3} ${x1} ${cy + A}`, start: [x0, cy + A] };
    }
    default:
      return { d: `M ${x0} ${cy} L ${x1} ${cy}`, start: [x0, cy] };
  }
}

function regularPolygon(cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2): [number, number][] {
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rot + (2 * Math.PI * i) / n), cy + r * Math.sin(rot + (2 * Math.PI * i) / n)] as [number, number]);
}

/** Closed outline of a shape centred at (cx, cy), roughly `size` across. */
export function shapePath(shape: TraceShape, cx: number, cy: number, size: number): { d: string; start: [number, number] } {
  const h = size / 2;
  switch (shape) {
    case "circle":
      return { d: `M ${cx} ${cy - h} A ${h} ${h} 0 1 0 ${cx} ${cy + h} A ${h} ${h} 0 1 0 ${cx} ${cy - h}`, start: [cx, cy - h] };
    case "oval": {
      const ry = h * 0.65;
      return { d: `M ${cx} ${cy - ry} A ${h} ${ry} 0 1 0 ${cx} ${cy + ry} A ${h} ${ry} 0 1 0 ${cx} ${cy - ry}`, start: [cx, cy - ry] };
    }
    case "square":
      return { d: `M ${cx - h} ${cy - h} L ${cx - h} ${cy + h} L ${cx + h} ${cy + h} L ${cx + h} ${cy - h} Z`, start: [cx - h, cy - h] };
    case "rectangle": {
      const hh = h * 0.6;
      return { d: `M ${cx - h} ${cy - hh} L ${cx - h} ${cy + hh} L ${cx + h} ${cy + hh} L ${cx + h} ${cy - hh} Z`, start: [cx - h, cy - hh] };
    }
    case "triangle":
      return { d: `M ${cx} ${cy - h} L ${cx - h} ${cy + h * 0.8} L ${cx + h} ${cy + h * 0.8} Z`, start: [cx, cy - h] };
    case "diamond":
      return { d: `M ${cx} ${cy - h} L ${cx - h * 0.7} ${cy} L ${cx} ${cy + h} L ${cx + h * 0.7} ${cy} Z`, start: [cx, cy - h] };
    case "star": {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? h : h * 0.42;
        const ang = -Math.PI / 2 + (Math.PI * i) / 5;
        pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang) + h * 0.08]);
      }
      return { d: `${polyline(pts)} Z`, start: pts[0] };
    }
    case "heart":
      return {
        d: `M ${cx} ${cy - h * 0.45} C ${cx - h * 0.5} ${cy - h * 1.15}, ${cx - h * 1.25} ${cy - h * 0.2}, ${cx} ${cy + h * 0.9} C ${cx + h * 1.25} ${cy - h * 0.2}, ${cx + h * 0.5} ${cy - h * 1.15}, ${cx} ${cy - h * 0.45} Z`,
        start: [cx, cy - h * 0.45],
      };
    case "hexagon": {
      const pts = regularPolygon(cx, cy, h, 6);
      return { d: `${polyline(pts)} Z`, start: pts[0] };
    }
    case "pentagon": {
      const pts = regularPolygon(cx, cy + h * 0.08, h, 5);
      return { d: `${polyline(pts)} Z`, start: pts[0] };
    }
  }
}

function spiralPath(cx: number, cy: number, maxR: number, turns: number): { d: string; start: [number, number]; end: [number, number] } {
  const pts: [number, number][] = [];
  const total = turns * 2 * Math.PI;
  for (let t = 0; t <= total; t += 0.08) {
    const r = (maxR * t) / total;
    pts.push([cx + r * Math.cos(t - Math.PI / 2), cy + r * Math.sin(t - Math.PI / 2)]);
  }
  return { d: polyline(pts), start: pts[0], end: pts[pts.length - 1] };
}

/** Separate strokes (each with its own start dot) for the single-symbol stroke kinds. */
function symbolStrokes(kind: StrokeKind, cx: number, cy: number, S: number): { d: string; start: [number, number] }[] {
  const h = S / 2;
  switch (kind) {
    case "vertical": return [{ d: `M ${cx} ${cy - h} L ${cx} ${cy + h}`, start: [cx, cy - h] }];
    case "diagonal_down": return [{ d: `M ${cx - h * 0.7} ${cy - h} L ${cx + h * 0.7} ${cy + h}`, start: [cx - h * 0.7, cy - h] }];
    case "diagonal_up": return [{ d: `M ${cx + h * 0.7} ${cy - h} L ${cx - h * 0.7} ${cy + h}`, start: [cx + h * 0.7, cy - h] }];
    case "cross": return [
      { d: `M ${cx} ${cy - h} L ${cx} ${cy + h}`, start: [cx, cy - h] },
      { d: `M ${cx - h} ${cy} L ${cx + h} ${cy}`, start: [cx - h, cy] },
    ];
    case "x": return [
      { d: `M ${cx - h * 0.8} ${cy - h} L ${cx + h * 0.8} ${cy + h}`, start: [cx - h * 0.8, cy - h] },
      { d: `M ${cx + h * 0.8} ${cy - h} L ${cx - h * 0.8} ${cy + h}`, start: [cx + h * 0.8, cy - h] },
    ];
    case "circle": return [shapePath("circle", cx, cy, S)];
    case "square": return [shapePath("square", cx, cy, S * 0.9)];
    case "triangle": return [shapePath("triangle", cx, cy, S)];
    case "spiral": {
      const sp = spiralPath(cx, cy, h, 2.5);
      return [{ d: sp.d, start: sp.start }];
    }
    default: return [];
  }
}

// ═══ Renderers ════════════════════════════════════════════════════════════════
interface Ctx { theme: PrintableTheme; seed: string; name?: string }

const W = 760;

function itemAt(theme: PrintableTheme, i: number): ThemeItem {
  return theme.items[((i % theme.items.length) + theme.items.length) % theme.items.length];
}

// ─── Strokes ──────────────────────────────────────────────────────────────────
function StrokesSheet({ rows, ctx }: { rows: StrokeKind[]; ctx: Ctx }) {
  const rowH = 150;
  return (
    <svg viewBox={`0 0 ${W} ${rows.length * rowH}`} width="100%" style={{ display: "block" }} aria-label="Pre-writing tracing rows">
      {rows.map((kind, i) => {
        const y0 = i * rowH;
        const cy = y0 + rowH / 2;
        const sep = i > 0 ? <line x1="0" x2={W} y1={y0} y2={y0} stroke="#eee" strokeWidth="1.5" /> : null;
        if (PATH_STROKES.includes(kind)) {
          const [from, to] = ctx.theme.pairs[i % ctx.theme.pairs.length];
          const { d, start } = linePath(kind, 72, W - 72, cy, 36);
          return (
            <g key={i}>
              {sep}
              <text x="34" y={cy + 15} fontSize="42" textAnchor="middle">{from.emoji}</text>
              <text x={W - 34} y={cy + 15} fontSize="42" textAnchor="middle">{to.emoji}</text>
              <path d={d} {...DOTTED} />
              <StartDot x={start[0]} y={start[1]} />
            </g>
          );
        }
        const cells = 6;
        const cellW = (W - 70) / cells;
        const item = itemAt(ctx.theme, i);
        return (
          <g key={i}>
            {sep}
            <text x="30" y={cy + 14} fontSize="36" textAnchor="middle">{item.emoji}</text>
            {Array.from({ length: cells }, (_, c) => {
              const cx = 70 + cellW * c + cellW / 2;
              const strokes = symbolStrokes(kind, cx, cy, 92);
              return (
                <g key={c}>
                  {strokes.map((s, k) => <path key={k} d={s.d} {...(c === 0 ? MODEL : DOTTED)} />)}
                  {c > 0 && strokes.map((s, k) => <StartDot key={`d${k}`} x={s.start[0]} y={s.start[1]} />)}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ─── Shape trace ──────────────────────────────────────────────────────────────
const SHAPE_NAMES: Record<TraceShape, string> = {
  circle: "circle", square: "square", triangle: "triangle", rectangle: "rectangle", star: "star",
  heart: "heart", oval: "oval", diamond: "diamond", hexagon: "hexagon", pentagon: "pentagon",
};

function ShapeTraceSheet({ shapes }: { shapes: TraceShape[] }) {
  const cols = 3, cellW = W / cols, cellH = 280;
  const rows = Math.ceil(shapes.length / cols);
  return (
    <svg viewBox={`0 0 ${W} ${rows * cellH}`} width="100%" style={{ display: "block" }} aria-label="Shapes to trace">
      {shapes.map((shape, i) => {
        const cx = (i % cols) * cellW + cellW / 2;
        const cy = Math.floor(i / cols) * cellH + 120;
        const { d, start } = shapePath(shape, cx, cy, 180);
        return (
          <g key={i}>
            <path d={d} {...DOTTED} strokeWidth={4} />
            <StartDot x={start[0]} y={start[1]} />
            <text x={cx} y={cy + 140} fontSize="24" textAnchor="middle" fill="#555" fontWeight="bold">{SHAPE_NAMES[shape]}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ─── Cutting ──────────────────────────────────────────────────────────────────
function CuttingSheet({ rows }: { rows: CutKind[] }) {
  const heights = rows.map((k) => (k === "spiral" ? 560 : ["circles", "squares", "triangles", "stars", "hearts"].includes(k) ? 300 : 140));
  const total = heights.reduce((a, b) => a + b, 0);
  const tops = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <svg viewBox={`0 0 ${W} ${total}`} width="100%" style={{ display: "block" }} aria-label="Scissor practice">
      {rows.map((kind, i) => {
        const y0 = tops[i];
        const h = heights[i];
        const cy = y0 + h / 2;
        const strip = <rect x="4" y={y0 + 6} width={W - 8} height={h - 12} rx="10" fill="none" stroke="#ddd" strokeWidth="2" />;
        if (kind === "fringe") {
          return (
            <g key={i}>
              {strip}
              {Array.from({ length: 17 }, (_, k) => {
                const x = 40 + k * 41;
                return <line key={k} x1={x} x2={x} y1={y0 + h - 8} y2={y0 + 40} {...CUT} strokeDasharray="10 7" />;
              })}
              <text x="20" y={y0 + 32} fontSize="22">✂️</text>
            </g>
          );
        }
        if (kind === "spiral") {
          const sp = spiralPath(W / 2, cy, 250, 3.2);
          return (
            <g key={i}>
              <path d={sp.d} {...CUT} />
              <text x={W / 2} y={cy + 14} fontSize="40" textAnchor="middle">🐍</text>
              <text x={sp.end[0] - 34} y={sp.end[1] + 10} fontSize="26">✂️</text>
            </g>
          );
        }
        const shapeFor: Partial<Record<CutKind, TraceShape>> = { circles: "circle", squares: "square", triangles: "triangle", stars: "star", hearts: "heart" };
        const shape = shapeFor[kind];
        if (shape) {
          return (
            <g key={i}>
              {[0, 1, 2].map((k) => {
                const cx = W / 6 + (k * W) / 3;
                const { d, start } = shapePath(shape, cx, cy, 225);
                return (
                  <g key={k}>
                    <path d={d} {...CUT} />
                    <text x={start[0] - 30} y={start[1] + 6} fontSize="22">✂️</text>
                  </g>
                );
              })}
            </g>
          );
        }
        const { d } = linePath(kind, 70, W - 24, cy, 28);
        return (
          <g key={i}>
            {strip}
            <text x="18" y={cy + 10} fontSize="28">✂️</text>
            <path d={d} {...CUT} />
          </g>
        );
      })}
    </svg>
  );
}

// ─── Patterns ─────────────────────────────────────────────────────────────────
function PatternSheet({ rows, ctx }: { rows: { unit: number[]; shown: number }[]; ctx: Ctx }) {
  const TOTAL = 8;
  const answers: ThemeItem[] = [];
  rows.forEach((r) => {
    for (let k = r.shown; k < TOTAL; k++) answers.push(itemAt(ctx.theme, r.unit[k % r.unit.length]));
  });
  const rng = makeRng(ctx.seed);
  const cutStrip = shuffled(answers, rng);
  return (
    <div>
      <div className="flex flex-col gap-5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-center gap-1.5">
            {Array.from({ length: TOTAL }, (_, k) => {
              const shown = k < r.shown;
              return (
                <div key={k} className={`flex h-[74px] w-[74px] items-center justify-center rounded-xl ${shown ? "border-2 border-ink/20" : "border-2 border-dashed border-ink/40 bg-cream/40"}`}>
                  {shown && <span style={{ fontSize: 44, lineHeight: 1 }}>{itemAt(ctx.theme, r.unit[k % r.unit.length]).emoji}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mb-2 mt-8 text-xs font-bold uppercase tracking-widest text-ink/70">✂️ Cut out and glue in the empty boxes — or draw your own</p>
      <div className="flex flex-wrap justify-center gap-1 rounded-xl border-2 border-dashed border-ink/25 p-2">
        {cutStrip.map((it, i) => (
          <div key={i} className="flex h-[60px] w-[60px] items-center justify-center border border-dashed border-ink/30">
            <span style={{ fontSize: 34, lineHeight: 1 }}>{it.emoji}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Ten frames ───────────────────────────────────────────────────────────────
function TenFrame({ filled, emoji }: { filled: number; emoji?: string }) {
  return (
    <div className="grid grid-cols-5 border-[3px] border-ink/70" style={{ width: 5 * 58 + 6 }}>
      {Array.from({ length: 10 }, (_, k) => (
        <div key={k} className="flex h-[58px] w-[58px] items-center justify-center border border-ink/40">
          {k < filled && emoji && <span style={{ fontSize: 34, lineHeight: 1 }}>{emoji}</span>}
        </div>
      ))}
    </div>
  );
}

function TenFrameSheet({ mode, numbers, ctx }: { mode: "count" | "colour"; numbers: number[]; ctx: Ctx }) {
  return (
    <div className="flex flex-col items-center gap-5">
      {numbers.map((n, i) => (
        <div key={i} className="flex items-center gap-8">
          {mode === "colour" && (
            <div className="flex h-[76px] w-[76px] items-center justify-center rounded-xl border-2 border-ink/20 text-5xl font-bold text-ink">{n}</div>
          )}
          <TenFrame filled={mode === "count" ? n : 0} emoji={mode === "count" ? itemAt(ctx.theme, i).emoji : undefined} />
          {mode === "count" && <div className="h-[70px] w-[80px] rounded-xl border-[3px] border-ink/60" aria-label="Write the number" />}
        </div>
      ))}
    </div>
  );
}

// ─── More or fewer ────────────────────────────────────────────────────────────
function MoreLessSheet({ rows, ctx }: { rows: [number, number][]; ctx: Ctx }) {
  return (
    <div className="flex flex-col gap-5">
      {rows.map(([a, b], i) => {
        const emoji = itemAt(ctx.theme, i).emoji;
        const box = (n: number) => (
          <div className="flex h-[150px] flex-1 flex-wrap content-center items-center justify-center gap-1 rounded-2xl border-2 border-ink/25 p-3">
            {Array.from({ length: n }, (_, k) => <span key={k} style={{ fontSize: 34, lineHeight: 1.1 }}>{emoji}</span>)}
          </div>
        );
        return (
          <div key={i} className="flex items-center gap-4">
            {box(a)}
            <span className="text-sm font-bold text-ink/70">or</span>
            {box(b)}
          </div>
        );
      })}
    </div>
  );
}

// ─── I spy and count ──────────────────────────────────────────────────────────
function scatter(n: number, rng: () => number, w: number, h: number, margin: number, minDist: number): [number, number][] {
  const pts: [number, number][] = [];
  let tries = 0;
  let dist = minDist;
  while (pts.length < n) {
    const p: [number, number] = [margin + rng() * (w - 2 * margin), margin + rng() * (h - 2 * margin)];
    if (pts.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) >= dist)) pts.push(p);
    if (++tries % 400 === 0) dist *= 0.9; // relax if the area gets crowded
  }
  return pts;
}

function CountSceneSheet({ counts, ctx }: { counts: number[]; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const items = counts.flatMap((c, i) => Array.from({ length: c }, () => itemAt(ctx.theme, i)));
  const order = shuffled(items, rng);
  const sceneH = 470;
  const pts = scatter(order.length, rng, W, sceneH, 40, 78);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${sceneH}`} width="100%" style={{ display: "block" }} aria-label="Picture scene to count">
        <rect x="2" y="2" width={W - 4} height={sceneH - 4} rx="18" fill="none" stroke="#ccc" strokeWidth="3" />
        {order.map((it, i) => (
          <text key={i} x={pts[i][0]} y={pts[i][1] + 16} fontSize="44" textAnchor="middle">{it.emoji}</text>
        ))}
      </svg>
      <div className="mt-5 flex flex-wrap justify-center gap-4">
        {counts.map((_, i) => {
          const it = itemAt(ctx.theme, i);
          return (
            <div key={i} className="flex items-center gap-3 rounded-xl border-2 border-ink/20 px-3 py-2">
              <span style={{ fontSize: 38, lineHeight: 1 }}>{it.emoji}</span>
              <div className="h-[54px] w-[62px] rounded-lg border-[3px] border-ink/60" aria-label={`How many ${it.label}?`} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Shadow match ─────────────────────────────────────────────────────────────
function ShadowMatchSheet({ count, ctx }: { count: number; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const items = ctx.theme.items.slice(0, count);
  const shadows = derange(items, rng);
  const cell = "flex h-[104px] w-[120px] items-center justify-center rounded-2xl border-2 border-ink/20";
  return (
    <div className="flex flex-col gap-4">
      {items.map((it, i) => (
        <div key={i} className="flex items-center">
          <div className={cell}><span style={{ fontSize: 64, lineHeight: 1 }}>{it.emoji}</span></div>
          <div className="ml-2 h-3 w-3 rounded-full bg-ink/60" />
          <div className="flex-1" />
          <div className="mr-2 h-3 w-3 rounded-full bg-ink/60" />
          <div className={cell}>
            <span style={{ fontSize: 64, lineHeight: 1, filter: "brightness(0)", opacity: 0.85 }} aria-label={`Shadow of ${shadows[i].label}`}>{shadows[i].emoji}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Sequencing ───────────────────────────────────────────────────────────────
function SequenceSheet({ sequenceId, ctx }: { sequenceId: string; ctx: Ctx }) {
  const seq = PICTURE_SEQUENCES.find((s) => s.id === sequenceId) ?? PICTURE_SEQUENCES[0];
  const rng = makeRng(ctx.seed);
  const cards = derange(seq.steps, rng);
  const size = seq.steps.length > 4 ? 138 : 168;
  const card = (children: ReactNode, dashed: boolean, key: number) => (
    <div key={key} className={`flex flex-col items-center justify-center gap-2 rounded-xl p-2 text-center ${dashed ? "border-2 border-dashed border-ink/40" : "border-2 border-ink/25"}`} style={{ width: size, height: size }}>
      {children}
    </div>
  );
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ink/70">✂️ Cut out the pictures</p>
      <div className="flex justify-center gap-2">
        {cards.map((s, i) => card(
          <>
            <span style={{ fontSize: size * 0.4, lineHeight: 1 }}>{s.emoji}</span>
            <span className="text-sm font-semibold leading-tight text-ink/70">{s.caption}</span>
          </>, true, i,
        ))}
      </div>
      <p className="mb-2 mt-10 text-xs font-bold uppercase tracking-widest text-ink/70">🖌 Glue them in order</p>
      <div className="flex justify-center gap-2">
        {seq.steps.map((_, i) => card(
          <span className="text-4xl font-bold text-ink/70">{i + 1}</span>, false, i,
        ))}
      </div>
      <div className="mt-6 flex justify-center gap-2 text-sm font-semibold text-ink/70">
        {seq.steps.map((_, i) => (
          <span key={i} style={{ width: size }} className="text-center">{i === 0 ? "First" : i === seq.steps.length - 1 ? "Last" : "Next"}</span>
        ))}
      </div>
    </div>
  );
}

// ─── Size order ───────────────────────────────────────────────────────────────
function SizeOrderSheet({ mode, ctx }: { mode: "biggest" | "smallest" | "order"; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const sizes = [26, 48, 76];
  return (
    <div className="flex flex-col gap-3">
      {[0, 1, 2, 3, 4].map((i) => {
        const it = itemAt(ctx.theme, i);
        const order = shuffled(sizes, rng);
        return (
          <div key={i} className="flex items-end justify-around rounded-2xl border-2 border-ink/15 px-4 py-2">
            {order.map((sz, k) => (
              <div key={k} className="flex flex-col items-center gap-2">
                <div className="flex h-[80px] items-end"><span style={{ fontSize: sz, lineHeight: 1 }}>{it.emoji}</span></div>
                {mode === "order" && <div className="h-[40px] w-[48px] rounded-lg border-[3px] border-ink/50" />}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ─── Pixel pictures: colour by number + symmetry ──────────────────────────────
function PixelSheet({ mode, designId }: { mode: "code" | "symmetry"; designId: string }) {
  const design = PIXEL_DESIGNS.find((d) => d.id === designId) ?? PIXEL_DESIGNS[0];
  const cols = design.rows[0].length;
  const rows = design.rows.length;
  const cell = Math.min(52, Math.floor(600 / cols), Math.floor(620 / rows));
  const used = Array.from(new Set(design.rows.join("").replace(/\./g, "").split(""))).sort();
  const half = Math.floor(cols / 2); // columns [0, half) are shown filled; middle column too when odd
  const shownCol = (c: number) => c < half || (cols % 2 === 1 && c === half);
  const gw = cols * cell, gh = rows * cell;
  return (
    <div className="flex flex-col items-center">
      <div className="mb-5 flex flex-wrap justify-center gap-3">
        {used.map((k) => (
          <div key={k} className="flex items-center gap-2 rounded-lg border border-ink/15 px-2 py-1">
            <span className="text-lg font-bold text-ink">{k}</span>
            <span className="inline-block h-6 w-6 rounded border border-ink/30" style={{ background: PIXEL_COLOURS[k].hex }} />
            <span className="text-sm font-semibold text-ink/70">{PIXEL_COLOURS[k].name}</span>
          </div>
        ))}
      </div>
      <svg viewBox={`-2 -2 ${gw + 4} ${gh + 4}`} width={Math.min(gw + 4, 680)} style={{ display: "block" }} aria-label={`${design.label} grid`}>
        {design.rows.map((row, r) =>
          row.split("").map((ch, c) => {
            const x = c * cell, y = r * cell;
            const fill = mode === "symmetry" && shownCol(c) && ch !== "." ? PIXEL_COLOURS[ch].hex : "#fff";
            return (
              <g key={`${r}-${c}`}>
                <rect x={x} y={y} width={cell} height={cell} fill={fill} stroke="#9a9a9a" strokeWidth="1.2" />
                {mode === "code" && ch !== "." && (
                  <text x={x + cell / 2} y={y + cell / 2 + cell * 0.14} fontSize={cell * 0.4} textAnchor="middle" fill="#888">{ch}</text>
                )}
              </g>
            );
          }),
        )}
        {mode === "symmetry" && (
          <line x1={(cols / 2) * cell} x2={(cols / 2) * cell} y1={-2} y2={gh + 2} stroke="#e53935" strokeWidth="3" strokeDasharray="8 6" />
        )}
      </svg>
      {mode === "symmetry" && <p className="mt-3 text-sm text-ink/70">The red dashed line is the mirror line.</p>}
    </div>
  );
}

// ─── Copy the dots ────────────────────────────────────────────────────────────
function DotGrid({ size, segments, gap }: { size: number; segments?: [number, number, number, number][]; gap: number }) {
  const pad = 14;
  const span = (size - 1) * gap;
  return (
    <svg viewBox={`0 0 ${span + pad * 2} ${span + pad * 2}`} width={span + pad * 2} style={{ display: "block" }}>
      <rect x="1" y="1" width={span + pad * 2 - 2} height={span + pad * 2 - 2} rx="10" fill="none" stroke="#ddd" strokeWidth="2" />
      {segments?.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={pad + x1 * gap} y1={pad + y1 * gap} x2={pad + x2 * gap} y2={pad + y2 * gap} stroke="#333" strokeWidth="4" strokeLinecap="round" />
      ))}
      {Array.from({ length: size * size }, (_, i) => (
        <circle key={i} cx={pad + (i % size) * gap} cy={pad + Math.floor(i / size) * gap} r="6" fill="#555" />
      ))}
    </svg>
  );
}

function CopyDotsSheet({ designIds }: { designIds: string[] }) {
  return (
    <div className="flex flex-col items-center gap-5">
      {designIds.map((id, i) => {
        const d = DOT_COPY_DESIGNS.find((x) => x.id === id);
        if (!d) return null;
        const gap = d.size === 3 ? 62 : 46;
        return (
          <div key={i} className="flex items-center gap-10">
            <DotGrid size={d.size} segments={d.segments} gap={gap} />
            <span className="text-3xl text-ink/70">→</span>
            <DotGrid size={d.size} gap={gap} />
          </div>
        );
      })}
    </div>
  );
}

// ─── Beginning sounds ─────────────────────────────────────────────────────────
function BeginningSoundSheet({ letters, ctx }: { letters: string[]; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const items = letters.slice(0, 8).map((l, i) => {
    const words = SOUND_WORDS[l] ?? [];
    const word = words[Math.floor(rng() * words.length)] ?? { emoji: "❓", word: l };
    // Never offer a letter that can also make this picture's first sound (cat → c or k)
    const ok = (x: string) => x !== l && !SAME_SOUND.some((g) => g.includes(l) && g.includes(x));
    const others = shuffled(letters.filter(ok), rng).slice(0, 2);
    for (let k = 0; others.length < 2; k++) {
      const x = "abdfghjlmnoprtuvwz"[(i * 7 + k * 3) % 18];
      if (ok(x) && !others.includes(x)) others.push(x);
    }
    return { letter: l, word, choices: shuffled([l, ...others], rng) };
  });
  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        {items.map((it, i) => (
          <div key={i} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-ink/20 px-4 py-5">
            <span style={{ fontSize: 84, lineHeight: 1 }}>{it.word.emoji}</span>
            <div className="flex gap-2">
              {it.choices.map((c, k) => (
                <span key={k} className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-2 border-ink/30 text-4xl font-bold text-ink">{c}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-ink/70">
        For the educator — the pictures are: {items.map((it) => it.word.word).join(", ")}.
      </p>
    </div>
  );
}

// ─── Letter / number hunt ─────────────────────────────────────────────────────
function SymbolHuntSheet({ target, pool, ctx }: { target: string; pool: string; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const cols = 8, rows = 7, n = cols * rows;
  const others = pool.split("").filter((c) => c !== target);
  const targets = 12 + Math.floor(rng() * 4);
  const cells = shuffled(
    [...Array.from({ length: targets }, () => target), ...Array.from({ length: n - targets }, () => others[Math.floor(rng() * others.length)])],
    rng,
  );
  return (
    <div className="flex flex-col items-center">
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold text-ink/70">Find this one:</span>
        <span className="flex h-[64px] w-[64px] items-center justify-center rounded-xl border-[3px] border-ink/60 text-5xl font-bold text-ink">{target}</span>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 76px)` }}>
        {cells.map((c, i) => (
          <div key={i} className="flex h-[70px] items-center justify-center rounded-full border border-ink/15 text-4xl text-ink">{c}</div>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-3">
        <span className="text-base font-semibold text-ink/70">I found</span>
        <span className="inline-block h-[48px] w-[64px] rounded-lg border-[3px] border-ink/50" />
      </div>
    </div>
  );
}

// ─── Playdough mats ───────────────────────────────────────────────────────────
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function PlaydoughSheet({ text }: { text: string }) {
  const n = /^\d+$/.test(text) ? parseInt(text, 10) : null;
  const fontSize = text.length > 1 ? 330 : 420;
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 760 460" width="100%" style={{ display: "block" }} aria-label={`Playdough outline of ${text}`}>
        <rect x="2" y="2" width="756" height="456" rx="24" fill="none" stroke="#ddd" strokeWidth="3" />
        <text x="380" y="390" fontSize={fontSize} textAnchor="middle" fill="#fff" stroke="#333" strokeWidth="4" fontWeight="bold"
          style={{ fontFamily: "var(--font-trace), var(--font-andika), sans-serif" }}>{text}</text>
      </svg>
      {n !== null && (
        <>
          <p className="mt-4 text-2xl font-bold text-ink">{NUMBER_WORDS[n] ?? n}</p>
          {n > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-3" style={{ maxWidth: 560 }}>
              {Array.from({ length: n }, (_, k) => (
                <span key={k} className="inline-block h-[70px] w-[70px] rounded-full border-[3px] border-dashed border-ink/40" />
              ))}
            </div>
          )}
        </>
      )}
      <p className="mt-4 text-center text-sm text-ink/70">Tip: slip the page into a plastic sleeve or laminate it so it can be used again and again.</p>
    </div>
  );
}

// ─── Sticker dots ─────────────────────────────────────────────────────────────
function StickerDotsSheet({ shapeId }: { shapeId: string }) {
  const shape = DOT_TO_DOT_SHAPES.find((s) => s.id === shapeId) ?? DOT_TO_DOT_SHAPES[0];
  const size = 640, pad = 50, scale = (size - pad * 2) / 100;
  const pts = shape.points.map(([x, y]) => [pad + x * scale, pad + y * scale] as [number, number]);
  const loop = shape.closed !== false ? [...pts, pts[0]] : pts;
  const dots: [number, number][] = [];
  const spacing = 42;
  for (let i = 0; i < loop.length - 1; i++) {
    const [ax, ay] = loop[i], [bx, by] = loop[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.round(len / spacing));
    for (let k = 0; k < steps; k++) dots.push([ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps]);
  }
  if (shape.closed === false) dots.push(pts[pts.length - 1]);
  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} width="88%" style={{ display: "block" }} aria-label={`Sticker dots ${shape.label}`}>
        <path d={polyline(loop)} fill="none" stroke="#e2e2e2" strokeWidth="3" />
        {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="15" fill="#fff" stroke="#666" strokeWidth="2.5" />)}
      </svg>
      <p className="mt-2 text-lg font-bold text-ink/70">{shape.label}</p>
    </div>
  );
}

// ─── Shape hunt ───────────────────────────────────────────────────────────────
const HUNT_COLOURS: Partial<Record<TraceShape, { name: string; hex: string }>> = {
  circle: { name: "red", hex: "#e53935" }, square: { name: "blue", hex: "#1e88e5" }, triangle: { name: "yellow", hex: "#fdd835" },
  star: { name: "green", hex: "#43a047" }, heart: { name: "pink", hex: "#f06292" }, rectangle: { name: "orange", hex: "#fb8c00" },
  oval: { name: "purple", hex: "#8e24aa" }, diamond: { name: "brown", hex: "#795548" },
};

function ShapeHuntSheet({ shapes, ctx }: { shapes: TraceShape[]; ctx: Ctx }) {
  const rng = makeRng(ctx.seed);
  const counts = shapes.map(() => 3 + Math.floor(rng() * 4));
  const list = shuffled(shapes.flatMap((s, i) => Array.from({ length: counts[i] }, () => s)), rng);
  const sceneH = 480;
  const pts = scatter(list.length, rng, W, sceneH, 55, 96);
  return (
    <div>
      <div className="mb-4 flex flex-wrap justify-center gap-3">
        {shapes.map((s) => {
          const { d } = shapePath(s, 20, 20, 30);
          const col = HUNT_COLOURS[s] ?? { name: "any colour", hex: "#999" };
          return (
            <div key={s} className="flex items-center gap-2 rounded-xl border-2 border-ink/15 px-3 py-1.5">
              <svg viewBox="0 0 40 40" width="34"><path d={d} fill={col.hex} stroke="#333" strokeWidth="1.5" /></svg>
              <span className="text-sm font-semibold text-ink/70">{SHAPE_NAMES[s]} = {col.name}</span>
              <span className="ml-1 inline-block h-[36px] w-[44px] rounded-md border-[3px] border-ink/50" aria-label={`How many ${SHAPE_NAMES[s]}s?`} />
            </div>
          );
        })}
      </div>
      <svg viewBox={`0 0 ${W} ${sceneH}`} width="100%" style={{ display: "block" }} aria-label="Shapes to find and colour">
        <rect x="2" y="2" width={W - 4} height={sceneH - 4} rx="18" fill="none" stroke="#ccc" strokeWidth="3" />
        {list.map((s, i) => {
          const sz = 50 + rng() * 34;
          const rot = s === "circle" ? 0 : Math.round((rng() - 0.5) * 50);
          const { d } = shapePath(s, pts[i][0], pts[i][1], sz);
          return <path key={i} d={d} fill="#fff" stroke="#333" strokeWidth="3" transform={`rotate(${rot} ${r1(pts[i][0])} ${r1(pts[i][1])})`} />;
        })}
      </svg>
    </div>
  );
}

// ─── Grid maze ────────────────────────────────────────────────────────────────
function buildMaze(size: number, seed: number) {
  const rng = makeRng(seed);
  // walls[r][c] = { right, bottom } — true means the wall is standing
  const walls = Array.from({ length: size }, () => Array.from({ length: size }, () => ({ right: true, bottom: true })));
  const seen = Array.from({ length: size }, () => Array(size).fill(false));
  const stack: [number, number][] = [[0, 0]];
  seen[0][0] = true;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options = ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as [number, number][])
      .filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < size && nc < size && !seen[nr][nc]);
    if (!options.length) { stack.pop(); continue; }
    const [nr, nc] = options[Math.floor(rng() * options.length)];
    if (nr === r) walls[r][Math.min(c, nc)].right = false;
    else walls[Math.min(r, nr)][c].bottom = false;
    seen[nr][nc] = true;
    stack.push([nr, nc]);
  }
  return walls;
}

function GridMazeSheet({ size, seed, ctx }: { size: number; seed: number; ctx: Ctx }) {
  const walls = buildMaze(size, seed);
  const cell = Math.min(110, Math.floor(560 / size));
  const span = cell * size;
  const ox = (W - span) / 2, oy = 20;
  const [from, to] = ctx.theme.pairs[seed % ctx.theme.pairs.length];
  const lines: string[] = [];
  // Outer walls, leaving the entrance (top-left, left side) and exit (bottom-right, right side) open
  lines.push(`M ${ox} ${oy} L ${ox + span} ${oy}`);
  lines.push(`M ${ox} ${oy + span} L ${ox + span} ${oy + span}`);
  lines.push(`M ${ox} ${oy + cell} L ${ox} ${oy + span}`);
  lines.push(`M ${ox + span} ${oy} L ${ox + span} ${oy + span - cell}`);
  walls.forEach((row, r) => row.forEach((w, c) => {
    const x = ox + c * cell, y = oy + r * cell;
    if (w.right && c < size - 1) lines.push(`M ${x + cell} ${y} L ${x + cell} ${y + cell}`);
    if (w.bottom && r < size - 1) lines.push(`M ${x} ${y + cell} L ${x + cell} ${y + cell}`);
  }));
  const emoji = Math.min(56, cell * 0.7);
  return (
    <svg viewBox={`0 0 ${W} ${span + 40}`} width="100%" style={{ display: "block" }} aria-label="Maze">
      <path d={lines.join(" ")} stroke="#333" strokeWidth="5" strokeLinecap="round" fill="none" />
      <text x={ox - emoji * 0.65} y={oy + cell / 2 + emoji * 0.35} fontSize={emoji} textAnchor="middle">{from.emoji}</text>
      <text x={ox + span + emoji * 0.65} y={oy + span - cell / 2 + emoji * 0.35} fontSize={emoji} textAnchor="middle">{to.emoji}</text>
      <StartDot x={ox + 8} y={oy + cell / 2} />
    </svg>
  );
}

// ─── Draw and count ───────────────────────────────────────────────────────────
function DrawAndCountSheet({ numbers }: { numbers: number[] }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {numbers.map((n, i) => (
        <div key={i} className="relative h-[250px] rounded-2xl border-2 border-ink/25">
          <span className="absolute left-3 top-1 text-5xl font-bold text-ink">{n}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────
export function instructionFor(spec: SheetSpec, theme: PrintableTheme): string {
  switch (spec.kind) {
    case "strokes": return "✏️ Start at the green dot and trace the dotted lines.";
    case "shape_trace": return "✏️ Trace each shape from the green dot, say its name, then colour it in.";
    case "cutting": return "✂️ Cut along the thick dashed lines. Keep your thumb on top!";
    case "pattern": return "🔁 Say each pattern out loud. What comes next? Draw or glue it in.";
    case "ten_frame": return spec.mode === "count" ? "🔢 Count the pictures in each ten frame. Write how many." : "🖍 Colour that many boxes in each ten frame.";
    case "more_less": return spec.mode === "more" ? "⭕ Circle the box with MORE in each row." : "⭕ Circle the box with FEWER in each row.";
    case "count_scene": return `🔎 Find and count each picture in the scene. Write how many in the boxes.`;
    case "shadow_match": return "✏️ Draw a line from each picture to its shadow.";
    case "sequence": return "✂️ Cut out the pictures. Glue them in the right order and tell the story.";
    case "size_order": return spec.mode === "order" ? "1️⃣ Write 1, 2, 3 under each picture: smallest to biggest." : `⭕ Circle the ${spec.mode} one in each row.`;
    case "pixel": return spec.mode === "code" ? "🖍 Colour each square using the colour key." : "🪞 Colour the empty side to match — like a mirror.";
    case "copy_dots": return "✏️ Copy the lines onto the empty dots.";
    case "beginning_sound": return "🗣 Say the name of each picture. Circle the sound it starts with.";
    case "symbol_hunt": return `🔎 Colour every ${spec.target} you can find.`;
    case "playdough": return /^\d+$/.test(spec.text) && spec.text !== "0"
      ? `🖐 Roll playdough snakes to make the number. Roll ${spec.text} balls for the circles.`
      : "🖐 Roll playdough snakes and lay them on the outline.";
    case "sticker_dots": return "🟡 Put a sticker, a dab of paint or a pom-pom on every dot.";
    case "shape_hunt": return "🖍 Colour the shapes using the key. Count how many of each.";
    case "grid_maze": {
      const [from, to] = theme.pairs[spec.seed % theme.pairs.length];
      return `🧭 Help the ${from.label} find the way to the ${to.label}.`;
    }
    case "draw_and_count": return "✏️ Draw that many things in each box — dots, balls, flowers, anything!";
    case "play_card": return spec.card.returnSlip
      ? "🏡 A play idea to try at home — no special toys needed. Have fun together!"
      : "🧑‍🏫 Read it through, set up, then follow the children's lead.";
    case "mini_cards": return spec.cards.every((c) => c.lines.length === 0)
      ? "✂️ Picture cards: cut out, laminate and use to show, choose or talk."
      : "✂️ Cut out the cards. Children can pick one, or keep the set on a ring.";
    case "hunt": return spec.mode === "bingo"
      ? "🔎 Find each one and colour or tick its square. Three in a row is bingo — can you fill the card?"
      : "🔎 Find each one and tick the circle.";
    case "tracker": return "✅ Tick or colour a box each time you do it.";
    case "word_search": return "🔎 Find and circle each word. Tick it off the list.";
    case "project": return "🛠️ Plan it, build it, test it, make it better. Work as a team!";
    case "high_contrast": return "👶 Black-and-white cards for newborns and young babies to look at.";
    case "big_shape": return "🖍️ Scribble, paint, dab or stick stickers inside the big shape.";
    case "word_table": return "✏️ Fill in the table. Ask for help with any words.";
    case "first_then": return "➜ Put a picture in each box: first we…, then we…";
    case "craft": return "✂️ Solid line = cut · dashed line = fold · grey tab = glue. Colour it in first!";
  }
}

export function SheetBody({ spec, ctx }: { spec: SheetSpec; ctx: Ctx }) {
  switch (spec.kind) {
    case "strokes": return <StrokesSheet rows={spec.rows} ctx={ctx} />;
    case "shape_trace": return <ShapeTraceSheet shapes={spec.shapes} />;
    case "cutting": return <CuttingSheet rows={spec.rows} />;
    case "pattern": return <PatternSheet rows={spec.rows} ctx={ctx} />;
    case "ten_frame": return <TenFrameSheet mode={spec.mode} numbers={spec.numbers} ctx={ctx} />;
    case "more_less": return <MoreLessSheet rows={spec.rows} ctx={ctx} />;
    case "count_scene": return <CountSceneSheet counts={spec.counts} ctx={ctx} />;
    case "shadow_match": return <ShadowMatchSheet count={spec.count} ctx={ctx} />;
    case "sequence": return <SequenceSheet sequenceId={spec.sequenceId} ctx={ctx} />;
    case "size_order": return <SizeOrderSheet mode={spec.mode} ctx={ctx} />;
    case "pixel": return <PixelSheet mode={spec.mode} designId={spec.designId} />;
    case "copy_dots": return <CopyDotsSheet designIds={spec.designIds} />;
    case "beginning_sound": return <BeginningSoundSheet letters={spec.letters} ctx={ctx} />;
    case "symbol_hunt": return <SymbolHuntSheet target={spec.target} pool={spec.pool} ctx={ctx} />;
    case "playdough": return <PlaydoughSheet text={spec.text} />;
    case "sticker_dots": return <StickerDotsSheet shapeId={spec.shapeId} />;
    case "shape_hunt": return <ShapeHuntSheet shapes={spec.shapes} ctx={ctx} />;
    case "grid_maze": return <GridMazeSheet size={spec.size} seed={spec.seed} ctx={ctx} />;
    case "draw_and_count": return <DrawAndCountSheet numbers={spec.numbers} />;
    case "play_card": return <PlayCardSheet card={spec.card} />;
    case "mini_cards": return <MiniCardsSheet cards={spec.cards} note={spec.note} />;
    case "hunt": return <HuntSheet mode={spec.mode} items={spec.items} note={spec.note} />;
    case "tracker": return <TrackerSheet rows={spec.rows} columns={spec.columns} note={spec.note} />;
    case "word_search": return <WordSearchSheet words={spec.words} size={spec.size} seed={ctx.seed} />;
    case "project": return <ProjectSheet brief={spec.brief} />;
    case "high_contrast": return <HighContrastSheet patterns={spec.patterns} />;
    case "big_shape": return <BigShapeSheet shapes={spec.shapes} label={spec.label} />;
    case "word_table": return <WordTableSheet columns={spec.columns} rows={spec.rows} note={spec.note} />;
    case "first_then": return <FirstThenSheet />;
    case "craft": return <CraftSheet craft={spec.craft} need={spec.need} steps={spec.steps} name={ctx.name} />;
  }
}
