import type { Metadata, Viewport } from "next";
import { Alexandria, Amiri_Quran, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const display = Alexandria({ subsets: ["arabic", "latin"], weight: ["500", "700", "800"], variable: "--font-display", display: "swap" });
const body = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-body", display: "swap" });
const quran = Amiri_Quran({ subsets: ["arabic"], weight: "400", variable: "--font-quran", display: "swap", preload: false });

const site =
  process.env.NEXT_PUBLIC_APP_URL || process.env.URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "شرارة SPARK: عندك مجموعة؟ عندك شرارة.", template: "%s | شرارة" },
  description: "صف مجموعتك ووقتك وهدفك، وتبني لك شرارة جلسة كاملة وتقودها معك خطوة بخطوة. بلا تسجيل ولا تحميل.",
  openGraph: { type: "website", locale: "ar", siteName: "شرارة SPARK" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${display.variable} ${body.variable} ${quran.variable}`}>
      <body>{children}</body>
    </html>
  );
}
