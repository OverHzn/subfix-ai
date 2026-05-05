import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "SubFix AI - Translate, clean and polish messy subtitles into natural Indonesian",
  description:
    "AI-powered subtitle fixer for SRT/VTT/TXT files. Cleans broken OCR/auto-translation, translates foreign dialogue into natural Indonesian, preserves timestamps, exports polished subtitle files.",
  applicationName: "SubFix AI",
  icons: [{ rel: "icon", url: "/favicon.svg" }],
};

export const viewport: Viewport = {
  themeColor: "#05060B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-screen text-white antialiased">{children}</body>
    </html>
  );
}
