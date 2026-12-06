import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Backdrop } from "@/components/Backdrop";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kibitz — free chess game review",
  description: "Free, unlimited chess game reviews powered by Stockfish, running in your browser.",
};

export const viewport: Viewport = {
  themeColor: "#0b0c0f",
};

// Applies the saved theme before the page paints, so there's no flash.
const themeScript = `try{if(localStorage.getItem("kibitz-theme")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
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
