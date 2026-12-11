// Craft templates for the ready-to-print library (src/lib/printables/crafts.ts):
// masks, crowns, headbands, glasses, puppets, stand-ups, fold-up boxes and
// vehicles, cards, lanterns, baskets, decorations and more. Everything is drawn
// here from simple shapes (plus the hand-drawn picture library as colour-in
// outlines), so no AI and no credits. Solid line = cut, dashed = fold,
// grey tab = glue.

import { createElement, type ReactNode } from "react";
import type { CraftSpec, MaskAnimal, EarStyle, OrnamentShape } from "@/lib/printables/catalogue";
import { CLIPART_ITEMS } from "@/lib/clipart";

const INK = "#1a1a1a";
const GLUE_FILL = "#e6e6e6";
const DETAIL = { fill: "none", stroke: "#444", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const HOLE = { fill: "#d0d0d0", stroke: INK, strokeWidth: 3 };
const FONT = "inherit";

type P = [number, number];
type Attr = Record<string, string | number | undefined>;
/** A piece of a silhouette. `sw` makes it a thick stroked line (antennae, antlers). */
interface Part { t: "circle" | "ellipse" | "path" | "rect" | "polygon"; a: Attr; fill?: string; sw?: number }

const C = (cx: number, cy: number, r: number): Part => ({ t: "circle", a: { cx, cy, r } });
const E = (cx: number, cy: number, rx: number, ry: number, rot = 0): Part =>
  ({ t: "ellipse", a: { cx, cy, rx, ry, transform: rot ? `rotate(${rot} ${cx} ${cy})` : undefined } });
const Pa = (d: string, fill?: string): Part => ({ t: "path", a: { d }, fill });
const R = (x: number, y: number, width: number, height: number, rx = 0, fill?: string): Part =>
  ({ t: "rect", a: { x, y, width, height, rx }, fill });
const Pg = (points: string, fill?: string): Part => ({ t: "polygon", a: { points }, fill });
const Ln = (d: string, sw: number): Part => ({ t: "path", a: { d }, sw });

const clean = (a: Attr) => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined));

/**
 * Draws overlapping pieces as ONE cut-out shape: every piece outlined thick,
 * then every piece filled on top, so only the outside edge stays visible.
 */
function Union({ parts, sw = 6 }: { parts: Part[]; sw?: number }) {
  return (
    <g>
      {parts.map((p, i) => createElement(p.t, {
        key: `o${i}`, ...clean(p.a), strokeLinejoin: "round", strokeLinecap: "round",
        ...(p.sw ? { fill: "none", stroke: INK, strokeWidth: p.sw + sw } : { fill: INK, stroke: INK, strokeWidth: sw }),
      }))}
      {parts.map((p, i) => createElement(p.t, {
        key: `f${i}`, ...clean(p.a), strokeLinecap: "round",
        ...(p.sw ? { fill: "none", stroke: "#fff", strokeWidth: p.sw } : { fill: p.fill ?? "#fff", stroke: "none" }),
      }))}
    </g>
  );
}

/** A glue tab on edge a→b. Walk the shape clockwise and the tab lands outside. */
function tab(a: P, b: P, d = 24): Part {
  const [ax, ay] = a, [bx, by] = b;
  const L = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / L, uy = (by - ay) / L, nx = uy, ny = -ux;
  const i = Math.min(d * 0.8, L / 4);
  const pts: P[] = [a, [ax + nx * d + ux * i, ay + ny * d + uy * i], [bx + nx * d - ux * i, by + ny * d - uy * i], b];
  return Pg(pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(",")).join(" "), GLUE_FILL);
}

function TabLabels({ tabs }: { tabs: [P, P, number?][] }) {
  return (
    <g>
      {tabs.map(([a, b, d = 24], k) => {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 45) return null;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
        const mx = (a[0] + b[0]) / 2 + uy * d / 2, my = (a[1] + b[1]) / 2 - ux * d / 2;
        let ang = (Math.atan2(uy, ux) * 180) / Math.PI;
        if (ang > 90 || ang < -90) ang += 180;
        return <text key={k} x={mx} y={my} fontSize={11} fill="#777" textAnchor="middle" dominantBaseline="central"
          fontFamily={FONT} transform={`rotate(${Math.round(ang)} ${mx} ${my})`}>glue</text>;
      })}
    </g>
  );
}

/** Dashed fold line. */
function Fold({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#555" strokeWidth={2} strokeDasharray="9 7" />;
}
const folds = (ls: [number, number, number, number][]) => ls.map(([x1, y1, x2, y2], i) => <Fold key={i} x1={x1} y1={y1} x2={x2} y2={y2} />);

/** A solid line to cut into the paper (slits, rotor cuts). */
function Cut({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={3} strokeLinecap="round" />;
}

/** A colour-in outline of a picture from the hand-drawn library. The PNG is opaque white, so keep its square inside the cut line. */
function Pic({ id, x, y, s }: { id: string; x: number; y: number; s: number }) {
  return <image href={`/api/clipart/outline/${id}`} x={x - s / 2} y={y - s / 2} width={s} height={s} preserveAspectRatio="xMidYMid meet" />;
}

function T({ x, y, size = 18, weight = 700, children, fill = "#333", anchor = "middle" }: {
  x: number; y: number; size?: number; weight?: number; children: ReactNode; fill?: string; anchor?: "middle" | "start" | "end";
}) {
  return <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} dominantBaseline="central" fontFamily={FONT}>{children}</text>;
}

function starPts(cx: number, cy: number, R1: number, r: number, n = 5, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? R1 : r;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${Math.round((cx + rad * Math.cos(a)) * 10) / 10},${Math.round((cy + rad * Math.sin(a)) * 10) / 10}`);
  }
  return pts.join(" ");
}

function heartD(cx: number, cy: number, s: number): string {
  const f = (v: number) => Math.round(v * 10) / 10;
  const X = (k: number) => f(cx + s * k), Y = (k: number) => f(cy + s * k);
  return `M ${X(0)} ${Y(0.35)} C ${X(-0.1)} ${Y(0.25)} ${X(-0.5)} ${Y(0.05)} ${X(-0.5)} ${Y(-0.15)} `
    + `C ${X(-0.5)} ${Y(-0.4)} ${X(-0.15)} ${Y(-0.45)} ${X(0)} ${Y(-0.22)} `
    + `C ${X(0.15)} ${Y(-0.45)} ${X(0.5)} ${Y(-0.4)} ${X(0.5)} ${Y(-0.15)} `
    + `C ${X(0.5)} ${Y(0.05)} ${X(0.1)} ${Y(0.25)} ${X(0)} ${Y(0.35)} Z`;
}

function PunchHole({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={8} fill="#fff" stroke={INK} strokeWidth={2.5} />;
}

const whiskers = (cx: number, y: number, s: -1 | 1) => (
  <path {...DETAIL} d={`M ${cx + s * 55} ${y} L ${cx + s * 150} ${y - 20} M ${cx + s * 55} ${y + 12} L ${cx + s * 155} ${y + 12} M ${cx + s * 55} ${y + 24} L ${cx + s * 150} ${y + 44}`} />
);

// ═══ Masks ════════════════════════════════════════════════════════════════════
interface MaskDef { fx?: number; fy?: number; rx: number; ry: number; sil: Part[]; det: ReactNode; noFace?: boolean; tabDx?: number; eyeY?: number }

function maskDef(a: MaskAnimal, cx: number, cy: number): MaskDef {
  const sides = [-1, 1] as const;
  const eyeY = cy - 15;
  switch (a) {
    case "koala": return {
      rx: 200, ry: 165, sil: sides.map((s) => C(cx + s * 190, cy - 120, 95)),
      det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 215} cy={cy - 150} r={50} />)}
        <ellipse {...DETAIL} cx={cx} cy={cy + 45} rx={42} ry={58} />
        <path {...DETAIL} d={`M ${cx - 30} ${cy + 122} Q ${cx} ${cy + 140} ${cx + 30} ${cy + 122}`} /></>,
    };
    case "kangaroo": return {
      rx: 185, ry: 160,
      sil: sides.map((s) => Pa(`M ${cx + s * 50} ${cy - 120} Q ${cx + s * 70} ${cy - 260} ${cx + s * 140} ${cy - 320} Q ${cx + s * 160} ${cy - 220} ${cx + s * 140} ${cy - 110} Z`)),
      det: <>{sides.map((s) => <path key={s} {...DETAIL} d={`M ${cx + s * 85} ${cy - 160} Q ${cx + s * 95} ${cy - 240} ${cx + s * 135} ${cy - 285} Q ${cx + s * 140} ${cy - 220} ${cx + s * 128} ${cy - 160}`} />)}
        <path {...DETAIL} d={`M ${cx - 28} ${cy + 55} Q ${cx} ${cy + 45} ${cx + 28} ${cy + 55} Q ${cx + 20} ${cy + 85} ${cx} ${cy + 88} Q ${cx - 20} ${cy + 85} ${cx - 28} ${cy + 55} Z`} />
        <path {...DETAIL} d={`M ${cx} ${cy + 88} L ${cx} ${cy + 106} M ${cx - 30} ${cy + 115} Q ${cx - 15} ${cy + 126} ${cx} ${cy + 106} Q ${cx + 15} ${cy + 126} ${cx + 30} ${cy + 115}`} /></>,
    };
    case "lion": {
      const mane = Array.from({ length: 20 }, (_, i) => {
        const t = (i / 20) * Math.PI * 2;
        return C(cx + Math.cos(t) * 192, cy + Math.sin(t) * 160, 46);
      });
      return {
        rx: 175, ry: 155, sil: [...mane, ...sides.map((s) => C(cx + s * 125, cy - 135, 38))],
        det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 132} cy={cy - 143} r={17} />)}
          <path {...DETAIL} d={`M ${cx - 30} ${cy + 40} L ${cx + 30} ${cy + 40} L ${cx} ${cy + 70} Z M ${cx} ${cy + 70} L ${cx} ${cy + 90} M ${cx - 35} ${cy + 100} Q ${cx - 17} ${cy + 112} ${cx} ${cy + 90} Q ${cx + 17} ${cy + 112} ${cx + 35} ${cy + 100}`} />
          {sides.flatMap((s) => [[45, 75], [62, 64], [62, 86]].map(([dx, dy]) => <circle key={`${s}${dx}${dy}`} cx={cx + s * dx} cy={cy + dy} r={3.5} fill="#444" />))}</>,
      };
    }
    case "frog": return {
      fy: cy + 20, rx: 210, ry: 120, sil: sides.map((s) => C(cx + s * 90, eyeY - 25, 85)),
      det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 90} cy={eyeY} r={58} />)}
        <path {...DETAIL} d={`M ${cx - 150} ${cy + 75} Q ${cx} ${cy + 150} ${cx + 150} ${cy + 75}`} />
        {sides.map((s) => <circle key={`n${s}`} cx={cx + s * 18} cy={cy + 50} r={5} fill="#444" />)}</>,
    };
    case "cat":
    case "tiger": return {
      rx: 190, ry: 160,
      sil: sides.map((s) => Pa(`M ${cx + s * 175} ${cy - 50} L ${cx + s * 150} ${cy - 260} L ${cx + s * 40} ${cy - 150} Z`)),
      det: <>{sides.map((s) => <path key={s} {...DETAIL} d={`M ${cx + s * 150} ${cy - 160} L ${cx + s * 147} ${cy - 230} L ${cx + s * 95} ${cy - 175}`} />)}
        <path {...DETAIL} d={`M ${cx - 22} ${cy + 40} L ${cx + 22} ${cy + 40} L ${cx} ${cy + 62} Z M ${cx} ${cy + 62} L ${cx} ${cy + 78} M ${cx - 30} ${cy + 88} Q ${cx - 15} ${cy + 98} ${cx} ${cy + 78} Q ${cx + 15} ${cy + 98} ${cx + 30} ${cy + 88}`} />
        {sides.map((s) => <g key={`w${s}`}>{whiskers(cx, cy + 55, s)}</g>)}
        {a === "tiger" && <>
          <path {...DETAIL} d={`M ${cx - 14} ${cy - 155} L ${cx} ${cy - 95} L ${cx + 14} ${cy - 155}`} />
          {sides.map((s) => <path key={`s${s}`} {...DETAIL} d={`M ${cx + s * 62} ${cy - 150} L ${cx + s * 48} ${cy - 105} L ${cx + s * 36} ${cy - 154} M ${cx + s * 188} ${cy + 5} L ${cx + s * 130} ${cy + 18} L ${cx + s * 186} ${cy + 32} M ${cx + s * 180} ${cy + 55} L ${cx + s * 120} ${cy + 70} L ${cx + s * 172} ${cy + 85}`} />)}
        </>}</>,
    };
    case "dog": return {
      rx: 180, ry: 165, sil: sides.map((s) => E(cx + s * 185, cy + 10, 55, 130, s * -18)),
      det: <><ellipse {...DETAIL} cx={cx} cy={cy + 50} rx={38} ry={26} />
        <path {...DETAIL} d={`M ${cx} ${cy + 76} L ${cx} ${cy + 95} M ${cx - 35} ${cy + 100} Q ${cx - 17} ${cy + 115} ${cx} ${cy + 95} Q ${cx + 17} ${cy + 115} ${cx + 35} ${cy + 100} M ${cx - 15} ${cy + 107} Q ${cx - 16} ${cy + 140} ${cx} ${cy + 140} Q ${cx + 16} ${cy + 140} ${cx + 15} ${cy + 107}`} />
        <ellipse {...DETAIL} cx={cx - 88} cy={eyeY} rx={70} ry={56} /></>,
    };
    case "bear": return {
      rx: 190, ry: 165, sil: sides.map((s) => C(cx + s * 150, cy - 130, 58)),
      det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 160} cy={cy - 142} r={27} />)}
        <ellipse {...DETAIL} cx={cx} cy={cy + 65} rx={80} ry={60} />
        <ellipse {...DETAIL} cx={cx} cy={cy + 40} rx={30} ry={20} />
        <path {...DETAIL} d={`M ${cx} ${cy + 60} L ${cx} ${cy + 80} M ${cx - 25} ${cy + 92} Q ${cx - 12} ${cy + 100} ${cx} ${cy + 80} Q ${cx + 12} ${cy + 100} ${cx + 25} ${cy + 92}`} /></>,
    };
    case "bunny": return {
      rx: 175, ry: 160, sil: sides.map((s) => E(cx + s * 70, cy - 250, 45, 120, s * 8)),
      det: <>{sides.map((s) => <ellipse key={s} {...DETAIL} cx={cx + s * 72} cy={cy - 262} rx={20} ry={85} transform={`rotate(${s * 8} ${cx + s * 72} ${cy - 262})`} />)}
        <path {...DETAIL} d={`M ${cx - 16} ${cy + 40} L ${cx + 16} ${cy + 40} L ${cx} ${cy + 56} Z M ${cx} ${cy + 56} L ${cx} ${cy + 70} M ${cx - 28} ${cy + 78} Q ${cx - 14} ${cy + 86} ${cx} ${cy + 70} Q ${cx + 14} ${cy + 86} ${cx + 28} ${cy + 78} M ${cx - 16} ${cy + 81} L ${cx - 16} ${cy + 106} L ${cx + 16} ${cy + 106} L ${cx + 16} ${cy + 81} M ${cx} ${cy + 82} L ${cx} ${cy + 106}`} />
        {sides.map((s) => <g key={`w${s}`}>{whiskers(cx, cy + 50, s)}</g>)}</>,
    };
    case "mouse": return {
      rx: 170, ry: 150, sil: sides.map((s) => C(cx + s * 170, cy - 140, 85)),
      det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 185} cy={cy - 160} r={50} />)}
        <circle {...DETAIL} cx={cx} cy={cy + 48} r={18} />
        <path {...DETAIL} d={`M ${cx} ${cy + 66} L ${cx} ${cy + 80} M ${cx - 25} ${cy + 88} Q ${cx - 12} ${cy + 96} ${cx} ${cy + 80} Q ${cx + 12} ${cy + 96} ${cx + 25} ${cy + 88}`} />
        {sides.map((s) => <g key={`w${s}`}>{whiskers(cx, cy + 45, s)}</g>)}</>,
    };
    case "owl": return {
      rx: 190, ry: 175,
      sil: sides.map((s) => Pa(`M ${cx + s * 180} ${cy - 60} L ${cx + s * 165} ${cy - 235} L ${cx + s * 70} ${cy - 155} Z`)),
      det: <>{sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 88} cy={eyeY} r={72} />)}
        <path {...DETAIL} d={`M ${cx} ${cy + 15} L ${cx + 22} ${cy + 48} L ${cx} ${cy + 92} L ${cx - 22} ${cy + 48} Z`} />
        <path {...DETAIL} d={`M ${cx - 40} ${cy - 150} L ${cx - 20} ${cy - 132} L ${cx} ${cy - 150} L ${cx + 20} ${cy - 132} L ${cx + 40} ${cy - 150}`} />
        <path {...DETAIL} d={`M ${cx - 60} ${cy + 120} L ${cx - 40} ${cy + 138} L ${cx - 20} ${cy + 120} M ${cx + 20} ${cy + 120} L ${cx + 40} ${cy + 138} L ${cx + 60} ${cy + 120}`} /></>,
    };
    case "dinosaur": {
      const spikes = [-3, -2, -1, 0, 1, 2, 3].map((k) => {
        const t = ((-90 + k * 22) * Math.PI) / 180, w = (8 * Math.PI) / 180;
        const pt = (ang: number, sx: number, sy: number) => `${Math.round(cx + Math.cos(ang) * sx)},${Math.round(cy + Math.sin(ang) * sy)}`;
        return Pg(`${pt(t - w, 190, 150)} ${pt(t, 270, 235)} ${pt(t + w, 190, 150)}`);
      });
      const teeth = [-90, -60, -30, 0, 30, 60, 90].map((x) => {
        const t = (x + 120) / 240, y = cy + 100 + 80 * t * (1 - t);
        return `M ${cx + x - 10} ${y} L ${cx + x} ${y + 16} L ${cx + x + 10} ${y}`;
      }).join(" ");
      return {
        rx: 200, ry: 160, sil: spikes,
        det: <>{[-1, 1].map((s) => <circle key={s} {...DETAIL} cx={cx + s * 25} cy={cy + 50} r={9} />)}
          <path {...DETAIL} d={`M ${cx - 120} ${cy + 100} Q ${cx} ${cy + 140} ${cx + 120} ${cy + 100} ${teeth}`} />
          {[[-30, -110, 14], [25, -125, 10], [60, -95, 12], [-70, -95, 9]].map(([dx, dy, r]) => <circle key={`${dx}`} {...DETAIL} cx={cx + dx} cy={cy + dy} r={r} />)}</>,
      };
    }
    case "echidna": {
      const spikes = Array.from({ length: 11 }, (_, i) => {
        const k = i - 5, t = ((-90 + k * 16) * Math.PI) / 180, w = (5 * Math.PI) / 180;
        const pt = (ang: number, sx: number, sy: number) => `${Math.round(cx + Math.cos(ang) * sx)},${Math.round(cy + Math.sin(ang) * sy)}`;
        return Pg(`${pt(t - w, 175, 145)} ${pt(t, 250, 225)} ${pt(t + w, 175, 145)}`);
      });
      return {
        rx: 185, ry: 155, sil: [...spikes, R(cx - 30, cy + 40, 60, 160, 28)],
        det: <><path {...DETAIL} d={`M ${cx - 30} ${cy + 70} L ${cx - 30} ${cy + 172} Q ${cx - 30} ${cy + 200} ${cx} ${cy + 200} Q ${cx + 30} ${cy + 200} ${cx + 30} ${cy + 172} L ${cx + 30} ${cy + 70}`} />
          {[-1, 1].map((s) => <circle key={s} cx={cx + s * 10} cy={cy + 186} r={4} fill="#444" />)}</>,
      };
    }
    case "platypus": return {
      rx: 180, ry: 150, sil: [E(cx, cy + 120, 130, 70)],
      det: <><path {...DETAIL} d={`M ${cx - 130} ${cy + 120} A 130 70 0 0 1 ${cx + 130} ${cy + 120}`} />
        {[-1, 1].map((s) => <circle key={s} cx={cx + s * 25} cy={cy + 92} r={6} fill="#444" />)}</>,
    };
    case "butterfly": return {
      noFace: true, rx: 0, ry: 0, tabDx: 262,
      sil: [
        E(cx - 130, cy - 60, 140, 110, -20), E(cx + 130, cy - 60, 140, 110, 20),
        E(cx - 100, cy + 90, 95, 80, 25), E(cx + 100, cy + 90, 95, 80, -25),
        E(cx, cy + 10, 26, 140),
        ...sides.flatMap((s) => [Ln(`M ${cx + s * 10} ${cy - 120} Q ${cx + s * 40} ${cy - 220} ${cx + s * 90} ${cy - 250}`, 14), C(cx + s * 90, cy - 252, 18)]),
      ],
      det: <>{sides.map((s) => <g key={s}><circle {...DETAIL} cx={cx + s * 195} cy={cy - 100} r={30} />
        <circle {...DETAIL} cx={cx + s * 110} cy={cy + 105} r={28} />
        <circle {...DETAIL} cx={cx + s * 165} cy={cy + 5} r={14} /></g>)}
        <ellipse {...DETAIL} cx={cx} cy={cy + 10} rx={26} ry={140} /></>,
    };
    case "superhero": return {
      noFace: true, rx: 0, ry: 0, tabDx: 228,
      sil: [Pa(`M ${cx - 230} ${eyeY - 10} Q ${cx - 200} ${eyeY - 90} ${cx - 100} ${eyeY - 80} Q ${cx - 40} ${eyeY - 75} ${cx} ${eyeY - 45} Q ${cx + 40} ${eyeY - 75} ${cx + 100} ${eyeY - 80} Q ${cx + 200} ${eyeY - 90} ${cx + 230} ${eyeY - 10} Q ${cx + 200} ${eyeY + 70} ${cx + 100} ${eyeY + 70} Q ${cx + 40} ${eyeY + 70} ${cx} ${eyeY + 30} Q ${cx - 40} ${eyeY + 70} ${cx - 100} ${eyeY + 70} Q ${cx - 200} ${eyeY + 70} ${cx - 230} ${eyeY - 10} Z`)],
      det: <path {...DETAIL} d={`M ${cx - 205} ${eyeY - 12} Q ${cx - 180} ${eyeY - 68} ${cx - 100} ${eyeY - 62}`} />,
    };
  }
}

/** How far each mask reaches above and below its centre, before scaling (for a snug page). */
const MASK_EXTENT: Record<MaskAnimal, [number, number]> = {
  koala: [218, 168], kangaroo: [322, 162], lion: [208, 208], frog: [128, 142], cat: [262, 162], tiger: [262, 162],
  dog: [168, 168], bear: [190, 168], bunny: [374, 162], mouse: [228, 152], owl: [238, 178], dinosaur: [238, 162],
  echidna: [228, 202], platypus: [152, 192], butterfly: [272, 182], superhero: [0, 0],
};

function MaskArt({ animal }: { animal: MaskAnimal }) {
  const cx = 350, cy = animal === "superhero" ? 200 : 380, eyeY = cy - 15;
  const d = maskDef(animal, cx, cy);
  const fy = d.fy ?? cy;
  const dx = d.tabDx ?? d.rx * Math.sqrt(Math.max(0, 1 - ((eyeY - fy) / d.ry) ** 2));
  const straps = [R(cx - dx - 62, eyeY - 26, 82, 52, 10), R(cx + dx - 20, eyeY - 26, 82, 52, 10)];
  const face = d.noFace ? [] : [E(cx, fy, d.rx, d.ry)];
  const badge = animal === "superhero";
  // Bigger masks fit a child's face better; the butterfly is already as wide as the page.
  const k = badge || animal === "butterfly" ? 1 : 1.12;
  const [up, down] = MASK_EXTENT[animal];
  const viewBox = badge ? "0 0 700 560" : `0 ${Math.round(cy - up * k - 14)} 700 ${Math.round((up + down) * k + 28)}`;
  return (
    <svg viewBox={viewBox} className="w-full" role="img" aria-label={`${animal} mask template`}>
      <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`}>
      <Union parts={[...straps, ...d.sil, ...face]} />
      {d.det}
      {[-1, 1].map((s) => <ellipse key={s} {...HOLE} cx={cx + s * 88} cy={eyeY} rx={badge ? 46 : 40} ry={badge ? 32 : 28} />)}
      <PunchHole x={cx - dx - 36} y={eyeY} /><PunchHole x={cx + dx + 36} y={eyeY} />
      {badge && <>
        <Union parts={[C(cx, 420, 100)]} />
        <circle {...DETAIL} cx={cx} cy={420} r={80} />
        <polygon {...DETAIL} points={starPts(cx, 425, 55, 24)} />
        <T x={cx} y={300} size={15} weight={600} fill="#666">Cut out the badge too: tape it to your top</T>
      </>}
      </g>
    </svg>
  );
}

// ═══ Crowns and headbands ═════════════════════════════════════════════════════
function crownParts(x0: number, y0: number, w: number, style: "points" | "stars" | "hearts" | "waves"): { parts: Part[]; det: ReactNode } {
  const n = 5, step = w / n, base = y0 + 160, valley = y0 + 92;
  const parts: Part[] = [];
  const det: ReactNode[] = [];
  if (style === "waves") {
    let d = `M ${x0} ${base} L ${x0} ${valley}`;
    for (let i = 0; i < n; i++) d += ` Q ${x0 + (i + 0.5) * step} ${y0 - 8} ${x0 + (i + 1) * step} ${valley}`;
    parts.push(Pa(`${d} L ${x0 + w} ${base} Z`));
    for (let i = 0; i < n; i++) det.push(<circle key={i} {...DETAIL} cx={x0 + (i + 0.5) * step} cy={y0 + 62} r={13} />);
  } else {
    let d = `M ${x0} ${base} L ${x0} ${valley}`;
    for (let i = 0; i < n; i++) d += ` L ${x0 + (i + 0.5) * step} ${y0 + 32} L ${x0 + (i + 1) * step} ${valley}`;
    parts.push(Pa(`${d} L ${x0 + w} ${base} Z`));
    for (let i = 0; i < n; i++) {
      const tx = x0 + (i + 0.5) * step;
      if (style === "points") parts.push(C(tx, y0 + 27, 15));
      if (style === "stars") parts.push(Pg(starPts(tx, y0 + 25, 31, 14)));
      if (style === "hearts") parts.push(Pa(heartD(tx, y0 + 27, 56)));
      det.push(<polygon key={i} {...DETAIL} points={`${tx},${valley - 26} ${tx + 12},${valley - 11} ${tx},${valley + 4} ${tx - 12},${valley - 11}`} />);
    }
  }
  det.push(<line key="band" {...DETAIL} x1={x0 + 4} y1={valley + 14} x2={x0 + w - 4} y2={valley + 14} />);
  return { parts, det };
}

function CrownArt({ style, label, label2, name }: { style: "points" | "stars" | "hearts" | "waves"; label?: string; label2?: string; name?: string }) {
  // Three crown pieces (16.5 cm each, 49 cm together) plus a plain strip to
  // make up a child's head (about 50–53 cm), trimmed to fit.
  const x0 = 22, w = 640, strip = 543;
  const fill = (s?: string) => (s ?? "").replace("{name}", name ?? "").trim();
  const pieces = [8, 186, 364].map((y0) => ({ y0, ...crownParts(x0, y0, w, style) }));
  const jewels: Part[] = [C(80, 668, 24), Pg(starPts(170, 670, 30, 13)), Pa(heartD(260, 673, 56)), Pg("350,640 378,670 350,700 322,670"),
    C(440, 668, 24), Pg(starPts(530, 670, 30, 13)), Pa(heartD(620, 673, 56))];
  const stripTab: [P, P, number] = [[x0 + w, strip], [x0 + w, strip + 50], 34];
  return (
    <svg viewBox="0 0 700 712" className="w-full" role="img" aria-label="Crown template">
      {pieces.map(({ y0, parts, det }, k) => {
        const tabs: [P, P, number][] = [[[x0 + w, y0 + 92], [x0 + w, y0 + 160], 34]];
        const text = fill(k === 0 ? label : k === 1 ? label2 : undefined);
        return (
          <g key={y0}>
            <Union parts={[...parts, ...tabs.map(([a, b, d]) => tab(a, b, d))]} />
            <TabLabels tabs={tabs} />
            {folds([[x0 + w, y0 + 92, x0 + w, y0 + 160]])}
            {det}
            {text && <T x={x0 + w / 2} y={y0 + 133} size={text.length > 22 ? 22 : 27}>{text}</T>}
          </g>
        );
      })}
      <Union parts={[R(x0, strip, w, 50), tab(...stripTab)]} />
      <TabLabels tabs={[stripTab]} />
      {folds([[x0 + w, strip, x0 + w, strip + 50]])}
      <T x={x0 + w / 2} y={strip + 25} size={14} weight={600} fill="#777">extra strip: add it if needed, then trim to fit</T>
      <T x={350} y={620} size={14} weight={600} fill="#666">Jewels to colour, cut out and stick on</T>
      <Union parts={jewels} />
    </svg>
  );
}

function earParts(style: EarStyle, cx: number, top: number, x0 = 22, bw = 640): { parts: Part[]; det: ReactNode } {
  const sides = [-1, 1] as const;
  switch (style) {
    case "bunny": return {
      parts: sides.map((s) => E(cx + s * 60, top - 120, 40, 130, s * 10)),
      det: sides.map((s) => <ellipse key={s} {...DETAIL} cx={cx + s * 62} cy={top - 128} rx={18} ry={88} transform={`rotate(${s * 10} ${cx + s * 62} ${top - 128})`} />),
    };
    case "cat": return {
      parts: sides.map((s) => Pa(`M ${cx + s * 160} ${top + 10} L ${cx + s * 120} ${top - 130} L ${cx + s * 45} ${top + 10} Z`)),
      det: sides.map((s) => <path key={s} {...DETAIL} d={`M ${cx + s * 140} ${top - 8} L ${cx + s * 119} ${top - 95} L ${cx + s * 72} ${top - 8}`} />),
    };
    case "koala": return {
      parts: sides.map((s) => C(cx + s * 150, top - 50, 80)),
      det: sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 150} cy={top - 62} r={45} />),
    };
    case "bear": return {
      parts: sides.map((s) => C(cx + s * 130, top - 30, 58)),
      det: sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 130} cy={top - 40} r={28} />),
    };
    case "mouse": return {
      parts: sides.map((s) => C(cx + s * 140, top - 55, 85)),
      det: sides.map((s) => <circle key={s} {...DETAIL} cx={cx + s * 140} cy={top - 64} r={50} />),
    };
    case "kangaroo": return {
      parts: sides.map((s) => Pa(`M ${cx + s * 40} ${top + 10} Q ${cx + s * 50} ${top - 120} ${cx + s * 110} ${top - 200} Q ${cx + s * 135} ${top - 100} ${cx + s * 125} ${top + 10} Z`)),
      det: sides.map((s) => <path key={s} {...DETAIL} d={`M ${cx + s * 70} ${top - 10} Q ${cx + s * 75} ${top - 110} ${cx + s * 108} ${top - 165} Q ${cx + s * 118} ${top - 90} ${cx + s * 108} ${top - 10}`} />),
    };
    case "reindeer": return {
      parts: sides.flatMap((s) => [
        Ln(`M ${cx + s * 70} ${top + 10} Q ${cx + s * 100} ${top - 90} ${cx + s * 170} ${top - 200}`, 22),
        Ln(`M ${cx + s * 96} ${top - 60} Q ${cx + s * 60} ${top - 110} ${cx + s * 55} ${top - 160}`, 18),
        Ln(`M ${cx + s * 140} ${top - 145} Q ${cx + s * 115} ${top - 190} ${cx + s * 118} ${top - 235}`, 16),
        E(cx + s * 160, top - 5, 42, 18, s * -20),
      ]),
      det: null,
    };
    case "bee": return {
      parts: sides.flatMap((s) => [Ln(`M ${cx + s * 40} ${top + 10} Q ${cx + s * 50} ${top - 80} ${cx + s * 110} ${top - 150}`, 12), C(cx + s * 112, top - 160, 28)]),
      det: sides.map((s) => <path key={s} {...DETAIL} d={`M ${cx + s * 96} ${top - 172} Q ${cx + s * 112} ${top - 182} ${cx + s * 128} ${top - 172}`} />),
    };
    case "dinosaur": return {
      parts: Array.from({ length: 9 }, (_, i) => {
        const x = x0 + (i * bw) / 9, w = bw / 9;
        return Pg(`${x + 2},${top + 5} ${x + w / 2},${top - 85} ${x + w - 2},${top + 5}`);
      }),
      det: Array.from({ length: 9 }, (_, i) => {
        const x = x0 + (i * bw) / 9 + bw / 18;
        return <line key={i} {...DETAIL} x1={x} y1={top - 55} x2={x} y2={top - 10} />;
      }),
    };
    case "unicorn": return {
      parts: [Pa(`M ${cx - 42} ${top + 10} L ${cx} ${top - 210} L ${cx + 42} ${top + 10} Z`),
        ...sides.map((s) => Pa(`M ${cx + s * 150} ${top + 10} L ${cx + s * 125} ${top - 90} L ${cx + s * 85} ${top + 10} Z`))],
      det: <path {...DETAIL} d={`M ${cx - 32} ${top - 30} L ${cx + 34} ${top - 50} M ${cx - 23} ${top - 75} L ${cx + 25} ${top - 95} M ${cx - 15} ${top - 120} L ${cx + 16} ${top - 138} M ${cx - 7} ${top - 162} L ${cx + 8} ${top - 175}`} />,
    };
  }
}

function HeadbandArt({ ears, label, name }: { ears: EarStyle; label?: string; name?: string }) {
  // Four strips of 16.5 cm (66 cm together): join them, fit round the head, trim the extra.
  const x0 = 22, w = 640, top = 290, h = 70, extra = [400, 500, 600];
  const { parts, det } = earParts(ears, x0 + w / 2, top, x0, w);
  const text = (label ?? "").replace("{name}", name ?? "").trim();
  return (
    <svg viewBox="0 0 700 680" className="w-full" role="img" aria-label="Headband template">
      {[top, ...extra].map((y) => {
        const tabs: [P, P, number][] = [[[x0 + w, y], [x0 + w, y + h], 34]];
        return (
          <g key={y}>
            <Union parts={[...(y === top ? parts : []), R(x0, y, w, h), ...tabs.map(([a, b, d]) => tab(a, b, d))]} />
            <TabLabels tabs={tabs} />
            {folds([[x0 + w, y, x0 + w, y + h]])}
          </g>
        );
      })}
      {det}
      {text && <T x={x0 + w / 2} y={top + h / 2 + 4} size={28}>{text}</T>}
      <T x={350} y={383} size={14} weight={600} fill="#666">Join the strips end to end, fit round the head, then trim the extra</T>
    </svg>
  );
}

// ═══ Glasses ═══════════════════════════════════════════════════════════════════
function GlassesArt({ style }: { style: "round" | "star" | "heart" | "sunnies" }) {
  const cx = 350, cy = 165, sep = 120, hw = 100;
  const sides = [-1, 1] as const;
  const outer = (x: number): Part => {
    switch (style) {
      case "round": return C(x, cy, 92);
      case "star": return Pg(starPts(x, cy + 8, 118, 62));
      case "heart": return Pa(heartD(x, cy + 15, 215));
      case "sunnies": return R(x - 100, cy - 70, 200, 140, 40);
    }
  };
  const hole = (x: number) => {
    switch (style) {
      case "round": return <circle key={x} {...HOLE} cx={x} cy={cy} r={64} />;
      case "star": return <circle key={x} {...HOLE} cx={x} cy={cy + 6} r={48} />;
      case "heart": return <path key={x} {...HOLE} d={heartD(x, cy + 12, 140)} />;
      case "sunnies": return <rect key={x} {...HOLE} x={x - 78} y={cy - 50} width={156} height={100} rx={28} />;
    }
  };
  const hinge = sides.map((s) => R(s < 0 ? cx - sep - hw - 30 : cx + sep + hw - 40, cy - 22, 70, 44, 6));
  const foldX = (s: number) => cx + s * (sep + hw + 4);
  // The second arm's ear hook bends the other way, so both hooks curl down once fitted.
  const arm = (y: number, flip: boolean) => flip
    ? Pa(`M 90 ${y + 40} L 560 ${y + 40} Q 640 ${y + 40} 655 ${y - 30} L 632 ${y - 40} Q 618 ${y} 560 ${y} L 90 ${y} Z`)
    : Pa(`M 90 ${y} L 560 ${y} Q 640 ${y} 655 ${y + 70} L 632 ${y + 80} Q 618 ${y + 40} 560 ${y + 40} L 90 ${y + 40} Z`);
  const armTabs: [P, P, number][] = [[[90, 370], [90, 330], 30], [[90, 520], [90, 480], 30]];
  const armWords = style === "sunnies" ? ["Slip  Slop  Slap", "Seek  Slide"] : ["", ""];
  return (
    <svg viewBox="0 0 700 590" className="w-full" role="img" aria-label="Paper glasses template">
      <Union parts={[...hinge, ...sides.map((s) => outer(cx + s * sep)), R(cx - 40, cy - 30, 80, 28, 8)]} />
      {sides.map((s) => hole(cx + s * sep))}
      {folds(sides.map((s) => [foldX(s), cy - 22, foldX(s), cy + 22] as [number, number, number, number]))}
      <Union parts={[arm(330, false), arm(480, true), ...armTabs.map(([a, b, d]) => tab(a, b, d))]} />
      <TabLabels tabs={armTabs} />
      {folds([[90, 330, 90, 370], [90, 480, 90, 520]])}
      {armWords.map((t, i) => t && <T key={i} x={330} y={i === 0 ? 350 : 500} size={18}>{t}</T>)}
      <T x={350} y={300} size={14} weight={600} fill="#666">Arms: glue one to each folded tab on the frame</T>
    </svg>
  );
}

// ═══ Puppets, stand-ups, bookmarks, medals ════════════════════════════════════
const PICTURE_LABEL = new Map(CLIPART_ITEMS.map((i) => [i.id, i.label]));
const LABEL = (id: string) => (PICTURE_LABEL.get(id) ?? id).replace(/^Feeling[: ]*/i, "").replace(/-/g, " ");

function StickPuppetsArt({ pictures }: { pictures: string[] }) {
  const cells: P[] = [[175, 160], [525, 160], [175, 480], [525, 480]];
  return (
    <svg viewBox="0 0 700 640" className="w-full" role="img" aria-label="Stick puppet templates">
      <Union parts={cells.map(([x, y]) => C(x, y, 148))} />
      {pictures.slice(0, 4).map((id, i) => <Pic key={i} id={id} x={cells[i][0]} y={cells[i][1] - 6} s={200} />)}
      {pictures.slice(0, 4).map((id, i) => <T key={`t${i}`} x={cells[i][0]} y={cells[i][1] + 128} size={15} weight={600} fill="#666">{LABEL(id)}</T>)}
    </svg>
  );
}

function FingerPuppetsArt({ pictures }: { pictures: string[] }) {
  const cells: P[] = [[115, 30], [345, 30], [575, 30], [115, 330], [345, 330], [575, 330]];
  return (
    <svg viewBox="0 0 700 610" className="w-full" role="img" aria-label="Finger puppet templates">
      {cells.map(([x, y], i) => {
        const band: [P, P, number] = [[x + 100, y + 175], [x + 100, y + 232], 20];
        return (
          <g key={i}>
            <Union parts={[R(x - 100, y + 175, 200, 57, 6), tab(band[0], band[1], band[2]), C(x, y + 85, 88)]} />
            <TabLabels tabs={[band]} />
            {folds([[x + 100, y + 175, x + 100, y + 232]])}
            {pictures[i] && <Pic id={pictures[i]} x={x} y={y + 85} s={122} />}
            <T x={x - 10} y={y + 210} size={12} weight={600} fill="#777">wrap round your finger</T>
          </g>
        );
      })}
    </svg>
  );
}

function StandupsArt({ pictures }: { pictures: string[] }) {
  const cells: P[] = [[30, 10], [370, 10], [30, 345], [370, 345]];
  const w = 300, h = 245, base = 75;
  return (
    <svg viewBox="0 0 700 680" className="w-full" role="img" aria-label="Stand-up figure templates">
      <Union parts={cells.map(([x, y]) => R(x, y, w, h + base, 22))} />
      {folds(cells.map(([x, y]) => [x, y + h, x + w, y + h] as [number, number, number, number]))}
      {cells.map(([x, y], i) => <g key={i}>
        {pictures[i] && <Pic id={pictures[i]} x={x + w / 2} y={y + h / 2 + 4} s={225} />}
        <T x={x + w / 2} y={y + h + base / 2} size={13} weight={600} fill="#777">fold back to stand</T>
      </g>)}
    </svg>
  );
}

function wrapWords(text: string, max: number): string[] {
  const lines: string[] = [];
  text.split(" ").forEach((w) => {
    const last = lines[lines.length - 1];
    if (last && (last + " " + w).length <= max) lines[lines.length - 1] = last + " " + w;
    else lines.push(w);
  });
  return lines;
}

function BookmarksArt({ pictures, words }: { pictures: string[]; words: string[] }) {
  const xs = [30, 197, 364, 531];
  return (
    <svg viewBox="0 0 700 600" className="w-full" role="img" aria-label="Bookmark templates">
      <Union parts={xs.map((x) => R(x, 15, 140, 565, 14))} />
      {xs.map((x, i) => <g key={x}>
        <PunchHole x={x + 70} y={42} />
        {pictures[i] && <Pic id={pictures[i]} x={x + 70} y={150} s={130} />}
        {wrapWords(words[i % words.length], 11).map((l, k, all) => <T key={k} x={x + 70} y={243 + (k - (all.length - 1) / 2) * 21} size={16}>{l}</T>)}
        {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} {...DETAIL} d={`M ${x + 15} ${300 + k * 46} Q ${x + 42} ${280 + k * 46} ${x + 70} ${300 + k * 46} Q ${x + 98} ${320 + k * 46} ${x + 125} ${300 + k * 46}`} />)}
      </g>)}
    </svg>
  );
}

function MedalsArt({ labels }: { labels: string[] }) {
  const cells: P[] = [[180, 165], [520, 165], [180, 470], [520, 470]];
  return (
    <svg viewBox="0 0 700 640" className="w-full" role="img" aria-label="Medal templates">
      <Union parts={cells.flatMap(([x, y]) => [C(x, y, 115), ...Array.from({ length: 16 }, (_, k) => C(x + Math.cos((k * Math.PI) / 8) * 115, y + Math.sin((k * Math.PI) / 8) * 115, 22))])} />
      {cells.map(([x, y], i) => {
        const lines = (labels[i % labels.length] ?? "").split("\n");
        return (
          <g key={i}>
            <circle {...DETAIL} cx={x} cy={y} r={92} />
            <PunchHole x={x} y={y - 118} />
            <polygon {...DETAIL} points={starPts(x, y - 45, 26, 11)} />
            {lines.map((l, k) => <T key={k} x={x} y={y + 12 + k * 28 - (lines.length - 1) * 8} size={l.length > 10 ? 20 : 24}>{l}</T>)}
          </g>
        );
      })}
    </svg>
  );
}

// ═══ Fold-up 3D models ═════════════════════════════════════════════════════════
function Dots({ n, x, y, s }: { n: number; x: number; y: number; s: number }) {
  const g = s / 4;
  const at: Record<number, P[]> = {
    1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]],
    5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]],
  };
  return <>{(at[n] ?? []).map(([i, j], k) => <circle key={k} {...DETAIL} cx={x + i * g} cy={y + j * g} r={s * 0.09} />)}</>;
}

function CubeArt({ faces }: { faces: (string | number)[] }) {
  const s = 160, x0 = 22, y0 = 40;
  // [top, left, front, right, back, bottom] in the cross net
  const pos: P[] = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]].map(([c, r]) => [x0 + c * s, y0 + r * s]);
  const at = (c: number, r: number): P => [x0 + c * s, y0 + r * s];
  const tabs: [P, P, number][] = [
    [at(0, 1), at(1, 1), 26], [at(2, 1), at(3, 1), 26], [at(3, 1), at(4, 1), 26],
    [at(1, 2), at(0, 2), 26], [at(3, 2), at(2, 2), 26], [at(4, 2), at(3, 2), 26], [at(4, 1), at(4, 2), 26],
  ];
  return (
    <svg viewBox="0 0 700 575" className="w-full" role="img" aria-label="Fold-up cube template">
      <Union parts={[...pos.map(([x, y]) => R(x, y, s, s)), ...tabs.map(([a, b, d]) => tab(a, b, d))]} />
      <TabLabels tabs={tabs} />
      {folds([
        [x0 + s, y0 + s, x0 + 2 * s, y0 + s], [x0 + s, y0 + 2 * s, x0 + 2 * s, y0 + 2 * s],
        [x0 + s, y0 + s, x0 + s, y0 + 2 * s], [x0 + 2 * s, y0 + s, x0 + 2 * s, y0 + 2 * s], [x0 + 3 * s, y0 + s, x0 + 3 * s, y0 + 2 * s],
        ...tabs.map(([a, b]) => [a[0], a[1], b[0], b[1]] as [number, number, number, number]),
      ])}
      {faces.slice(0, 6).map((f, i) => {
        const [x, y] = pos[i];
        if (typeof f === "number") return <Dots key={i} n={f} x={x} y={y} s={s} />;
        if (f) return <Pic key={i} id={f} x={x + s / 2} y={y + s / 2} s={s - 22} />;
        return null;
      })}
    </svg>
  );
}

function HouseArt() {
  const x0 = 40, y0 = 130, h = 150, gable = 80, D = 130, W = 170;
  const xs = [x0, x0 + D, x0 + D + W, x0 + 2 * D + W, x0 + 2 * D + 2 * W];
  const walls: Part[] = [R(x0, y0, xs[4] - x0, h)];
  const gables: Part[] = [0, 2].map((i) => Pg(`${xs[i]},${y0} ${xs[i] + D / 2},${y0 - gable} ${xs[i + 1]},${y0}`));
  const tabs: [P, P, number][] = [
    [[xs[4], y0], [xs[4], y0 + h], 28],
    ...[0, 2].flatMap((i) => [[[xs[i], y0], [xs[i] + D / 2, y0 - gable], 20], [[xs[i] + D / 2, y0 - gable], [xs[i + 1], y0], 20]] as [P, P, number][]),
  ];
  const rx = 40, ry = 345, rw = W + 20, rl = 115;
  return (
    <svg viewBox="0 0 700 600" className="w-full" role="img" aria-label="Fold-up house template">
      <Union parts={[...walls, ...gables, ...tabs.map(([a, b, d]) => tab(a, b, d))]} />
      <TabLabels tabs={tabs} />
      {folds([...xs.slice(1).map((x) => [x, y0, x, y0 + h] as [number, number, number, number]), ...[0, 2].map((i) => [xs[i], y0, xs[i + 1], y0] as [number, number, number, number]),
        ...tabs.map(([a, b]) => [a[0], a[1], b[0], b[1]] as [number, number, number, number])])}
      {/* door and windows */}
      <rect {...DETAIL} x={xs[1] + 60} y={y0 + 65} width={50} height={85} rx={6} />
      <circle cx={xs[1] + 100} cy={y0 + 110} r={4} fill="#444" />
      {[xs[1] + 18, xs[1] + 122].map((x) => <rect key={x} {...DETAIL} x={x} y={y0 + 30} width={34} height={34} />)}
      {[xs[3] + 25, xs[3] + 110].map((x) => <rect key={x} {...DETAIL} x={x} y={y0 + 40} width={36} height={40} />)}
      {[0, 2].map((i) => <g key={i}><circle {...DETAIL} cx={xs[i] + D / 2} cy={y0 - 28} r={14} /><rect {...DETAIL} x={xs[i] + 40} y={y0 + 45} width={50} height={45} /></g>)}
      {/* roof */}
      <Union parts={[R(rx, ry, rw, rl * 2)]} />
      {folds([[rx, ry + rl, rx + rw, ry + rl]])}
      {[1, 2, 3, 4, 5, 6, 7].map((k) => <line key={k} {...DETAIL} x1={rx + 10} y1={ry + (k * rl * 2) / 8} x2={rx + rw - 10} y2={ry + (k * rl * 2) / 8} strokeDasharray={k === 4 ? "0" : undefined} opacity={k === 4 ? 0 : 1} />)}
      <T x={rx + rw + 20} y={ry + 20} size={15} weight={700} anchor="start">The roof</T>
      <T x={rx + rw + 20} y={ry + 46} size={13} weight={500} anchor="start" fill="#555">Fold in half along the dashed line</T>
      <T x={rx + rw + 20} y={ry + 66} size={13} weight={500} anchor="start" fill="#555">and glue onto the pointy walls.</T>
      <T x={rx + rw + 20} y={ry + 110} size={13} weight={500} anchor="start" fill="#555">Draw who lives here inside the windows,</T>
      <T x={rx + rw + 20} y={ry + 130} size={13} weight={500} anchor="start" fill="#555">and add a path, a garden or a letterbox.</T>
    </svg>
  );
}

function VehicleArt({ vehicle }: { vehicle: "car" | "bus" | "fire-truck" }) {
  const L = 280, W = 140, H = 100, x0 = 20, y0 = 20;
  const top: P = [x0 + H, y0 + H];
  const faces: Part[] = [
    R(x0 + H, y0, L, H), // side 1 (upside down)
    R(x0, y0 + H, H, W), R(top[0], top[1], L, W), R(x0 + H + L, y0 + H, H, W),
    R(x0 + H, y0 + H + W, L, H), // side 2
    R(x0 + H, y0 + 2 * H + W, L, W), // bottom
  ];
  const tabs: [P, P, number][] = [
    [[x0, y0 + H], [x0 + H, y0 + H], 22], [[x0 + H, y0 + H + W], [x0, y0 + H + W], 22],
    [[x0 + H + L, y0 + H], [x0 + 2 * H + L, y0 + H], 22], [[x0 + 2 * H + L, y0 + H + W], [x0 + H + L, y0 + H + W], 22],
    [[x0 + H, y0 + 2 * H + 2 * W], [x0 + H, y0 + 2 * H + W], 22], [[x0 + H + L, y0 + 2 * H + W], [x0 + H + L, y0 + 2 * H + 2 * W], 22],
    [[x0 + H + L, y0 + 2 * H + 2 * W], [x0 + H, y0 + 2 * H + 2 * W], 22],
  ];
  const sideWindows = (y: number, upside: boolean) => {
    const wy = upside ? y + H - 52 : y + 12;
    const n = vehicle === "bus" ? 5 : vehicle === "car" ? 2 : 1;
    const ww = vehicle === "car" ? 90 : vehicle === "bus" ? 40 : 60;
    const gap = (L - n * ww) / (n + 1);
    return Array.from({ length: n }, (_, k) => <rect key={k} {...DETAIL} x={x0 + H + gap + k * (ww + gap) + (vehicle === "fire-truck" ? (upside ? 0 : L - 2 * gap - ww) : 0)} y={wy} width={ww} height={40} rx={8} />);
  };
  const wheels: P[] = [[620, 75], [620, 185], [620, 295], [620, 405]];
  return (
    <svg viewBox="0 0 700 520" className="w-full" role="img" aria-label={`Fold-up ${vehicle} template`}>
      <Union parts={[...faces, ...tabs.map(([a, b, d]) => tab(a, b, d))]} />
      <TabLabels tabs={tabs} />
      {folds([
        [x0 + H, y0 + H, x0 + H + L, y0 + H], [x0 + H, y0 + H + W, x0 + H + L, y0 + H + W], [x0 + H, y0 + 2 * H + W, x0 + H + L, y0 + 2 * H + W],
        [x0 + H, y0 + H, x0 + H, y0 + H + W], [x0 + H + L, y0 + H, x0 + H + L, y0 + H + W],
        ...tabs.map(([a, b]) => [a[0], a[1], b[0], b[1]] as [number, number, number, number]),
      ])}
      {sideWindows(y0, true)}
      {sideWindows(y0 + H + W, false)}
      {/* front: headlights + windscreen */}
      <rect {...DETAIL} x={x0 + 50} y={y0 + H + 20} width={36} height={W - 40} rx={8} />
      {[y0 + H + 22, y0 + H + W - 22].map((y) => <circle key={y} {...DETAIL} cx={x0 + 22} cy={y} r={11} />)}
      {vehicle === "fire-truck" && <>
        <path {...DETAIL} d={`M ${top[0] + 50} ${top[1] + 45} L ${top[0] + L - 20} ${top[1] + 45} M ${top[0] + 50} ${top[1] + 95} L ${top[0] + L - 20} ${top[1] + 95} ${Array.from({ length: 9 }, (_, k) => `M ${top[0] + 60 + k * 25} ${top[1] + 45} L ${top[0] + 60 + k * 25} ${top[1] + 95}`).join(" ")}`} />
        <circle {...DETAIL} cx={top[0] + 22} cy={top[1] + W / 2} r={14} />
      </>}
      {vehicle === "bus" && <rect {...DETAIL} x={top[0] + 20} y={top[1] + 20} width={L - 40} height={W - 40} rx={10} />}
      {vehicle === "car" && <rect {...DETAIL} x={top[0] + 70} y={top[1] + 15} width={140} height={W - 30} rx={20} />}
      <Union parts={wheels.map(([x, y]) => C(x, y, 44))} />
      {wheels.map(([x, y]) => <circle key={y} {...DETAIL} cx={x} cy={y} r={18} />)}
      <T x={620} y={470} size={13} weight={600} fill="#666">wheels</T>
    </svg>
  );
}

function PinwheelArt() {
  const x = 130, y = 30, s = 440, c = s / 2, cut = 0.62;
  const corners: P[] = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const dots: P[] = [[x + 22, y + 12], [x + s - 12, y + 22], [x + s - 22, y + s - 12], [x + 12, y + s - 22]];
  return (
    <svg viewBox="0 0 700 510" className="w-full" role="img" aria-label="Pinwheel template">
      <Union parts={[R(x, y, s, s)]} />
      {corners.map(([px, py], i) => <Cut key={i} x1={px} y1={py} x2={px + (x + c - px) * cut} y2={py + (y + c - py) * cut} />)}
      {dots.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={7} fill="#444" />)}
      <circle cx={x + c} cy={y + c} r={8} fill="#444" />
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2 - Math.PI / 2;
        return <polygon key={i} {...DETAIL} points={starPts(x + c + Math.cos(a) * 140, y + c + Math.sin(a) * 140, 30, 13)} />;
      })}
    </svg>
  );
}

// ═══ Paper chains, people chains ══════════════════════════════════════════════
function ChainArt({ pattern }: { pattern: "plain" | "stripes" | "dots" | "zigzag" | "hearts" | "stars" | "numbers" | "rainbow" }) {
  const numbers = pattern === "numbers";
  const strips: { x: number; y: number; w: number; h: number; k: number }[] = [];
  if (numbers) for (let k = 0; k < 24; k++) strips.push({ x: 30 + (k % 2) * 330, y: 10 + Math.floor(k / 2) * 55, w: 310, h: 44, k });
  else for (let k = 0; k < 10; k++) strips.push({ x: 30, y: 10 + k * 67, w: 640, h: 54, k });
  const colours = ["red", "orange", "yellow", "green", "blue", "purple"];
  const deco = (sx: number, sy: number, w: number, h: number, k: number): ReactNode => {
    const x1 = sx + 50, x2 = sx + w - 10, cy = sy + h / 2;
    switch (pattern) {
      case "stripes": return Array.from({ length: Math.floor((x2 - x1) / 30) }, (_, i) => <line key={i} {...DETAIL} x1={x1 + i * 30} y1={sy + h - 6} x2={x1 + i * 30 + 20} y2={sy + 6} />);
      case "dots": return Array.from({ length: Math.floor((x2 - x1) / 36) }, (_, i) => <circle key={i} {...DETAIL} cx={x1 + 14 + i * 36} cy={cy} r={9} />);
      case "zigzag": return <polyline {...DETAIL} points={Array.from({ length: Math.floor((x2 - x1) / 20) + 1 }, (_, i) => `${x1 + i * 20},${i % 2 ? sy + 12 : sy + h - 12}`).join(" ")} />;
      case "hearts": return Array.from({ length: Math.floor((x2 - x1) / 55) }, (_, i) => <path key={i} {...DETAIL} d={heartD(x1 + 25 + i * 55, cy + 2, 36)} />);
      case "stars": return Array.from({ length: Math.floor((x2 - x1) / 55) }, (_, i) => <polygon key={i} {...DETAIL} points={starPts(x1 + 25 + i * 55, cy + 2, 18, 8)} />);
      case "numbers": return <T x={sx + w / 2 + 20} y={cy} size={26}>{24 - k}</T>;
      case "rainbow": return <T x={sx + w / 2 + 20} y={cy} size={22} weight={600} fill="#555">{colours[k % colours.length]}</T>;
      default: return null;
    }
  };
  return (
    <svg viewBox={numbers ? "0 0 700 670" : "0 0 700 680"} className="w-full" role="img" aria-label="Paper chain strips">
      <Union parts={strips.flatMap(({ x, y, w, h }) => [R(x, y, w, h), R(x, y, 40, h, 0, GLUE_FILL)])} />
      {strips.map(({ x, y, w, h, k }) => <g key={k}>
        <line x1={x + 40} y1={y} x2={x + 40} y2={y + h} stroke="#999" strokeWidth={1.5} />
        <T x={x + 20} y={y + h / 2} size={11} weight={500} fill="#777">glue</T>
        {deco(x, y, w, h, k)}
      </g>)}
    </svg>
  );
}

function PeopleChainArt() {
  const strip = (y: number) => {
    const x0 = 30, pw = 160, h = 280, px = x0, py = y;
    const body = `M ${px} ${py + 112} L ${px + 52} ${py + 100} L ${px + 70} ${py + 76} A 30 30 0 1 1 ${px + 90} ${py + 76} L ${px + 108} ${py + 100} L ${px + 160} ${py + 112} L ${px + 160} ${py + 137} L ${px + 108} ${py + 142} L ${px + 112} ${py + 195} L ${px + 120} ${py + 268} L ${px + 88} ${py + 268} L ${px + 80} ${py + 205} L ${px + 72} ${py + 268} L ${px + 40} ${py + 268} L ${px + 48} ${py + 195} L ${px + 52} ${py + 142} L ${px} ${py + 137} Z`;
    return (
      <g key={y}>
        <Union parts={[R(x0, y, pw * 4, h)]} />
        {folds([1, 2, 3].map((k) => [x0 + k * pw, y, x0 + k * pw, y + h] as [number, number, number, number]))}
        <path d={body} fill="#fafafa" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        {[px, px + 160].map((x) => <line key={x} x1={x} y1={py + 112} x2={x} y2={py + 137} stroke="#c62828" strokeWidth={7} />)}
        <path {...DETAIL} d={`M ${px + 72} ${py + 50} Q ${px + 80} ${py + 58} ${px + 88} ${py + 50}`} />
        {[px + 70, px + 90].map((x) => <circle key={x} cx={x} cy={py + 38} r={3.5} fill="#444" />)}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 700 640" className="w-full" role="img" aria-label="Paper people chain template">
      {strip(10)}{strip(320)}
      <T x={350} y={622} size={14} weight={600} fill="#666">Red marks: do not cut there. The hands hold the chain together.</T>
    </svg>
  );
}

// ═══ Cards ════════════════════════════════════════════════════════════════════
function CardArt({ front, message, back, name }: { front: string; message: string; back?: string; name?: string }) {
  const x0 = 30, y0 = 10, w = 640, h = 520, mid = x0 + w / 2;
  const lines = message.split("\n");
  return (
    <svg viewBox="0 0 700 545" className="w-full" role="img" aria-label="Fold-in-half card template">
      <Union parts={[R(x0, y0, w, h, 6)]} />
      {folds([[mid, y0, mid, y0 + h]])}
      <rect {...DETAIL} x={mid + 16} y={y0 + 16} width={w / 2 - 32} height={h - 32} rx={14} />
      {lines.map((l, k) => <T key={k} x={mid + w / 4} y={y0 + 62 + k * 38} size={lines.some((x) => x.length > 14) ? 26 : 32}>{l}</T>)}
      <Pic id={front} x={mid + w / 4} y={y0 + 60 + lines.length * 38 + 140} s={260} />
      <path {...DETAIL} d={heartD(x0 + w / 4, y0 + 360, 46)} />
      <T x={x0 + w / 4} y={y0 + 410} size={15} weight={600} fill="#555">{back ?? "Made with love by"}</T>
      {name ? <T x={x0 + w / 4} y={y0 + 445} size={22}>{name}</T> : <line x1={x0 + 50} y1={y0 + 455} x2={mid - 50} y2={y0 + 455} stroke="#999" strokeWidth={1.5} />}
      <T x={x0 + w / 4} y={y0 + 40} size={12} weight={500} fill="#999">back of the card</T>
    </svg>
  );
}

function PopupCardArt({ message }: { message: string }) {
  const x0 = 30, y0 = 10, w = 640, h = 520, mid = y0 + h / 2;
  const popups: [number, number, number][] = [[200, 300, 60], [400, 480, 90]];
  const foldSegs: [number, number, number, number][] = [[x0, mid, 200, mid], [300, mid, 400, mid], [480, mid, x0 + w, mid]];
  return (
    <svg viewBox="0 0 700 545" className="w-full" role="img" aria-label="Pop-up card template">
      <Union parts={[R(x0, y0, w, h, 6)]} />
      {folds(foldSegs)}
      {popups.map(([a, b, l]) => <g key={a}>
        <Cut x1={a} y1={mid - l} x2={a} y2={mid + l} /><Cut x1={b} y1={mid - l} x2={b} y2={mid + l} />
        {folds([[a, mid - l, b, mid - l], [a, mid + l, b, mid + l]])}
      </g>)}
      <T x={350} y={y0 + 48} size={32}>{message}</T>
      <T x={350} y={y0 + 88} size={13} weight={500} fill="#666">The printed side goes INSIDE the card. Decorate the plain outside.</T>
      <T x={120} y={mid + 100} size={20} anchor="start">Dear</T>
      {[mid + 100, mid + 148, mid + 190].map((y, k) => <line key={y} x1={k === 0 ? 175 : 110} y1={y + 12} x2={590} y2={y + 12} stroke="#999" strokeWidth={1.5} />)}
      <T x={350} y={mid + 228} size={18} anchor="end">From</T>
      <line x1={360} y1={mid + 240} x2={590} y2={mid + 240} stroke="#999" strokeWidth={1.5} />
    </svg>
  );
}

// ═══ Lantern, basket, envelope ════════════════════════════════════════════════
function LanternArt() {
  const x0 = 30, y0 = 15, w = 610, h = 360, band = 42;
  const tabs: [P, P, number][] = [[[x0 + w, y0], [x0 + w, y0 + h], 34]];
  const handleTabs: [P, P, number][] = [];
  return (
    <svg viewBox="0 0 700 500" className="w-full" role="img" aria-label="Paper lantern template">
      <Union parts={[R(x0, y0, w, h), tab(tabs[0][0], tabs[0][1], 34)]} />
      <TabLabels tabs={tabs} />
      {folds([[x0, y0 + h / 2, x0 + w, y0 + h / 2], [x0 + w, y0, x0 + w, y0 + h]])}
      {Array.from({ length: 14 }, (_, k) => <Cut key={k} x1={x0 + 40 * (k + 1) + 5} y1={y0 + band} x2={x0 + 40 * (k + 1) + 5} y2={y0 + h - band} />)}
      {[y0 + band / 2, y0 + h - band / 2].map((y) => <path key={y} {...DETAIL} d={Array.from({ length: 15 }, (_, k) => `M ${x0 + 10 + k * 40} ${y + 6} Q ${x0 + 30 + k * 40} ${y - 14} ${x0 + 50 + k * 40} ${y + 6}`).join(" ")} />)}
      <Union parts={[R(x0, 420, w, 42)]} />
      {handleTabs.length === 0 && <T x={x0 + w / 2} y={441} size={14} weight={600} fill="#666">handle: glue inside the top of the lantern</T>}
    </svg>
  );
}

function BasketArt({ decor }: { decor: "eggs" | "flowers" }) {
  const b = 200, sh = 130, x = 250, y = 170;
  const tabs: [P, P, number][] = [
    [[x, y - sh], [x, y], 24], [[x + b, y], [x + b, y - sh], 24],
    [[x + b, y + b + sh], [x + b, y + b], 24], [[x, y + b], [x, y + b + sh], 24],
  ];
  const panels: [number, number, number, number][] = [[x, y - sh, b, sh], [x, y + b, b, sh], [x - sh, y, sh, b], [x + b, y, sh, b]];
  const art = (px: number, py: number) => decor === "eggs"
    ? <g key={`${px}${py}`}><ellipse {...DETAIL} cx={px} cy={py} rx={24} ry={32} /><polyline {...DETAIL} points={`${px - 23},${py} ${px - 12},${py - 9} ${px},${py} ${px + 12},${py - 9} ${px + 23},${py}`} /></g>
    : <g key={`${px}${py}`}><circle {...DETAIL} cx={px} cy={py} r={9} />{[0, 1, 2, 3, 4].map((k) => { const a = (k * 2 * Math.PI) / 5; return <circle key={k} {...DETAIL} cx={px + Math.cos(a) * 19} cy={py + Math.sin(a) * 19} r={10} />; })}</g>;
  return (
    <svg viewBox="0 0 700 600" className="w-full" role="img" aria-label="Basket template">
      <Union parts={[R(x, y, b, b), ...panels.map(([a, c, w, h]) => R(a, c, w, h)), ...tabs.map(([a, c, d]) => tab(a, c, d))]} />
      <TabLabels tabs={tabs} />
      {folds([[x, y, x + b, y], [x, y + b, x + b, y + b], [x, y, x, y + b], [x + b, y, x + b, y + b], ...tabs.map(([a, c]) => [a[0], a[1], c[0], c[1]] as [number, number, number, number])])}
      {panels.map(([px, py, w, h]) => [0.3, 0.7].map((f) => art(w > h ? px + w * f : px + w / 2, w > h ? py + h / 2 : py + h * f)))}
      <T x={x + b / 2} y={y + b / 2} size={16} weight={600} fill="#777">bottom</T>
      <Union parts={[R(30, 535, 640, 44)]} />
      <T x={350} y={557} size={14} weight={600} fill="#666">handle: glue or staple inside two opposite sides</T>
    </svg>
  );
}

function EnvelopeArt({ label }: { label?: string }) {
  const x = 200, y = 190, w = 300, h = 190;
  return (
    <svg viewBox="0 0 700 560" className="w-full" role="img" aria-label="Envelope template">
      <Union parts={[
        R(x, y, w, h),
        Pa(`M ${x} ${y} L ${x + 30} ${y - 120} Q ${x + w / 2} ${y - 150} ${x + w - 30} ${y - 120} L ${x + w} ${y} Z`),
        Pa(`M ${x} ${y + h} L ${x + 30} ${y + h + 140} Q ${x + w / 2} ${y + h + 165} ${x + w - 30} ${y + h + 140} L ${x + w} ${y + h} Z`, GLUE_FILL),
        Pa(`M ${x} ${y} L ${x - 110} ${y + 25} Q ${x - 125} ${y + h / 2} ${x - 110} ${y + h - 25} L ${x} ${y + h} Z`),
        Pa(`M ${x + w} ${y} L ${x + w + 110} ${y + 25} Q ${x + w + 125} ${y + h / 2} ${x + w + 110} ${y + h - 25} L ${x + w} ${y + h} Z`),
      ]} />
      {folds([[x, y, x + w, y], [x, y + h, x + w, y + h], [x, y, x, y + h], [x + w, y, x + w, y + h]])}
      <T x={x + w / 2} y={y + h + 70} size={14} weight={500} fill="#777">glue this flap over the side flaps</T>
      {label
        ? <T x={x + w / 2} y={y + h / 2} size={label.length > 12 ? 26 : 34}>{label}</T>
        : <>{[0, 1, 2].map((k) => <line key={k} x1={x + 40} y1={y + 75 + k * 38} x2={x + w - 30} y2={y + 75 + k * 38} stroke="#999" strokeWidth={1.5} />)}
          <T x={x + 22} y={y + 62} size={16} anchor="start">To:</T>
          <rect {...DETAIL} x={x + w - 62} y={y + 12} width={48} height={52} strokeDasharray="4 4" />
          <T x={x + w - 38} y={y + 38} size={10} weight={500} fill="#777">stamp</T></>}
    </svg>
  );
}

// ═══ Hanging decorations, diya ════════════════════════════════════════════════
function ornament(shape: OrnamentShape, cx: number, cy: number): { parts: Part[]; det: ReactNode; hole: P } {
  switch (shape) {
    case "star": return { parts: [Pg(starPts(cx, cy + 10, 95, 42))], det: <polygon {...DETAIL} points={starPts(cx, cy + 10, 45, 20)} />, hole: [cx, cy - 55] };
    case "tree": return {
      parts: [Pa(`M ${cx} ${cy - 95} L ${cx + 45} ${cy - 35} L ${cx + 25} ${cy - 35} L ${cx + 70} ${cy + 20} L ${cx + 40} ${cy + 20} L ${cx + 85} ${cy + 75} L ${cx - 85} ${cy + 75} L ${cx - 40} ${cy + 20} L ${cx - 70} ${cy + 20} L ${cx - 25} ${cy - 35} L ${cx - 45} ${cy - 35} Z`), R(cx - 18, cy + 70, 36, 32)],
      det: <>{[[-20, -15], [25, 5], [-35, 45], [10, 50], [45, 55]].map(([dx, dy]) => <circle key={`${dx}`} {...DETAIL} cx={cx + dx} cy={cy + dy} r={8} />)}</>, hole: [cx, cy - 68],
    };
    case "bauble": return {
      parts: [C(cx, cy + 15, 82), R(cx - 22, cy - 82, 44, 26, 4), C(cx, cy - 92, 14)],
      det: <path {...DETAIL} d={`M ${cx - 78} ${cy - 5} Q ${cx} ${cy + 18} ${cx + 78} ${cy - 5} M ${cx - 78} ${cy + 40} Q ${cx} ${cy + 63} ${cx + 78} ${cy + 40}`} />, hole: [cx, cy - 92],
    };
    case "bell": return {
      parts: [Pa(`M ${cx - 72} ${cy + 62} Q ${cx - 60} ${cy + 40} ${cx - 56} ${cy - 10} Q ${cx - 50} ${cy - 78} ${cx} ${cy - 78} Q ${cx + 50} ${cy - 78} ${cx + 56} ${cy - 10} Q ${cx + 60} ${cy + 40} ${cx + 72} ${cy + 62} Z`), C(cx, cy + 72, 17), C(cx, cy - 86, 13)],
      det: <path {...DETAIL} d={`M ${cx - 62} ${cy + 35} Q ${cx} ${cy + 50} ${cx + 62} ${cy + 35}`} />, hole: [cx, cy - 86],
    };
    case "stocking": return {
      parts: [Pa(`M ${cx - 45} ${cy - 85} L ${cx + 25} ${cy - 85} L ${cx + 25} ${cy + 15} Q ${cx + 25} ${cy + 32} ${cx + 42} ${cy + 37} L ${cx + 60} ${cy + 42} Q ${cx + 88} ${cy + 55} ${cx + 76} ${cy + 82} Q ${cx + 65} ${cy + 98} ${cx + 38} ${cy + 94} L ${cx - 15} ${cy + 86} Q ${cx - 45} ${cy + 80} ${cx - 45} ${cy + 50} Z`)],
      det: <line {...DETAIL} x1={cx - 45} y1={cy - 55} x2={cx + 25} y2={cy - 55} />, hole: [cx - 28, cy - 70],
    };
    case "egg": return {
      parts: [E(cx, cy + 8, 68, 90)],
      det: <><polyline {...DETAIL} points={Array.from({ length: 9 }, (_, i) => `${cx - 64 + i * 16},${cy + (i % 2 ? -8 : 10)}`).join(" ")} />
        {[-30, 0, 30].map((dx) => <circle key={dx} {...DETAIL} cx={cx + dx} cy={cy + 50} r={7} />)}</>, hole: [cx, cy - 62],
    };
    case "heart": return { parts: [Pa(heartD(cx, cy + 15, 190))], det: <path {...DETAIL} d={heartD(cx, cy + 15, 110)} />, hole: [cx, cy - 15] };
  }
}

function OrnamentsArt({ shapes }: { shapes: OrnamentShape[] }) {
  const cells: P[] = [[120, 140], [350, 140], [580, 140], [120, 420], [350, 420], [580, 420]];
  const items = cells.map(([x, y], i) => ornament(shapes[i % shapes.length], x, y));
  return (
    <svg viewBox="0 0 700 560" className="w-full" role="img" aria-label="Hanging decoration templates">
      <Union parts={items.flatMap((o) => o.parts)} />
      {items.map((o, i) => <g key={i}>{o.det}<PunchHole x={o.hole[0]} y={o.hole[1]} /></g>)}
    </svg>
  );
}

function diyaParts(): Part[] {
  return [
    Pa("M 120 300 L 580 300 Q 640 292 652 268 Q 625 360 560 405 Q 460 470 350 470 Q 240 470 160 410 Q 110 370 120 300 Z"),
    Pa("M 600 110 Q 652 200 628 250 Q 605 290 582 255 Q 558 205 600 110 Z"),
    R(594, 250, 12, 48),
  ];
}

function DiyaArt() {
  return (
    <svg viewBox="0 0 700 655" className="w-full" role="img" aria-label="Diya lamp template">
      <Union parts={diyaParts()} />
      <path {...DETAIL} d="M 600 165 Q 622 210 612 238 Q 600 255 590 238 Q 580 210 600 165 Z" />
      <path {...DETAIL} d={Array.from({ length: 9 }, (_, k) => `M ${150 + k * 46} 335 Q ${173 + k * 46} 360 ${196 + k * 46} 335`).join(" ")} />
      {Array.from({ length: 8 }, (_, k) => <circle key={k} {...DETAIL} cx={196 + k * 46} cy={385} r={8} />)}
      <path {...DETAIL} d="M 220 430 Q 350 455 480 430" />
      {[[150, 545], [450, 545]].map(([x, y]) => (
        <g key={x} transform={`translate(${x - 140} ${y - 120}) scale(0.4)`}>
          <Union parts={diyaParts()} sw={15} />
          <path {...DETAIL} strokeWidth={5.5} d={Array.from({ length: 9 }, (_, k) => `M ${150 + k * 46} 335 Q ${173 + k * 46} 360 ${196 + k * 46} 335`).join(" ")} />
        </g>
      ))}
      <T x={350} y={642} size={13} weight={600} fill="#666">small lamps for a garland</T>
    </svg>
  );
}

// ═══ STEM: paper helicopters, rocket ═══════════════════════════════════════════
function HelicoptersArt() {
  const sizes: [number, number, number][] = [[60, 150, 520], [290, 120, 430], [480, 90, 340]];
  return (
    <svg viewBox="0 0 700 560" className="w-full" role="img" aria-label="Paper helicopter templates">
      <Union parts={sizes.map(([x, w, h]) => R(x, 20, w, h))} />
      {sizes.map(([x, w, h], i) => {
        const y = 20, rot = y + h * 0.42, side = y + h * 0.52, bottom = y + h * 0.9;
        return (
          <g key={x}>
            <Cut x1={x + w / 2} y1={y} x2={x + w / 2} y2={rot} />
            <Cut x1={x} y1={side} x2={x + w / 3} y2={side} />
            <Cut x1={x + w} y1={side} x2={x + (2 * w) / 3} y2={side} />
            {folds([[x, rot, x + w, rot], [x + w / 3, side, x + w / 3, bottom], [x + (2 * w) / 3, side, x + (2 * w) / 3, bottom], [x + w / 3, bottom, x + (2 * w) / 3, bottom]])}
            <T x={x + w / 4} y={y + h * 0.2} size={w > 100 ? 26 : 20}>A</T>
            <T x={x + (3 * w) / 4} y={y + h * 0.2} size={w > 100 ? 26 : 20}>B</T>
            <T x={x + w / 2} y={y + h + 20} size={13} weight={600} fill="#666">{["big", "medium", "small"][i]}</T>
            <T x={x + w / 2} y={bottom + (h * 0.1) / 2} size={11} weight={500} fill="#777">clip</T>
          </g>
        );
      })}
      <T x={610} y={420} size={13} weight={600} fill="#666">A: fold forward</T>
      <T x={610} y={442} size={13} weight={600} fill="#666">B: fold back</T>
    </svg>
  );
}

function RocketArt() {
  // A toilet roll is about 4.5 cm across (14 cm round). The wrap is 14.9 cm long
  // and the nose cone's rim 14.1 cm (a 233° slice), so both go all the way round.
  const cx = 170, cy = 388, Rr = 135, ang = (26.5 * Math.PI) / 180;
  const sx = cx + Rr * Math.cos(-ang), sy = cy + Rr * Math.sin(-ang);
  const ex = cx - Rr * Math.cos(-ang), ey = sy;
  const wrapTab: [P, P, number] = [[605, 20], [605, 290], 30];
  const coneTab: [P, P, number] = [[cx, cy], [Math.round(sx), Math.round(sy)], 22];
  const fins = [380, 480, 580].map((x) => ({ x, t: [[x, 525], [x, 395], 22] as [P, P, number] }));
  return (
    <svg viewBox="0 0 700 540" className="w-full" role="img" aria-label="Toilet roll rocket template">
      <Union parts={[R(25, 20, 580, 270), tab(...wrapTab)]} />
      <TabLabels tabs={[wrapTab]} />
      {folds([[605, 20, 605, 290]])}
      <circle {...DETAIL} cx={315} cy={125} r={48} /><circle {...DETAIL} cx={315} cy={125} r={34} />
      <line {...DETAIL} x1={35} y1={58} x2={595} y2={58} /><line {...DETAIL} x1={35} y1={238} x2={595} y2={238} />
      {Array.from({ length: 14 }, (_, k) => <circle key={k} cx={55 + k * 40} cy={264} r={4} fill="#444" />)}
      <T x={315} y={200} size={18}>wrap round a toilet roll</T>
      <Union parts={[Pa(`M ${cx} ${cy} L ${sx.toFixed(1)} ${sy.toFixed(1)} A ${Rr} ${Rr} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)} Z`), tab(...coneTab)]} />
      <TabLabels tabs={[coneTab]} />
      {folds([[cx, cy, sx, sy]])}
      <T x={cx} y={cy + 70} size={14} weight={600} fill="#666">nose cone</T>
      <Union parts={fins.flatMap(({ x, t }) => [Pg(`${x},395 ${x + 85},525 ${x},525`), tab(...t)])} />
      <TabLabels tabs={fins.map((f) => f.t)} />
      {folds(fins.map(({ x }) => [x, 395, x, 525] as [number, number, number, number]))}
      <T x={520} y={372} size={14} weight={600} fill="#666">fins</T>
    </svg>
  );
}

// ═══ Entry point ══════════════════════════════════════════════════════════════
export function CraftArt({ craft, name }: { craft: CraftSpec; name?: string }) {
  switch (craft.type) {
    case "mask": return <MaskArt animal={craft.animal} />;
    case "crown": return <CrownArt style={craft.style} label={craft.label} label2={craft.label2} name={name} />;
    case "headband": return <HeadbandArt ears={craft.ears} label={craft.label} name={name} />;
    case "glasses": return <GlassesArt style={craft.style} />;
    case "stick_puppets": return <StickPuppetsArt pictures={craft.pictures} />;
    case "finger_puppets": return <FingerPuppetsArt pictures={craft.pictures} />;
    case "standups": return <StandupsArt pictures={craft.pictures} />;
    case "bookmarks": return <BookmarksArt pictures={craft.pictures} words={craft.words} />;
    case "medals": return <MedalsArt labels={craft.labels} />;
    case "cube": return <CubeArt faces={craft.faces} />;
    case "house": return <HouseArt />;
    case "vehicle": return <VehicleArt vehicle={craft.vehicle} />;
    case "pinwheel": return <PinwheelArt />;
    case "chain": return <ChainArt pattern={craft.pattern} />;
    case "people_chain": return <PeopleChainArt />;
    case "card": return <CardArt front={craft.front} message={craft.message} back={craft.back} name={name} />;
    case "popup_card": return <PopupCardArt message={craft.message} />;
    case "lantern": return <LanternArt />;
    case "basket": return <BasketArt decor={craft.decor} />;
    case "envelope": return <EnvelopeArt label={craft.label} />;
    case "ornaments": return <OrnamentsArt shapes={craft.shapes} />;
    case "diya": return <DiyaArt />;
    case "helicopters": return <HelicoptersArt />;
    case "rocket": return <RocketArt />;
  }
}

export function CraftSheet({ craft, need, steps, name }: { craft: CraftSpec; need: string[]; steps: string[]; name?: string }) {
  return (
    <div className="text-ink">
      <CraftArt craft={craft} name={name} />
      <div className="mt-1 grid grid-cols-[1fr_2fr] gap-4 text-[13px] leading-snug">
        <div>
          <p className="mb-0.5 text-xs font-bold uppercase tracking-widest text-ink/70">You need</p>
          <p>{need.join(" · ")}</p>
        </div>
        <div>
          <p className="mb-0.5 text-xs font-bold uppercase tracking-widest text-ink/70">Steps</p>
          <ol className="list-decimal pl-5">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
      </div>
    </div>
  );
}
