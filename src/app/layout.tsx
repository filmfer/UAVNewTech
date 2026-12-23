import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "UAVNewTech — Research & Technical Intelligence in UAVs, LiDAR & Remote Sensing",
  description:
    "Curated peer-reviewed scientific papers, preprints, and credible technical editorials in autonomous UAVs, airborne LiDAR, photogrammetry, precision agriculture, wildfire sensing, and Earth observation.",
  openGraph: {
    title: "UAVNewTech — Research Briefing",
    description:
      "Prioritizing peer-reviewed scientific innovation and credible editorials in UAVs, LiDAR, and remote sensing.",
    images: [{ url: "/images/header-banner.jpg", width: 1408, height: 768 }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-paper font-sans text-ink antialiased selection:bg-pine/15 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
