import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GGVAL // VALORANT Tactical Scouting & Operator Profiler",
  description:
    "Cloud9 x JetBrains Hackathon 2026: Evidence-backed VALORANT utility placement, Operator tendency profiling, anti-strat briefs, and 2D Round Replay Theatre.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#0F1923] text-[#ECE8E1] antialiased selection:bg-[#FF4655]/30 selection:text-[#ECE8E1]">
        {children}
      </body>
    </html>
  );
}
