import { Andika } from "next/font/google";
import { traceFont, WORKSHEET_FONT_STACK } from "@/app/worksheet/fonts/trace";

const andika = Andika({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-andika",
});

export default function WorksheetLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${andika.variable} ${traceFont.variable}`} style={{ fontFamily: WORKSHEET_FONT_STACK }}>{children}</div>;
}
