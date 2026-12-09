// Renderers for the all-ages additions (src/lib/printables/allAges.ts):
// play cards, cut-out card sets, hunts and bingo, trackers, word searches,
// design briefs, high-contrast baby cards, big shapes, fill-in tables and a
// first–then board. Static and procedural only: no AI, no images.

import type { ReactNode } from "react";
import type { PlayCardData, MiniCard, HuntItem, ProjectBrief, ContrastPattern, TraceShape } from "@/lib/printables/catalogue";
import { makeRng, shapePath } from "./sheets";

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 text-xs font-bold uppercase tracking-widest text-ink/70">{children}</p>
);

// ─── Play card (educator or family) ───────────────────────────────────────────
export function PlayCardSheet({ card }: { card: PlayCardData }) {
  const family = !!card.returnSlip;
  return (
    <div className="flex flex-col gap-3 text-ink">
      <div className="flex gap-4">
        <div className="flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-2xl bg-cream">
          <span style={{ fontSize: 72, lineHeight: 1 }}>{card.emoji}</span>
        </div>
        <div className="flex-1 rounded-2xl border-2 border-ink/15 px-4 py-2">
          <SectionTitle>{family ? "You'll need" : "What you need"}</SectionTitle>
          <ul className="list-disc pl-5 text-sm leading-snug">
            {card.need.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-ink/15 px-4 py-2">
        <SectionTitle>How to play</SectionTitle>
        <ol className="flex flex-col gap-1">
          {card.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-[15px] leading-snug">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-coral-light text-xs font-bold text-ink">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-blue-50 px-4 py-2">
          <SectionTitle>💬 Say, ask or sing</SectionTitle>
          <ul className="flex flex-col gap-1 text-sm leading-snug">
            {card.say.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
        <div className="rounded-2xl bg-sage-light/50 px-4 py-2">
          <SectionTitle>👀 Look for</SectionTitle>
          <ul className="list-disc pl-5 text-sm leading-snug">
            {card.lookFor.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      </div>

      {(card.easier || card.harder) && (
        <div className="grid grid-cols-2 gap-3 text-sm leading-snug">
          {card.easier ? <p className="rounded-xl border border-ink/15 px-3 py-1.5"><strong>Make it easier:</strong> {card.easier}</p> : <span />}
          {card.harder ? <p className="rounded-xl border border-ink/15 px-3 py-1.5"><strong>Make it harder:</strong> {card.harder}</p> : <span />}
        </div>
      )}

      {card.safety && (
        <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-sm leading-snug"><strong>⚠️ Safety:</strong> {card.safety}</p>
      )}

      {family ? (
        <div className="mt-1 rounded-2xl border-2 border-dashed border-ink/40 px-4 py-2">
          <p className="text-sm font-bold">✂️ Tell us how it went! Cut off and send back to your child&apos;s educator.</p>
          {["What did your child enjoy?", "What did they say or do?", "Words from our home language we used:"].map((q) => (
            <div key={q} className="mt-2 flex items-end gap-2 text-sm">
              <span className="shrink-0 text-ink/70">{q}</span>
              <span className="h-5 flex-1 border-b border-ink/40" aria-label={q} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-1 rounded-2xl border-2 border-ink/15 px-4 py-2">
          <SectionTitle>📝 Observation notes</SectionTitle>
          <div className="flex gap-6 text-sm text-ink/70">
            <span className="flex flex-1 items-end gap-2">Child(ren): <span className="h-5 flex-1 border-b border-ink/40" aria-label="Children" /></span>
            <span className="flex w-40 items-end gap-2">Date: <span className="h-5 flex-1 border-b border-ink/40" aria-label="Date" /></span>
          </div>
          {[0, 1].map((k) => <div key={k} className="mt-4 h-0 border-b border-ink/40" />)}
        </div>
      )}
    </div>
  );
}

// ─── Cut-out card sets ────────────────────────────────────────────────────────
export function MiniCardsSheet({ cards, note }: { cards: MiniCard[]; note?: string }) {
  const pictureOnly = cards.every((c) => c.lines.length === 0);
  if (pictureOnly) {
    return (
      <div>
        <div className="grid grid-cols-3 gap-0">
          {cards.map((c, i) => (
            <div key={i} className="flex h-[196px] flex-col items-center justify-center gap-2 border-2 border-dashed border-ink/30">
              <span style={{ fontSize: 84, lineHeight: 1 }}>{c.emoji}</span>
              <span className="text-2xl font-bold text-ink">{c.title}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-ink/70">✂️ Cut along the dashed lines. Laminate to make them last.{note ? ` ${note}` : ""}</p>
      </div>
    );
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-0">
        {cards.map((c, i) => (
          <div key={i} className="flex h-[262px] flex-col border-2 border-dashed border-ink/30 px-4 py-3">
            <div className="flex items-center gap-3">
              <span style={{ fontSize: 52, lineHeight: 1 }}>{c.emoji}</span>
              <span className="text-xl font-bold leading-tight text-ink">{c.title}</span>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5 text-[15px] leading-snug text-ink">
              {c.lines.map((l, k) => <li key={k}>{l}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-ink/70">✂️ Cut out the cards and keep them on a ring.{note ? ` ${note}` : ""}</p>
    </div>
  );
}

// ─── Hunts: bingo and checklist ───────────────────────────────────────────────
export function HuntSheet({ mode, items, note }: { mode: "bingo" | "checklist"; items: HuntItem[]; note?: string }) {
  if (mode === "bingo") {
    const n = Math.round(Math.sqrt(items.length));
    const cell = n <= 3 ? 220 : n === 4 ? 172 : 138;
    const emoji = n <= 3 ? 84 : n === 4 ? 52 : 40;
    const textLong = items.some((it) => it.label.length > 14);
    return (
      <div className="flex flex-col items-center">
        <div className="grid border-[3px] border-ink/70" style={{ gridTemplateColumns: `repeat(${n}, ${cell}px)` }}>
          {items.slice(0, n * n).map((it, i) => (
            <div key={i} className="flex flex-col items-center justify-center gap-1 border border-ink/40 px-2 text-center" style={{ height: cell }}>
              <span style={{ fontSize: emoji, lineHeight: 1 }}>{it.emoji}</span>
              <span className={`font-semibold leading-tight text-ink ${textLong ? "text-sm" : n <= 3 ? "text-2xl" : "text-lg"}`}>{it.label}</span>
            </div>
          ))}
        </div>
        {note && <p className="mt-4 text-center text-sm text-ink/70">{note}</p>}
      </div>
    );
  }
  const twoCols = items.length > 6;
  return (
    <div>
      <div className={`grid gap-3 ${twoCols ? "grid-cols-2" : "grid-cols-1"}`}>
        {items.map((it, i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl border-2 border-ink/20 px-3 py-3">
            <span style={{ fontSize: 44, lineHeight: 1 }}>{it.emoji}</span>
            <span className="flex-1 text-lg font-semibold leading-tight text-ink">{it.label}</span>
            <span className="h-[40px] w-[40px] shrink-0 rounded-full border-[3px] border-ink/50" aria-label={`Tick: ${it.label}`} />
          </div>
        ))}
      </div>
      {note && <p className="mt-4 text-center text-sm text-ink/70">{note}</p>}
    </div>
  );
}

// ─── Tracker grid ─────────────────────────────────────────────────────────────
export function TrackerSheet({ rows, columns, note }: { rows: HuntItem[]; columns: string[]; note?: string }) {
  const rowH = Math.max(64, Math.min(100, Math.floor(700 / rows.length)));
  return (
    <div>
      <table className="w-full border-collapse text-ink">
        <thead>
          <tr>
            <th className="border-2 border-ink/40 bg-coral-light px-2 py-2 text-left text-sm">This week</th>
            {columns.map((c) => <th key={c} className="border-2 border-ink/40 bg-coral-light px-1 py-2 text-sm">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ height: rowH }}>
              <td className="w-[230px] border-2 border-ink/40 px-2">
                <span className="flex items-center gap-2"><span style={{ fontSize: 30, lineHeight: 1 }}>{r.emoji}</span><span className="text-[15px] font-semibold leading-tight">{r.label}</span></span>
              </td>
              {columns.map((c) => <td key={c} className="border-2 border-ink/40" aria-label={`${r.label}, ${c}`} />)}
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="mt-4 text-center text-sm text-ink/70">{note}</p>}
    </div>
  );
}

// ─── Word search ──────────────────────────────────────────────────────────────
function buildWordSearch(words: string[], size: number, seed: string) {
  const rng = makeRng(seed);
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const dirs: [number, number][] = size >= 10 ? [[0, 1], [1, 0], [1, 1]] : [[0, 1], [1, 0]];
  const placed: string[] = [];
  // Longest first so the big words find room
  [...words].sort((a, b) => b.length - a.length).forEach((raw) => {
    const w = raw.replace(/[^A-Z]/g, "");
    for (let attempt = 0; attempt < 400; attempt++) {
      const [dr, dc] = dirs[Math.floor(rng() * dirs.length)];
      const r0 = Math.floor(rng() * (size - dr * (w.length - 1)));
      const c0 = Math.floor(rng() * (size - dc * (w.length - 1)));
      if (r0 < 0 || c0 < 0) continue;
      let ok = true;
      for (let k = 0; k < w.length; k++) {
        const ch = grid[r0 + dr * k][c0 + dc * k];
        if (ch !== null && ch !== w[k]) { ok = false; break; }
      }
      if (!ok) continue;
      for (let k = 0; k < w.length; k++) grid[r0 + dr * k][c0 + dc * k] = w[k];
      placed.push(raw);
      return;
    }
  });
  const ABC = "ABCDEFGHIJKLMNOPRSTUWY";
  const letters = grid.map((row) => row.map((ch) => ch ?? ABC[Math.floor(rng() * ABC.length)]));
  return { letters, placed: words.filter((w) => placed.includes(w)) };
}

export function WordSearchSheet({ words, size, seed }: { words: string[]; size: number; seed: string }) {
  const { letters, placed } = buildWordSearch(words, size, seed);
  const cell = Math.min(62, Math.floor(640 / size));
  return (
    <div className="flex flex-col items-center">
      <div className="grid rounded-xl border-[3px] border-ink/60 p-2" style={{ gridTemplateColumns: `repeat(${size}, ${cell}px)` }}>
        {letters.flatMap((row, r) => row.map((ch, c) => (
          <div key={`${r}-${c}`} className="flex items-center justify-center font-bold text-ink" style={{ height: cell, fontSize: cell * 0.5 }}>{ch}</div>
        )))}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-x-8 gap-y-2">
        {placed.map((w) => (
          <span key={w} className="flex items-center gap-2 text-lg font-semibold text-ink">
            <span className="inline-block h-5 w-5 rounded border-2 border-ink/50" />{w}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Design brief / project ───────────────────────────────────────────────────
export function ProjectSheet({ brief }: { brief: ProjectBrief }) {
  const cols = ["Try", ...brief.record];
  return (
    <div className="flex flex-col gap-3 text-ink">
      <div className="flex items-center gap-4 rounded-2xl bg-cream px-4 py-3">
        <span style={{ fontSize: 60, lineHeight: 1 }}>{brief.emoji}</span>
        <div>
          <SectionTitle>The challenge</SectionTitle>
          <p className="text-lg font-semibold leading-snug">{brief.challenge}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-ink/15 px-4 py-2">
          <SectionTitle>You can use</SectionTitle>
          <ul className="list-disc pl-5 text-sm leading-snug">{brief.materials.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div className="rounded-2xl border-2 border-ink/15 px-4 py-2">
          <SectionTitle>Rules</SectionTitle>
          <ul className="list-disc pl-5 text-sm leading-snug">{brief.rules.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>
      <div className="rounded-2xl border-2 border-ink/25 px-4 py-2" style={{ height: 250 }}>
        <SectionTitle>1. Plan it: sketch and label your design</SectionTitle>
      </div>
      <div>
        <SectionTitle>2. Build and test it</SectionTitle>
        <table className="w-full border-collapse text-sm">
          <thead><tr>{cols.map((c) => <th key={c} className="border-2 border-ink/40 bg-coral-light px-2 py-1 text-left">{c}</th>)}</tr></thead>
          <tbody>
            {[1, 2, 3].map((n) => (
              <tr key={n} style={{ height: 44 }}>
                {cols.map((c, k) => <td key={c} className={`border-2 border-ink/40 px-2 ${k === 0 ? "w-14 text-center font-bold" : ""}`} aria-label={k === 0 ? undefined : `Test ${n}: ${c}`}>{k === 0 ? n : ""}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-2xl border-2 border-ink/15 px-4 py-2">
        <SectionTitle>3. Improve it: what worked? what would you change?</SectionTitle>
        {[0, 1].map((k) => <div key={k} className="mt-6 h-0 border-b border-ink/40" />)}
      </div>
      <p className="flex items-end gap-2 text-sm text-ink/70">Team: <span className="h-5 flex-1 border-b border-ink/40" aria-label="Team members" /></p>
    </div>
  );
}

// ─── High-contrast baby cards ─────────────────────────────────────────────────
function ContrastArt({ pattern, s }: { pattern: ContrastPattern; s: number }) {
  const c = s / 2;
  switch (pattern) {
    case "stripes":
      return <>{Array.from({ length: 6 }, (_, i) => i % 2 === 0 && <rect key={i} x={(i * s) / 6} y={0} width={s / 6} height={s} fill="#000" />)}</>;
    case "bullseye":
      return <>{[0.46, 0.36, 0.26, 0.16, 0.07].map((r, i) => <circle key={i} cx={c} cy={c} r={r * s} fill={i % 2 === 0 ? "#000" : "#fff"} />)}</>;
    case "checks": {
      const n = 5, q = s / n;
      return <>{Array.from({ length: n * n }, (_, i) => ((i % n) + Math.floor(i / n)) % 2 === 0 && <rect key={i} x={(i % n) * q} y={Math.floor(i / n) * q} width={q} height={q} fill="#000" />)}</>;
    }
    case "spiral": {
      const pts: string[] = [];
      for (let t = 0; t <= 6 * Math.PI; t += 0.1) {
        const r = (t / (6 * Math.PI)) * s * 0.44;
        pts.push(`${(c + r * Math.cos(t)).toFixed(1)},${(c + r * Math.sin(t)).toFixed(1)}`);
      }
      return <polyline points={pts.join(" ")} fill="none" stroke="#000" strokeWidth={s * 0.06} strokeLinecap="round" />;
    }
    case "dots": {
      const n = 4, q = s / n;
      return <>{Array.from({ length: n * n }, (_, i) => <circle key={i} cx={(i % n) * q + q / 2} cy={Math.floor(i / n) * q + q / 2} r={q * 0.3} fill="#000" />)}</>;
    }
    case "zigzag":
      return <>{[0.2, 0.5, 0.8].map((y, i) => {
        const pts = Array.from({ length: 7 }, (_, k) => `${(k * s) / 6},${(y + (k % 2 === 0 ? -0.08 : 0.08)) * s}`).join(" ");
        return <polyline key={i} points={pts} fill="none" stroke="#000" strokeWidth={s * 0.07} strokeLinejoin="miter" />;
      })}</>;
    case "waves":
      return <>{[0.22, 0.5, 0.78].map((y, i) => {
        const pts: string[] = [];
        for (let x = 0; x <= s; x += 4) pts.push(`${x},${(y * s + Math.sin((x / s) * 4 * Math.PI) * s * 0.07).toFixed(1)}`);
        return <polyline key={i} points={pts.join(" ")} fill="none" stroke="#000" strokeWidth={s * 0.07} />;
      })}</>;
    case "face":
      return (
        <>
          <circle cx={c} cy={c} r={s * 0.44} fill="none" stroke="#000" strokeWidth={s * 0.05} />
          <circle cx={c - s * 0.15} cy={c - s * 0.1} r={s * 0.07} fill="#000" />
          <circle cx={c + s * 0.15} cy={c - s * 0.1} r={s * 0.07} fill="#000" />
          <path d={`M ${c - s * 0.18} ${c + s * 0.12} Q ${c} ${c + s * 0.3} ${c + s * 0.18} ${c + s * 0.12}`} fill="none" stroke="#000" strokeWidth={s * 0.05} strokeLinecap="round" />
        </>
      );
    case "star": {
      const { d } = shapePath("star", c, c, s * 0.85);
      return <path d={d} fill="#000" />;
    }
  }
}

export function HighContrastSheet({ patterns }: { patterns: ContrastPattern[] }) {
  const s = 300;
  return (
    <div>
      <div className="grid grid-cols-2 justify-items-center gap-6">
        {patterns.slice(0, 4).map((p, i) => (
          <div key={i} className="border-2 border-dashed border-ink/30 p-3">
            <svg viewBox={`0 0 ${s} ${s}`} width={s} height={s} style={{ display: "block" }} aria-label={`High-contrast ${p} pattern`}>
              <rect x="0" y="0" width={s} height={s} fill="#fff" />
              <ContrastArt pattern={p} s={s} />
            </svg>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-ink/70">
        ✂️ Cut out. Hold 20–30 cm from baby&apos;s face, stand beside the change mat, or prop up in tummy time. Swap cards when baby loses interest.
      </p>
    </div>
  );
}

// ─── Big shapes for toddlers and twos ─────────────────────────────────────────
export function BigShapeSheet({ shapes, label }: { shapes: TraceShape[]; label?: string }) {
  const one = shapes.length === 1;
  const W = 760, H = one ? 720 : 780;
  const size = one ? 640 : 340;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} aria-label={`Big ${shapes.join(" and ")} outline`}>
      {shapes.map((sh, i) => {
        const cy = one ? H / 2 - 10 : 185 + i * 390;
        const { d } = shapePath(sh, W / 2, cy, size);
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="#333" strokeWidth="10" strokeLinejoin="round" />
            {!one && <text x={W / 2} y={cy + size / 2 + 34} fontSize="28" textAnchor="middle" fontWeight="bold" fill="#555">{sh}</text>}
          </g>
        );
      })}
      {label && <text x={W / 2} y={H - 8} fontSize="34" textAnchor="middle" fontWeight="bold" fill="#555">{label}</text>}
    </svg>
  );
}

// ─── Fill-in table ────────────────────────────────────────────────────────────
export function WordTableSheet({ columns, rows, note }: { columns: string[]; rows: string[][]; note?: string }) {
  const rowH = Math.max(52, Math.min(100, Math.floor(720 / rows.length)));
  const narrowFirst = columns.length > 3;
  return (
    <div>
      <table className="w-full table-fixed border-collapse text-ink">
        <thead>
          <tr>{columns.map((c, i) => (
            <th key={i} className={`border-2 border-ink/40 bg-coral-light px-2 py-2 text-left text-sm ${i === 0 ? (narrowFirst ? "w-[24%]" : columns.length === 2 ? "w-[42%]" : "w-[30%]") : ""}`}>{c}</th>
          ))}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ height: rowH }}>
              {columns.map((c, k) => (
                <td key={k} className={`border-2 border-ink/40 px-2 align-top pt-1.5 ${k === 0 ? "text-[15px] font-semibold leading-snug" : ""}`}
                  aria-label={k > 0 ? `${r[0] || `Row ${i + 1}`}: ${c}` : undefined}>
                  {r[k] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="mt-4 text-center text-sm text-ink/70">{note}</p>}
    </div>
  );
}

// ─── First–then board ─────────────────────────────────────────────────────────
const FIRST_THEN_PICS: [string, string][] = [
  ["🧼", "Wash hands"], ["🍎", "Eat"], ["🧸", "Play"], ["🌳", "Outside"],
  ["🚽", "Toilet"], ["📖", "Story"], ["😴", "Rest"], ["🏠", "Home"],
];

export function FirstThenSheet() {
  const box = (label: string) => (
    <div className="flex flex-1 flex-col items-center rounded-2xl border-[3px] border-ink/60">
      <span className="w-full rounded-t-xl bg-coral-light py-1.5 text-center text-2xl font-bold text-ink">{label}</span>
      <div className="h-[230px]" aria-label={`${label} picture goes here`} />
    </div>
  );
  return (
    <div>
      <div className="flex items-center gap-4">
        {box("First")}
        <span className="text-5xl text-ink/70">➜</span>
        {box("Then")}
      </div>
      <p className="mb-2 mt-8 text-xs font-bold uppercase tracking-widest text-ink/70">✂️ Cut out the pictures (or use routine cards)</p>
      <div className="grid grid-cols-4 gap-0">
        {FIRST_THEN_PICS.map(([e, l]) => (
          <div key={l} className="flex h-[168px] flex-col items-center justify-center gap-1 border-2 border-dashed border-ink/30">
            <span style={{ fontSize: 72, lineHeight: 1 }}>{e}</span>
            <span className="text-lg font-bold text-ink">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
