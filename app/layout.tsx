import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Backdrop } from "@/components/Backdrop";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Serif for headings, like a printed chess book
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Analyze unlimited chess games for free with Kibitz. Paste a PGN, import from Chess.com or Lichess, find blunders and understand every move with Kibby.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Free Chess Game Review & Analysis – Kibitz Chess",
  description: DESCRIPTION,
  applicationName: "Kibitz Chess",
  openGraph: {
    type: "website",
    siteName: "Kibitz Chess",
    title: "Free Chess Game Review & Analysis – Kibitz Chess",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Free Chess Game Review & Analysis – Kibitz Chess", description: DESCRIPTION },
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
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script id="theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
      </head>
      <body className="relative isolate flex min-h-full flex-col">
        <Backdrop />
        {children}
      </body>
    </html>
  );
}
