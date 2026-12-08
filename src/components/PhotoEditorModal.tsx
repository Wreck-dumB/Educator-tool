"use client";

import { useEffect, useRef, useState } from "react";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface HistoryEntry {
  width: number;
  height: number;
  data: ImageData;
  wasBlur: boolean;
}

interface Props {
  file: File;
  onSave: (blob: Blob) => void;
  onCancel: () => void;
}

type Tool = "blur" | "crop";

// Working resolution cap — keeps editing snappy on phones and, since the
// upload path does no server-side resizing at all, also caps final file size.
const MAX_DIMENSION = 1600;
const BLUR_PX = 20;
const MAX_HISTORY = 12;
const MIN_RECT = 8; // px, in canvas-internal coordinates — ignore accidental taps

export default function PhotoEditorModal({ file, onSave, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<HistoryEntry[]>([]);
  const draggingRef = useRef<{ x: number; y: number } | null>(null);
  const liveRectRef = useRef<Rect | null>(null);

  const [tool, setTool] = useState<Tool>("blur");
  const [ready, setReady] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [blurCount, setBlurCount] = useState(0);
  const [dragRect, setDragRect] = useState<Rect | null>(null);
  const [pendingCrop, setPendingCrop] = useState<Rect | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 1, height: 1 });

  // Load the source photo into the working canvas once, at a capped resolution.
  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (cancelled) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      historyRef.current = [];
      setCanUndo(false);
      setBlurCount(0);
      setCanvasSize({ width: canvas.width, height: canvas.height });
      setReady(true);
    };
    img.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function pushHistory(wasBlur: boolean) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current.push({ width: canvas.width, height: canvas.height, data, wasBlur });
    if (historyRef.current.length > MAX_HISTORY) historyRef.current.shift();
    setCanUndo(true);
  }

  function undo() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const last = historyRef.current.pop();
    if (!canvas || !ctx || !last) return;
    canvas.width = last.width;
    canvas.height = last.height;
    ctx.putImageData(last.data, 0, 0);
    setCanvasSize({ width: last.width, height: last.height });
    setCanUndo(historyRef.current.length > 0);
    if (last.wasBlur) setBlurCount((c) => Math.max(0, c - 1));
  }

  function getPos(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * scaleY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!ready) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = getPos(e);
    liveRectRef.current = null;
    setDragRect(null);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!draggingRef.current) return;
    const start = draggingRef.current;
    const pos = getPos(e);
    const rect = {
      x: Math.min(start.x, pos.x),
      y: Math.min(start.y, pos.y),
      w: Math.abs(pos.x - start.x),
      h: Math.abs(pos.y - start.y),
    };
    liveRectRef.current = rect;
    setDragRect(rect);
  }

  // Reads the drag result from a ref (not the setDragRect updater) and applies
  // it as a plain side effect here — React can invoke a setState updater more
  // than once for a single update (e.g. Strict Mode's dev-only double-invoke
  // check), which previously caused a single drag to bake the blur twice.
  function handlePointerUp() {
    if (!draggingRef.current) return;
    draggingRef.current = null;
    const rect = liveRectRef.current;
    liveRectRef.current = null;
    setDragRect(null);
    if (!rect || rect.w < MIN_RECT || rect.h < MIN_RECT) return;
    if (tool === "blur") {
      applyBlur(rect);
    } else {
      setPendingCrop(rect);
    }
  }

  // Blurs are baked directly into the canvas pixel data (not stored as a
  // removable overlay) so a redacted region can never be un-blurred later —
  // this is a confidentiality tool, so the effect must be irreversible once saved.
  function applyBlur(rect: Rect) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    pushHistory(true);
    const offscreen = document.createElement("canvas");
    offscreen.width = canvas.width;
    offscreen.height = canvas.height;
    const octx = offscreen.getContext("2d");
    if (!octx) return;
    // Blur the whole frame, then clip to just the marked rect, so the
    // blurred patch blends smoothly instead of showing a hard-edged blur.
    octx.filter = `blur(${BLUR_PX}px)`;
    octx.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.drawImage(offscreen, 0, 0);
    ctx.restore();
    setBlurCount((c) => c + 1);
  }

  function applyCrop() {
    if (!pendingCrop) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    pushHistory(false);
    const { x, y, w, h } = pendingCrop;
    const croppedW = Math.round(w);
    const croppedH = Math.round(h);
    const cropped = document.createElement("canvas");
    cropped.width = croppedW;
    cropped.height = croppedH;
    const cctx = cropped.getContext("2d");
    if (!cctx) return;
    cctx.drawImage(canvas, x, y, w, h, 0, 0, croppedW, croppedH);
    canvas.width = croppedW;
    canvas.height = croppedH;
    ctx.drawImage(cropped, 0, 0);
    setCanvasSize({ width: croppedW, height: croppedH });
    setPendingCrop(null);
    setDragRect(null);
  }

  function cancelCrop() {
    setPendingCrop(null);
    setDragRect(null);
  }

  function handleSave() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(
      (blob) => {
        if (blob) onSave(blob);
      },
      "image/jpeg",
      0.9,
    );
  }

  const showRect = pendingCrop ?? dragRect;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-2xl bg-white p-4 shadow-xl">
        <h3 className="text-sm font-semibold text-ink">Edit photo</h3>
        <p className="mt-1 text-xs text-ink/70">
          Draw a box over any other children visible in the photo to blur their faces before
          saving — only this observation&apos;s child may be identifiable.
        </p>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTool("blur");
              cancelCrop();
            }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              tool === "blur"
                ? "border-coral bg-coral-dark text-white"
                : "border-coral-light text-ink/70 hover:border-coral hover:text-ink"
            }`}
          >
            🔲 Blur area
          </button>
          <button
            type="button"
            onClick={() => setTool("crop")}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              tool === "crop"
                ? "border-coral bg-coral-dark text-white"
                : "border-coral-light text-ink/70 hover:border-coral hover:text-ink"
            }`}
          >
            ✂️ Crop
          </button>
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="ml-auto rounded-full border border-coral-light px-3 py-1 text-xs font-semibold text-ink/70 hover:border-coral hover:text-ink disabled:opacity-30"
          >
            ↺ Undo
          </button>
        </div>

        <div className="relative mt-3 flex flex-1 items-center justify-center overflow-auto rounded-xl bg-ink/5 p-2">
          {!ready && <p className="p-8 text-sm text-ink/70">Loading photo…</p>}
          <div className="relative" style={{ display: ready ? "block" : "none" }}>
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="max-h-[55vh] max-w-full touch-none rounded-lg"
            />
            {showRect && (
              <div
                className="pointer-events-none absolute border-2 border-coral bg-coral/10"
                style={{
                  left: `${(showRect.x / canvasSize.width) * 100}%`,
                  top: `${(showRect.y / canvasSize.height) * 100}%`,
                  width: `${(showRect.w / canvasSize.width) * 100}%`,
                  height: `${(showRect.h / canvasSize.height) * 100}%`,
                }}
              />
            )}
          </div>
        </div>

        {blurCount > 0 && (
          <p className="mt-2 text-xs text-sage-dark">
            {blurCount} area{blurCount > 1 ? "s" : ""} blurred
          </p>
        )}

        {pendingCrop && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={applyCrop}
              className="flex-1 rounded-xl bg-coral-dark px-3 py-2 text-sm font-semibold text-white hover:bg-coral-deep"
            >
              Apply crop
            </button>
            <button
              type="button"
              onClick={cancelCrop}
              className="rounded-xl border border-coral-light px-3 py-2 text-sm font-semibold text-ink/70 hover:border-coral hover:text-ink"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-xl border border-coral-light px-3 py-2 text-sm font-semibold text-ink/70 hover:border-coral hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!ready || !!pendingCrop}
            className="flex-1 rounded-xl bg-coral-dark px-3 py-2 text-sm font-semibold text-white hover:bg-coral-deep disabled:opacity-40"
          >
            Save photo
          </button>
        </div>
      </div>
    </div>
  );
}
