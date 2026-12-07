import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import Script from "next/script";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Page titles only: a plain book serif for a classic feel
const sourceSerif = Source_Serif_4({
  variable: "--font-display",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Analyze unlimited chess games for free with Kibitz. Paste a PGN, import from Chess.com or Lichess, find blunders and understand every move with Kibby.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Free Chess Game Review & Analysis – Kibitz",
  description: DESCRIPTION,
  applicationName: "Kibitz Chess",
  openGraph: {
    type: "website",
    siteName: "Kibitz Chess",
    title: "Free Chess Game Review & Analysis – Kibitz",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Free Chess Game Review & Analysis – Kibitz", description: DESCRIPTION },
  // Proves to Google Search Console that this site is ours (the code is public by design).
  verification: { google: "y0PiUtEneyMcVGzg94wqpuDjvoYQAyAz9oVeMYmgPNo" },
};

export const viewport: Viewport = {
  themeColor: "#0b0e0c",
};

// Applies the saved theme before the page paints, so there's no flash.
const themeScript = `try{if(localStorage.getItem("kibitz-theme")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${sourceSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script id="theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
      </head>
      <body className="relative isolate flex min-h-full flex-col">
        {children}
      </body>
    </html>
  );
}
