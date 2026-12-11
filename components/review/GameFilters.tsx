"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { gameKey } from "@/lib/analysis/weakness";
import type { Color } from "@/lib/analysis/types";
import { parsePgn } from "@/lib/game/parse";
import { outcomeFor, type GameSummary } from "@/lib/import/types";
import { useInsights } from "@/lib/profile";

type Status = "new" | "reviewed";
type Outcome = "win" | "draw" | "loss";
const SPEEDS = ["bullet", "blitz", "rapid", "classical", "daily"] as const;

type Picks = { status: Set<Status>; result: Set<Outcome>; speed: Set<string> };
const none = (): Picks => ({ status: new Set(), result: new Set(), speed: new Set() });

/**
 * Search, status (reviewed or not), result and time-control filters for a list of games.
 * Inside a group any ticked option matches; across groups all must match.
 */
export function useGameFilters(games: GameSummary[], sideOf: (g: GameSummary) => Color | null) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picks, setPicks] = useState<Picks>(none);
  const insights = useInsights();

  // Games you've reviewed, by the same key the review uses
  const reviewed = useMemo(() => new Set(insights.map((i) => i.id.slice(0, i.id.lastIndexOf("|")))), [insights]);
  // Which of these games you've reviewed; only worked out once the Status filter is used (it parses each PGN)
  const wantStatus = picks.status.size > 0;
  const reviewedIds = useMemo(() => {
    if (!wantStatus) return null;
    const ids = new Set<string>();
    for (const g of games) {
      try {
        if (reviewed.has(gameKey(parsePgn(g.pgn)))) ids.add(g.id);
      } catch {}
    }
    return ids;
  }, [games, reviewed, wantStatus]);

  // Bullet, blitz and rapid always show; classical and daily only if you have such games
  const speeds = SPEEDS.filter((s) => s === "bullet" || s === "blitz" || s === "rapid" || games.some((g) => g.speed === s));
  const q = query.trim().toLowerCase();
  const count = picks.status.size + picks.result.size + picks.speed.size + (q ? 1 : 0);

  const shown = games.filter((g) => {
    if (q && ![g.white.name, g.black.name, g.opening ?? ""].some((t) => t.toLowerCase().includes(q))) return false;
    if (reviewedIds && !picks.status.has(reviewedIds.has(g.id) ? "reviewed" : "new")) return false;
    if (picks.speed.size && !picks.speed.has(g.speed ?? "")) return false;
    if (picks.result.size) {
      const side = sideOf(g);
      const o = side ? outcomeFor(g.result, side) : null;
      if (!o || !picks.result.has(o)) return false;
    }
    return true;
  });

  const toggle = <K extends keyof Picks>(group: K, value: string) =>
    setPicks((p) => {
      const next = new Set(p[group] as Set<string>);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...p, [group]: next };
    });
  const reset = () => (setPicks(none()), setQuery(""));

  const button = (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13.5px] font-medium transition-colors ${
        open || count ? "border-line-strong bg-surface-2 text-text" : "border-line text-muted hover:text-text"
      }`}
    >
      <SlidersHorizontal size={15} /> Filters
      {count > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--l-best)] px-1.5 text-[11.5px] font-bold text-black">{count}</span>
      )}
    </button>
  );

  const panel = open && (
    <div className="mb-3 panel p-4">
      <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 focus-within:border-line-strong sm:max-w-[360px]">
        <Search size={15} className="text-faint" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search opponent or opening"
          aria-label="Search opponent or opening"
          className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-faint hover:text-text">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
        <Group label="Status">
          <Chip on={picks.status.has("new")} onClick={() => toggle("status", "new")}>Not reviewed</Chip>
          <Chip on={picks.status.has("reviewed")} onClick={() => toggle("status", "reviewed")}>Reviewed</Chip>
        </Group>
        <Group label="Result">
          <Chip on={picks.result.has("win")} color="var(--l-best)" onClick={() => toggle("result", "win")}>Won</Chip>
          <Chip on={picks.result.has("draw")} color="var(--l-forced)" onClick={() => toggle("result", "draw")}>Drew</Chip>
          <Chip on={picks.result.has("loss")} color="var(--l-blunder)" onClick={() => toggle("result", "loss")}>Lost</Chip>
        </Group>
        {speeds.length > 0 && (
          <Group label="Time control">
            {speeds.map((s) => (
              <Chip key={s} on={picks.speed.has(s)} color="var(--l-great)" onClick={() => toggle("speed", s)}>
                {s[0].toUpperCase() + s.slice(1)}
              </Chip>
            ))}
          </Group>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[13px]">
        <button type="button" onClick={reset} disabled={!count} className="text-muted hover:text-text disabled:opacity-40">
          Reset
        </button>
        <span className="text-faint">
          {shown.length} of {games.length} games
        </span>
      </div>
    </div>
  );

  return { button, panel, shown, active: count > 0, reset };
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-[12.5px] font-medium text-faint">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ on, color = "var(--text)", onClick, children }: { on: boolean; color?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="h-8 rounded-full border px-3 text-[13px] font-medium transition-colors"
      style={
        on
          ? { color, borderColor: `color-mix(in srgb, ${color} 45%, transparent)`, background: `color-mix(in srgb, ${color} 14%, transparent)` }
          : { borderColor: "var(--line)", color: "var(--muted)" }
      }
    >
      {children}
    </button>
  );
}
