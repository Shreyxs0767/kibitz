"use client";

import { ExternalLink as ArrowSquareOut } from "lucide-react";
import type { Color } from "@/lib/analysis/types";
import { colorOf, outcomeFor, type GameSummary } from "@/lib/import/types";

export const OUTCOME = {
  win: { label: "Won", short: "W", color: "var(--l-best)" },
  loss: { label: "Lost", short: "L", color: "var(--l-blunder)" },
  draw: { label: "Draw", short: "D", color: "var(--l-forced)" },
} as const;

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function when(ms: number | undefined) {
  if (!ms) return null;
  const mins = Math.round((ms - Date.now()) / 60000);
  if (mins > -60) return rtf.format(mins, "minute");
  const hours = Math.round(mins / 60);
  if (hours > -24) return rtf.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (days > -30) return rtf.format(days, "day");
  return new Date(ms).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

const rated = (p: { name: string; rating?: number }) => (p.rating ? `${p.name} (${p.rating})` : p.name);

/**
 * A list of games to pick from. With a `username`, each row is told from that
 * player's side: who they played, as which colour, and how it went.
 */
export function GameList({
  games,
  username,
  sideOf = (g) => colorOf(g, username),
  onPick,
}: {
  games: GameSummary[];
  username?: string;
  /** Which colour the user had, when the name alone can't tell (bot games). */
  sideOf?: (game: GameSummary) => Color | null;
  onPick: (game: GameSummary, side: Color | null) => void;
}) {
  return (
    <ul className="quiet-scroll -mx-1 max-h-[340px] space-y-1.5 overflow-y-auto px-1" aria-label="Games">
      {games.map((g, i) => {
        const side = sideOf(g);
        const outcome = side ? outcomeFor(g.result, side) : null;
        const o = outcome ? OUTCOME[outcome] : null;
        const meta = [g.speed && g.speed[0].toUpperCase() + g.speed.slice(1), when(g.playedAt), g.opening].filter(Boolean);
        return (
          <li key={g.id} className="rise-in" style={{ animationDelay: `${Math.min(i, 10) * 25}ms`, animationDuration: "350ms" }}>
            <div
              className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface-2/40 px-2.5 py-2 transition-colors duration-150 hover:border-line-strong hover:bg-surface-2"
              style={o ? { backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${o.color} 9%, transparent), transparent 45%)` } : undefined}
            >
              {o ? (
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-[13px] font-bold"
                  style={{ background: `color-mix(in srgb, ${o.color} 16%, transparent)`, color: o.color }}
                  aria-hidden
                >
                  {o.short}
                </span>
              ) : (
                <span className="grid h-8 w-12 shrink-0 place-items-center rounded-lg bg-surface-3 font-mono text-[11px] font-semibold text-muted" aria-hidden>
                  {g.result === "1/2-1/2" ? "½-½" : g.result}
                </span>
              )}
              <button
                type="button"
                onClick={() => onPick(g, side)}
                className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
              >
                <span className="block truncate text-[14px] font-semibold">
                  {side ? (
                    <>
                      <span className="sr-only">{o ? `${o.label}, ` : ""}</span>
                      <span className="mr-1.5 inline-flex items-center gap-1 align-[1px] text-[12px] font-medium text-muted">
                        <span
                          aria-hidden
                          className={`inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-muted ${side === "w" ? "bg-[var(--eval-white)]" : "bg-[var(--eval-black)]"}`}
                        />
                        <span className="sr-only">as {side === "w" ? "White" : "Black"}</span>
                      </span>
                      vs {rated(side === "w" ? g.black : g.white)}
                    </>
                  ) : (
                    <>
                      {rated(g.white)} <span className="font-normal text-faint">vs</span> {rated(g.black)}
                    </>
                  )}
                </span>
                {meta.length > 0 && <span className="mt-0.5 block truncate text-[12px] text-faint">{meta.join(" · ")}</span>}
              </button>
              {g.url && (
                <a
                  href={g.url}
                  target="_blank"
                  rel="noreferrer"
                  className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint opacity-0 transition-opacity duration-150 hover:bg-surface-3 hover:text-text focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label={`Open on ${g.source === "lichess" ? "Lichess" : "Chess.com"}`}
                >
                  <ArrowSquareOut size={16} />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function GameListSkeleton() {
  return (
    <ul className="space-y-1" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-2.5 py-2">
          <span className="h-8 w-8 animate-pulse rounded-lg bg-surface-3" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-3.5 w-1/2 animate-pulse rounded bg-surface-3" />
            <span className="block h-3 w-1/3 animate-pulse rounded bg-surface-2" />
          </span>
        </li>
      ))}
    </ul>
  );
}
