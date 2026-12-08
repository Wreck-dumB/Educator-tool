"use client";

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-full border-2 border-coral px-4 py-1.5 text-sm font-semibold text-coral-dark hover:bg-coral-light">
      Print
    </button>
  );
}
