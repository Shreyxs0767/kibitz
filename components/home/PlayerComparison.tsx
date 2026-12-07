"use client";

import { ArrowRight, Swords, Users } from "lucide-react";
import { ink, TONES } from "@/components/ui/FeatureIcon";
import { useEffect, useRef, useState } from "react";
import { Radar } from "@/components/ui/Radar";
import { RATES, winRates, type WinRate } from "@/lib/analysis/skills";
import { fetchChessComGames } from "@/lib/import/chesscom";
import { fetchLichessGames } from "@/lib/import/lichess";
import type { GameSummary } from "@/lib/import/types";
import { Segmented } from "./Weaknesses";

type Site = "chesscom" | "lichess";
const SITE_NAMES: Record<Site, string> = { chesscom: "Chess.com", lichess: "Lichess" };
const WANT = 100;
const YOU = ink(...TONES.blue);
const THEM = ink(...TONES.orange);

function fetchGames(site: Site, name: string, signal: AbortSignal): Promise<GameSummary[]> {
  return site === "chesscom" ? fetchChessComGames(name, { signal, want: WANT, maxMonths: 6 }) : fetchLichessGames(name, { signal, want: WANT });
}

interface Result {
  you: { name: string; rates: WinRate[] };
  them: { name: string; rates: WinRate[] };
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
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-[25px] font-medium leading-tight">Compare with a player</h2>
          <p className="text-[14px] text-muted">Your win rates next to anyone&apos;s, from up to {WANT} recent games each.</p>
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

      <div className="panel">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            compare(rival);
          }}
          className="border-b border-line p-4"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[14px] font-semibold" style={{ color: YOU, background: `color-mix(in srgb, ${YOU} 14%, transparent)` }}>
              <span className="h-2 w-2 rounded-full" style={{ background: YOU }} />
              {me}
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line-strong text-faint" aria-label="versus">
              <Swords size={14} />
            </span>
            <label className="min-w-[200px] flex-1">
              <span className="sr-only">A {SITE_NAMES[site]} username to compare with</span>
              <input
                value={rival}
                onChange={(e) => setRival(e.target.value)}
                placeholder={`Any ${SITE_NAMES[site]} username`}
                autoCapitalize="off"
                spellCheck={false}
                className="h-10 w-full rounded-lg border border-line bg-surface-2/50 px-3 text-[14px] outline-none transition-colors placeholder:text-faint focus:border-line-strong"
              />
            </label>
            <button type="submit" disabled={!rival.trim() || loading} className="btn btn-primary h-10 rounded-lg px-4 text-[14px]">
              {loading ? "Comparing…" : "Compare"} {!loading && <ArrowRight size={15} />}
            </button>
          </div>
          {recent.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-faint">Played lately:</span>
              {recent.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={loading}
                  onClick={() => compare(r)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface-2/50 px-3 text-muted transition-colors hover:border-line-strong hover:text-text"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: THEM }} />
                  {r}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-3 text-[13px]" style={{ color: "var(--l-blunder)" }}>
              {error}
            </p>
          )}
        </form>

        {!result ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <span className="icon-chip !h-12 !w-12 !rounded-xl" style={{ "--tone": YOU } as React.CSSProperties}>
              <Users size={22} />
            </span>
            <p className="mt-3 text-[15px] font-medium">Pick a player to see both of you on one chart</p>
            <p className="mt-1 text-[13px] text-faint">Try a friend, a rival, or someone you just lost to.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {Object.values(RATES).map((x) => (
                <span key={x.name} className="rounded-full border border-line bg-surface-2/50 px-3 py-1 text-[12.5px] text-muted">
                  {x.name}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2">
            <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="flex items-center gap-4">
                  <Key color={YOU} label={result.you.name} />
                  <Key color={THEM} label={result.them.name} dashed />
                </span>
                <span className="text-muted">
                  {lead > trail ? `You lead in ${lead} of 6` : lead < trail ? `${result.them.name} leads in ${trail} of 6` : "Even"}
                </span>
              </div>
              <div className="mx-auto max-w-[440px]">
                <Radar
                  label={`Win rates: ${result.you.name} against ${result.them.name}`}
                  showValues={false}
                  axes={result.you.rates.map((r) => RATES[r.id])}
                  series={[
                    { values: result.you.rates.map((r) => r.rate), color: YOU },
                    { values: result.them.rates.map((r) => r.rate), color: THEM, dashed: true },
                  ]}
                />
              </div>
            </div>
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-faint">
                  <th className="px-5 py-2.5 font-normal">Win rate</th>
                  <th className="px-3 py-2.5 text-right font-normal">You</th>
                  <th className="px-5 py-2.5 text-right font-normal">Them</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.you.rates.map((r, i) => {
                  const t = result.them.rates[i];
                  const youAhead = r.rate !== null && t.rate !== null && r.rate > t.rate;
                  const themAhead = r.rate !== null && t.rate !== null && t.rate > r.rate;
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3">
                        {RATES[r.id].name} <span className="text-[12.5px] text-faint">{RATES[r.id].sub}</span>
                        {/* Both rates as two thin bars */}
                        <span className="mt-1.5 block space-y-1">
                          {[
                            [r.rate, YOU],
                            [t.rate, THEM],
                          ].map(([v, c], k) => (
                            <span key={k} className="block h-1 overflow-hidden rounded-full bg-surface-3">
                              <span className="block h-full rounded-full" style={{ width: `${v ?? 0}%`, background: c as string }} />
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className={`px-3 py-3 text-right font-mono tabular-nums ${youAhead ? "font-semibold" : "text-muted"}`} style={youAhead ? { color: YOU } : undefined} title={`${r.games} games`}>
                        {r.rate === null ? "—" : `${r.rate}%`}
                      </td>
                      <td className={`px-5 py-3 text-right font-mono tabular-nums ${themAhead ? "font-semibold" : "text-muted"}`} style={themAhead ? { color: THEM } : undefined} title={`${t.games} games`}>
                        {t.rate === null ? "—" : `${t.rate}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {result && (
        <p className="mt-4 max-w-[90ch] text-[12.5px] leading-relaxed text-faint">
          Each row is a win rate (a draw counts as half a win). Vs stronger only counts games against a higher-rated opponent; short and long games are
          up to 30 moves and 40 or more. Based on {result.you.rates[0].games} of your games and {result.them.rates[0].games} of theirs.
        </p>
      )}
    </section>
  );
}

function Key({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="w-4 border-t-2" style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }} />
      <span className="truncate">{label}</span>
    </span>
  );
}
