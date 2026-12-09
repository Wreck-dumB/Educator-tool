import type { Metadata, Viewport } from "next";
import { Nunito, Fredoka } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import PwaRegister from "@/components/PwaRegister";
import InstallPrompt from "@/components/InstallPrompt";
import DoubleSubmitGuard from "@/components/DoubleSubmitGuard";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  weight: ["500", "600", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DR. SparkPlay — Run the centre, not the photocopier",
  description: "The all-in-one platform for Australian early learning centres. Observations, programming, compliance, and family communication — with AI that does the writing nobody has time for.",
  appleWebApp: {
    capable: true,
    title: "DR. SparkPlay",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "DR. SparkPlay — Run the centre, not the photocopier",
    description: "The all-in-one platform for Australian early learning centres with AI assistance.",
    type: "website",
    locale: "en_AU",
    url: "https://sparkplay-lyart.vercel.app",
    siteName: "DR. SparkPlay",
  },
  twitter: {
    card: "summary_large_image",
    title: "DR. SparkPlay — Run the centre, not the photocopier",
    description: "The all-in-one platform for Australian early learning centres.",
  },
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large",
    "max-video-preview": -1,
  },
  keywords: ["early learning", "early childhood", "childcare", "EYLF", "NQF", "observations", "activities", "compliance", "Australian"],
};

export const viewport: Viewport = {
  themeColor: "#e8825a",
  width: "device-width",
  initialScale: 1,
  // Pinch-zoom stays on (people with low vision need it). Phones' zoom-on-tap
  // for small inputs is prevented in globals.css instead.
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable} h-full antialiased`}
    >
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="min-h-full flex flex-col bg-cream text-ink">
        {children}
        <PwaRegister />
        <DoubleSubmitGuard />
        <InstallPrompt />
        {/* The analytics script is only served by Vercel. Locally (the test
            suite's production build) the request gets an HTML page back and
            the browser throws "Unexpected token '<'", which Sentry emailed. */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
