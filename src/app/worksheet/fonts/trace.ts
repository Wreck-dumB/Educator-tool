import localFont from "next/font/local";

// Andika with each letter's overlapping pieces merged into one outline
// (fontTools removeOverlaps). Hollow/outlined letters on worksheets stroke the
// glyph outline, and stock Andika builds letters like K, t, f, x, R, 4 from
// overlapping pieces, so every join showed crossed lines. Filled text looks
// identical. Latin + Latin-1 only; rarer letters fall back to Andika.
// Andika is a Reserved Font Name under the SIL OFL, hence the new family name.
// See fonts/OFL.txt and scripts/build-trace-font.py.
export const traceFont = localFont({
  src: [
    { path: "./SparkPlayTrace-Regular.woff2", weight: "400", style: "normal" },
    { path: "./SparkPlayTrace-Bold.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-trace",
});

export const WORKSHEET_FONT_STACK = "var(--font-trace), var(--font-andika), 'Andika', Arial, sans-serif";
