"use client";

import { Sword } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { Radar } from "@/components/ui/Radar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { RATES, winRates, type WinRate } from "@/lib/analysis/skills";
import { fetchChessComGames } from "@/lib/import/chesscom";
import { fetchLichessGames } from "@/lib/import/lichess";
import type { GameSummary } from "@/lib/import/types";

type Site = "chesscom" | "lichess";
const SITE_NAMES: Record<Site, string> = { chesscom: "Chess.com", lichess: "Lichess" };
const WANT = 100;
const THEM = "#8fc1ff";

function fetchGames(site: Site, name: string, signal: AbortSignal): Promise<GameSummary[]> {
  return site === "chesscom" ? fetchChessComGames(name, { signal, want: WANT, maxMonths: 6 }) : fetchLichessGames(name, { signal, want: WANT });
}

interface Result {
  you: { name: string; rates: WinRate[] };
  them: { name: string; rates: WinRate[] };
}

/** You against any player on the same site: six win rates side by side on one chart. */
export function HeadToHead({ accounts }: { accounts: Partial<Record<Site, string>> }) {
  const sites = (Object.keys(SITE_NAMES) as Site[]).filter((s) => accounts[s]);
  const [picked, setPicked] = useState<Site | undefined>(undefined);
  const site = picked && accounts[picked] ? picked : sites[0];
  const [rival, setRival] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const me = site && accounts[site];
  if (!site || !me) return null;

  async function compare(e: React.FormEvent) {
    e.preventDefault();
    const name = rival.trim();
    if (!name || !site || !me) return;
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

  return (
    <SpotlightCard className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FeatureIcon icon={Sword} tone="blue" size={38} />
          <div>
            <h2 className="font-serif text-[24px] font-medium leading-tight tracking-tight">Head-to-head</h2>
            <p className="text-[13px] text-faint">Your win rates next to any player&apos;s, from up to {WANT} recent games each</p>
          </div>
        </div>
        {sites.length > 1 && (
          <div role="group" aria-label="Site" className="flex rounded-full bg-surface-2 p-1">
            {sites.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={site === s}
                onClick={() => {
                  setPicked(s);
                  setResult(null);
                }}
                className={`pressable h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${site === s ? "bg-surface-3 text-text" : "text-muted hover:text-text"}`}
              >
                {SITE_NAMES[s]}
              </button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={compare} className="mt-5 flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1">
          <span className="mb-1.5 block text-[13px] font-semibold">Compare {me} with</span>
          <input
            value={rival}
            onChange={(e) => setRival(e.target.value)}
            placeholder={`A ${SITE_NAMES[site]} username`}
            autoCapitalize="off"
            spellCheck={false}
            className="h-11 w-full rounded-2xl border border-line bg-surface-2 px-4 text-[15px] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
        </label>
        <button type="submit" disabled={!rival.trim() || loading} className="btn btn-gold h-11 px-5 text-[14px]">
          {loading ? "Comparing…" : "Compare"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 rounded-xl px-3 py-2 text-[13px]" style={{ color: "var(--l-blunder)", background: "color-mix(in srgb, var(--l-blunder) 10%, transparent)" }}>
          {error}
        </p>
      )}

      {result && (
        <div className="mt-6 grid items-center gap-6 xl:grid-cols-2">
          <div className="mx-auto w-full max-w-[500px]">
            <Radar
              label={`Win rates: ${result.you.name} against ${result.them.name}`}
              showValues={false}
              axes={result.you.rates.map((r) => RATES[r.id])}
              series={[
                { values: result.you.rates.map((r) => r.rate), color: "var(--gold)" },
                { values: result.them.rates.map((r) => r.rate), color: THEM, dashed: true },
              ]}
            />
            <p className="mt-1 flex justify-center gap-4 text-[13px] font-semibold">
              <span className="flex items-center gap-1.5 text-gold">
                <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> {result.you.name}
              </span>
              <span className="flex items-center gap-1.5" style={{ color: THEM }}>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: THEM }} /> {result.them.name}
              </span>
            </p>
          </div>
          <div>
            <div className="flex items-baseline justify-between px-4 pb-2 text-[12px] font-semibold">
              <span className="uppercase tracking-[0.08em] text-faint">Metric</span>
              <span>
                <span className="text-gold">{result.you.name}</span> <span className="text-faint">vs</span> <span style={{ color: THEM }}>{result.them.name}</span>
              </span>
            </div>
            <ul className="space-y-1.5">
              {result.you.rates.map((r, i) => {
                const t = result.them.rates[i];
                const youAhead = r.rate !== null && t.rate !== null && r.rate > t.rate;
                const themAhead = r.rate !== null && t.rate !== null && t.rate > r.rate;
                return (
                  <li key={r.id} className="flex items-baseline justify-between gap-3 rounded-xl bg-surface-2 px-4 py-2.5">
                    <span className="text-[14px]">
                      {RATES[r.id].name} <span className="text-[12px] text-faint">({RATES[r.id].sub})</span>
                    </span>
                    <span className="font-mono text-[15px] tabular-nums">
                      <span className={youAhead ? "font-bold text-gold" : "text-gold/70"} title={`${r.games} games`}>
                        {r.rate === null ? "—" : `${r.rate}%`}
                      </span>
                      <span className="mx-1.5 text-[11px] text-faint">vs</span>
                      <span className={themAhead ? "font-bold" : "opacity-70"} style={{ color: THEM }} title={`${t.games} games`}>
                        {t.rate === null ? "—" : `${t.rate}%`}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-[12.5px] leading-relaxed text-faint xl:col-span-2">
            Every spoke is a win rate (a draw counts as half a win), so further out is better. Dashed rings mark 25, 50 and 75%. Vs stronger only counts
            games against a higher-rated opponent; short and long games are up to 30 moves and 40 or more. Based on {result.you.rates[0].games} of your
            games and {result.them.rates[0].games} of theirs.
          </p>
        </div>
      )}
    </SpotlightCard>
  );
}
