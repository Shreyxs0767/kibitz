"use client";

import { ArrowRight, Sword } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { Radar } from "@/components/ui/Radar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { RATES, winRates, type WinRate } from "@/lib/analysis/skills";
import { fetchChessComGames } from "@/lib/import/chesscom";
import { fetchLichessGames } from "@/lib/import/lichess";
import type { GameSummary } from "@/lib/import/types";
import { Segmented } from "./Weaknesses";

type Site = "chesscom" | "lichess";
const SITE_NAMES: Record<Site, string> = { chesscom: "Chess.com", lichess: "Lichess" };
const WANT = 100;
const THEM = "#8fc1ff";
const ease = [0.23, 1, 0.32, 1] as const;

function fetchGames(site: Site, name: string, signal: AbortSignal): Promise<GameSummary[]> {
  return site === "chesscom" ? fetchChessComGames(name, { signal, want: WANT, maxMonths: 6 }) : fetchLichessGames(name, { signal, want: WANT });
}

interface Result {
  you: { name: string; rates: WinRate[] };
  them: { name: string; rates: WinRate[] };
}

/** A round initial badge for a player, gold for you and blue for them. */
function Plate({ name, you, sub }: { name: string; you?: boolean; sub: string }) {
  const color = you ? "var(--gold)" : THEM;
  return (
    <div className={`flex min-w-0 items-center gap-3 ${you ? "" : "sm:flex-row-reverse sm:text-right"}`}>
      <span
        className="grid h-12 w-12 shrink-0 place-items-center rounded-full font-serif text-[22px] font-medium text-[#14110b]"
        style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${color} 60%, white), ${color})`, boxShadow: `0 10px 24px -12px ${color}` }}
      >
        {name ? name[0].toUpperCase() : "?"}
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color }}>
          {sub}
        </span>
        <span className="block truncate text-[16px] font-semibold">{name || "Pick a player"}</span>
      </span>
    </div>
  );
}

/**
 * Your win rates next to any player's on the same site: six slices side by side on one chart.
 * Each side is measured from their own games, not games against each other.
 */
export function PlayerComparison({ accounts, rivals = [] }: { accounts: Partial<Record<Site, string>>; rivals?: { site: Site; name: string }[] }) {
  const sites = (Object.keys(SITE_NAMES) as Site[]).filter((s) => accounts[s]);
  const [picked, setPicked] = useState<Site | undefined>(undefined);
  const site = picked && accounts[picked] ? picked : sites[0];
  const [rival, setRival] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => () => abort.current?.abort(), []);
  const me = site && accounts[site];
  if (!site || !me) return null;
  // People you've played lately on this site, as one-tap picks
  const recent = [...new Set(rivals.filter((r) => r.site === site).map((r) => r.name))].slice(0, 5);

  async function compare(name: string) {
    name = name.trim();
    if (!name || !site || !me) return;
    setRival(name);
    abort.current?.abort();
    const ctrl = (abort.current = new AbortController());
    setLoading(true);
    setError(null);
    try {
      const [mine, theirs] = await Promise.all([fetchGames(site, me, ctrl.signal), fetchGames(site, name, ctrl.signal)]);
      setResult({ you: { name: me, rates: winRates(mine, me) }, them: { name, rates: winRates(theirs, name) } });
    } catch (err) {
      if (!ctrl.signal.aborted) setError((err as Error).message);
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }

  const lead = result ? result.you.rates.filter((r, i) => r.rate !== null && result.them.rates[i].rate !== null && r.rate > result.them.rates[i].rate!).length : 0;
  const trail = result ? result.you.rates.filter((r, i) => r.rate !== null && result.them.rates[i].rate !== null && r.rate < result.them.rates[i].rate!).length : 0;

  return (
    <SpotlightCard className="p-6 md:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgb(143_193_255/0.14),transparent)]" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FeatureIcon icon={Sword} tone="blue" size={38} />
          <div>
            <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Player comparison</h2>
            <p className="text-[13px] text-faint">Your win rates next to any player&apos;s, from up to {WANT} recent games each</p>
          </div>
        </div>
        {sites.length > 1 && (
          <Segmented
            options={sites}
            value={site}
            onChange={(s) => {
              setPicked(s);
              setResult(null);
            }}
            label="Site"
            render={(s) => SITE_NAMES[s]}
          />
        )}
      </div>

      {/* The versus stage: you on the left, whoever you pick on the right */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          compare(rival);
        }}
        className="relative mt-5 overflow-hidden rounded-2xl border border-line bg-[linear-gradient(100deg,rgb(220_170_72/0.1),transparent_40%,transparent_60%,rgb(143_193_255/0.1))] p-4 sm:p-5"
      >
        <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <Plate name={me} you sub="You" />
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-line-strong bg-surface font-serif text-[15px] italic text-muted shadow-[0_0_0_6px_var(--surface-2)]">
            vs
          </span>
          <Plate name={rival.trim()} sub="Opponent" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <label className="min-w-[200px] flex-1">
            <span className="sr-only">A {SITE_NAMES[site]} username to compare with</span>
            <input
              value={rival}
              onChange={(e) => setRival(e.target.value)}
              placeholder={`Any ${SITE_NAMES[site]} username`}
              autoCapitalize="off"
              spellCheck={false}
              className="h-11 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
            />
          </label>
          <button type="submit" disabled={!rival.trim() || loading} className="btn btn-gold h-11 px-5 text-[14px]">
            {loading ? "Comparing…" : "Compare"} {!loading && <ArrowRight size={15} weight="bold" />}
          </button>
        </div>
        {recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-faint">Played lately:</span>
            {recent.map((r) => (
              <button
                key={r}
                type="button"
                disabled={loading}
                onClick={() => compare(r)}
                className="pressable rounded-full border border-line bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-muted transition-colors duration-150 hover:border-[rgb(143_193_255/0.5)] hover:text-text"
              >
                {r}
              </button>
            ))}
          </div>
        )}
        {loading && (
          <div className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden>
            <div className="h-full w-full animate-[shimmer_1.1s_linear_infinite] bg-[linear-gradient(90deg,transparent,var(--gold),transparent)] bg-[length:200%_100%]" />
          </div>
        )}
      </form>
      {error && (
        <p role="alert" className="mt-3 rounded-xl px-3 py-2 text-[13px]" style={{ color: "var(--l-blunder)", background: "color-mix(in srgb, var(--l-blunder) 10%, transparent)" }}>
          {error}
        </p>
      )}

      {!result ? (
        // A faded preview of the chart, so it's clear what a comparison gives you
        <div className="relative mx-auto mt-4 max-w-[440px] opacity-40" aria-hidden>
          <Radar label="" showValues={false} axes={Object.values(RATES)} series={[]} />
          <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] font-semibold text-muted">Your chart appears here</p>
        </div>
      ) : (
        <div className="mt-6 grid items-center gap-6 xl:grid-cols-2">
          <div className="mx-auto w-full max-w-[500px]">
            <p className="mb-2 text-center text-[14px]">
              {lead > trail ? (
                <span className="font-semibold text-gold">You lead in {lead} of 6</span>
              ) : lead < trail ? (
                <span className="font-semibold" style={{ color: THEM }}>
                  {result.them.name} leads in {trail} of 6
                </span>
              ) : (
                <span className="font-semibold text-muted">Dead even</span>
              )}
            </p>
            <Radar
              label={`Win rates: ${result.you.name} against ${result.them.name}`}
              showValues={false}
              axes={result.you.rates.map((r) => RATES[r.id])}
              series={[
                { values: result.you.rates.map((r) => r.rate), color: "var(--gold)" },
                { values: result.them.rates.map((r) => r.rate), color: THEM, dashed: true },
              ]}
            />
          </div>
          <ul className="space-y-2">
            {result.you.rates.map((r, i) => {
              const t = result.them.rates[i];
              const youAhead = r.rate !== null && t.rate !== null && r.rate > t.rate;
              const themAhead = r.rate !== null && t.rate !== null && t.rate > r.rate;
              return (
                <li key={r.id} className="rounded-2xl border border-line bg-surface-2/60 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[14px] font-semibold">
                      {RATES[r.id].name} <span className="text-[12px] font-normal text-faint">{RATES[r.id].sub}</span>
                    </span>
                    <span className="font-mono text-[14px] tabular-nums">
                      <span className={youAhead ? "font-bold text-gold" : "text-gold/60"} title={`${r.games} games`}>
                        {r.rate === null ? "—" : `${r.rate}%`}
                      </span>
                      <span className="mx-1.5 text-[11px] text-faint">vs</span>
                      <span className={themAhead ? "font-bold" : "opacity-60"} style={{ color: THEM }} title={`${t.games} games`}>
                        {t.rate === null ? "—" : `${t.rate}%`}
                      </span>
                    </span>
                  </div>
                  {/* Two bars on one track: yours and theirs */}
                  <div className="mt-2 space-y-1">
                    {[
                      [r.rate, "var(--gold)"],
                      [t.rate, THEM],
                    ].map(([v, c], k) => (
                      <div key={k} className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <motion.div
                          className="h-full origin-left rounded-full"
                          style={{ width: `${(v as number | null) ?? 0}%`, background: c as string }}
                          initial={reduce ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.7, delay: i * 0.05, ease }}
                        />
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-[12.5px] leading-relaxed text-faint xl:col-span-2">
            Every spoke is a win rate (a draw counts as half a win), so further out is better. Vs stronger only counts games against a higher-rated
            opponent; short and long games are up to 30 moves and 40 or more. Based on {result.you.rates[0].games} of your games and{" "}
            {result.them.rates[0].games} of theirs.
          </p>
        </div>
      )}
    </SpotlightCard>
  );
}
