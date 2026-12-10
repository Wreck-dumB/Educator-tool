"use client";

import { useEffect, useRef, useState } from "react";
import type { ChildSignInRow } from "@/lib/supabase/signinBoard";

export interface HandoverInfo {
  by: string;
  relationship: string;
  signature: string | null;
}

/**
 * Regulation 158: the attendance record shows who delivered and collected the
 * child, with their signature (or an educator's on their behalf). Anyone
 * marked "not authorised to collect" is refused at the kiosk.
 */
export default function HandoverDialog({
  child,
  mode,
  onCancel,
  onConfirm,
}: {
  child: ChildSignInRow;
  mode: "in" | "out";
  onCancel: () => void;
  onConfirm: (info: HandoverInfo) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [who, setWho] = useState<string>("");
  const [other, setOther] = useState("");
  const [error, setError] = useState("");

  const choices = child.contacts.filter((c) => c.canCollect);
  const blocked = child.contacts.filter((c) => c.blocked);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1f2937";
  }, []);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    drawing.current = true;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasInk(true);
  }
  function clear() {
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    setHasInk(false);
  }

  function confirm() {
    const isEducator = who === "__educator";
    const name = who === "__other" ? other.trim() : isEducator ? "Educator on behalf of family" : who;
    if (!name) return setError(mode === "in" ? "Who is dropping off?" : "Who is collecting?");
    const hit = blocked.find((b) => b.name.trim().toLowerCase() === name.toLowerCase());
    if (hit) return setError(`${hit.name} is NOT authorised to collect ${child.first_name}. Do not release the child. Get the Responsible Person.`);
    if (mode === "out" && who === "__other") {
      return setError(`${name} isn't an authorised person for ${child.first_name}. Only release the child with written or phone authorisation from a parent, recorded by the Responsible Person.`);
    }
    if (!isEducator && !hasInk) return setError("Please sign in the box.");
    const contact = child.contacts.find((c) => c.name === name);
    onConfirm({
      by: name,
      relationship: contact?.relationship ?? (isEducator ? "educator" : "other"),
      signature: hasInk ? canvasRef.current!.toDataURL("image/png") : null,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
        <h2 className="font-display text-xl font-semibold text-ink">
          {mode === "in" ? `Sign ${child.first_name} in` : `Sign ${child.first_name} out`}
        </h2>
        {child.court_orders_held && (
          <p className="mt-2 rounded-xl bg-coral/10 px-3 py-2 text-xs font-semibold text-coral-dark">
            ⚠ Educator check needed before {child.first_name} goes home. Families: please see an educator.
          </p>
        )}
        <p className="mt-3 text-sm font-medium text-ink/70">{mode === "in" ? "Who is dropping off?" : "Who is collecting?"}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {choices.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => { setWho(c.name); setError(""); }}
              className={`rounded-full border-2 px-3 py-1.5 text-sm ${who === c.name ? "border-sage bg-sage-light font-semibold" : "border-coral-light"}`}
            >
              {c.name}{c.relationship ? ` (${c.relationship})` : ""}
            </button>
          ))}
          <button type="button" onClick={() => { setWho("__other"); setError(""); }} className={`rounded-full border-2 px-3 py-1.5 text-sm ${who === "__other" ? "border-sage bg-sage-light font-semibold" : "border-coral-light"}`}>
            Someone else
          </button>
          <button type="button" onClick={() => { setWho("__educator"); setError(""); }} className={`rounded-full border-2 px-3 py-1.5 text-sm ${who === "__educator" ? "border-sage bg-sage-light font-semibold" : "border-coral-light"}`}>
            Educator records it
          </button>
        </div>
        {who === "__other" && (
          <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Full name" className="mt-2 w-full rounded-xl border border-coral-light px-3 py-2 text-sm" />
        )}
        {who !== "__educator" && (
          <>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm font-medium text-ink/70">Signature</p>
              <button type="button" onClick={clear} className="text-xs text-ink/70 hover:text-coral-dark">Clear</button>
            </div>
            <canvas
              ref={canvasRef}
              width={480}
              height={160}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={() => (drawing.current = false)}
              className="mt-1 h-32 w-full touch-none rounded-xl border-2 border-dashed border-coral-light"
              aria-label="Signature pad"
            />
          </>
        )}
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-coral-dark">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm text-ink/70">Cancel</button>
          <button type="button" onClick={confirm} className="rounded-full bg-coral-dark px-5 py-2 text-sm font-semibold text-white">
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
