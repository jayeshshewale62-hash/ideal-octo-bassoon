import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const display = Space_Grotesk({ subsets: ["latin"], weight: ["700"], variable: "--font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["800"], variable: "--font-mono", display: "swap" });
const sans = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dontletitdie.lol";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "dontletitdie.lol — 60 minutes. One clock. Don't let it die.",
  description:
    "A real-time 60-minute internet countdown. Pay $2 to reset the clock and hijack the homepage spotlight. If it hits zero, the last savior is immortalized forever.",
  openGraph: {
    title: "dontletitdie.lol",
    description: "60 minutes. One clock. The whole internet. Don't let it die.",
    url: siteUrl,
    siteName: "dontletitdie.lol",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "dontletitdie.lol",
    description: "60 minutes. One clock. The whole internet. Don't let it die.",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} ${sans.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
