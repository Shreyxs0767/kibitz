import type { Metadata } from "next";
import { PROSE } from "@/components/content/Article";
import { breadcrumbs, JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Privacy – Kibitz",
  description: "What Kibitz stores and what it doesn't: games are analysed on your device, no analytics, no ads, and cloud sync only if you sign in.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <article>
      <JsonLd data={breadcrumbs(["Privacy", "/privacy"])} />
      <h1 className="font-serif text-[40px] font-medium leading-[1.08] tracking-tight md:text-[52px]">Privacy</h1>
      <p className="mt-5 text-[18px] leading-relaxed text-muted">
        Short version: your games are analysed in your own browser, we don&apos;t track you, and nothing is stored on a server unless you choose to sign in.
      </p>
      <div className={PROSE}>
        <h2>Your games</h2>
        <p>
          The Stockfish engine runs inside your browser. When you paste, upload or import a game, the moves are analysed on your device and are not sent to
          Kibitz. Your last pasted game is kept in your browser&apos;s local storage so it&apos;s still there if you reload; it never leaves your device.
        </p>
        <h2>Accounts and cloud sync</h2>
        <p>
          You can use everything without an account. If you sign in, Kibitz saves your profile, your stats and the mistakes you chose to practise, so they
          follow you between devices. That data is stored with our database provider, Supabase. Reviewed games themselves are not uploaded.
        </p>
        <h2>Services Kibitz talks to</h2>
        <ul>
          <li>
            <strong>Chess.com and Lichess</strong>, only when you import games by username, to fetch your public games.
          </li>
          <li>
            <strong>Lichess</strong> for puzzles and the opening explorer.
          </li>
          <li>
            <strong>Hugging Face</strong>, once, to download the voice model if you turn on Kibby&apos;s voice. The voice then runs on your device.
          </li>
        </ul>
        <h2>What we don&apos;t do</h2>
        <ul>
          <li>No analytics or tracking scripts.</li>
          <li>No advertising and no selling of data.</li>
          <li>No account needed: everything except cloud sync works without one.</li>
        </ul>
        <h2>Clearing your data</h2>
        <p>
          <strong>Reset my progress</strong> on the Profile page clears your stats and saved mistakes. Clearing this site&apos;s data in your browser removes
          everything stored on your device.
        </p>
      </div>
    </article>
  );
}
