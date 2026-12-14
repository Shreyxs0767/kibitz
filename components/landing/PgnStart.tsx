"use client";

import { ArrowRight, ClipboardList as ClipboardText, FileUp as FileArrowUp, Link as LinkSimple, Bot as Robot } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { Color } from "@/lib/analysis/types";
import { GameConfirm } from "@/components/review/GameConfirm";
import { GameList } from "@/components/review/GameList";
import { KnightGlyph, PawnIcon } from "@/components/shell/PawnIcon";
import { toneVar } from "@/components/ui/FeatureIcon";
import { OPERA_GAME } from "@/lib/game/samples";
import { queueReview } from "@/lib/handoff";
import { checkPgn, describeGame, DRAFT_KEY, type GameFacts } from "@/lib/import/pgnCheck";
import { summariseFromPgn } from "@/lib/import/pgnFile";
import { play } from "@/lib/sound";
import type { GameSummary } from "@/lib/import/types";

type Tab = "paste" | "upload" | "import";
const TABS: { id: Tab; label: string; icon: typeof ClipboardText }[] = [
  { id: "import", label: "Chess.com · Lichess", icon: LinkSimple },
  { id: "paste", label: "Paste PGN", icon: ClipboardText },
  { id: "upload", label: "Upload PGN", icon: FileArrowUp },
];
const MAX_FILE = 5 * 1024 * 1024;

/**
 * The home page's main tool: paste, upload or import a game. Nothing is analysed
 * until you've seen "Game detected" and pressed Analyze; then /review takes over.
 */
export function PgnStart({ id }: { id: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("import");
  const [pgn, setPgn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [many, setMany] = useState<GameSummary[] | null>(null);
  const [confirm, setConfirm] = useState<{ pgn: string; facts: GameFacts } | null>(null);
  const [dragging, setDragging] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const uid = useId();

  // Bring back a game pasted on an earlier visit
  useEffect(() => {
    const draft = localStorage.getItem(DRAFT_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state, read once after hydration
    if (draft) setPgn(draft);
  }, []);

  const edit = (text: string) => {
    setPgn(text);
    setError(null);
    try {
      localStorage.setItem(DRAFT_KEY, text);
    } catch {}
  };

  function pick(game: string) {
    try {
      setConfirm({ pgn: game, facts: describeGame(game) });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function check(text: string, source: "paste" | "file") {
    setMany(null);
    const result = checkPgn(text, source);
    if (!result.ok) return setError(result.error);
    if (result.games.length === 1) return pick(result.games[0]);
    setError(null);
    setMany(result.games.map(summariseFromPgn));
  }

  async function readFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_FILE) return setError("That file is over 5 MB. Try a smaller PGN file.");
    check(await f.text(), "file");
  }

  function analyze(side: Color | null) {
    if (!confirm) return;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    queueReview(confirm.pgn, side);
    router.push("/review");
  }

  return (
    <div
      id={id}
      className="glass relative scroll-mt-28 rounded-xl p-4 sm:p-5"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        setConfirm(null);
        readFile(e.dataTransfer.files[0]);
      }}
    >
      {confirm ? (
        <GameConfirm facts={confirm.facts} onAnalyze={analyze} onBack={() => setConfirm(null)} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-[18px] bg-surface-2 p-1" role="tablist" aria-label="How do you want to add your game?">
            {TABS.map((t) => {
              const on = tab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`${uid}-${t.id}`}
                  aria-selected={on}
                  aria-controls={`${uid}-panel`}
                  onClick={() => {
                    if (!on) play("click");
                    setTab(t.id);
                    setError(null);
                    setMany(null);
                  }}
                  className={`pressable flex h-11 items-center justify-center gap-1.5 rounded-[14px] whitespace-nowrap text-[13px] font-semibold transition-colors duration-150 sm:text-[14px] ${
                    on ? "bg-surface-3 text-text" : "text-muted hover:text-text"
                  }`}
                >
                  <Icon size={17} strokeWidth={on ? 2.5 : 2} className={`hidden min-[400px]:block ${on ? "text-muted" : ""}`} />
                  {/* The long label doesn't fit a third of a phone screen */}
                  {t.id === "import" ? (
                    <>
                      <span className="min-[440px]:hidden">Import</span>
                      <span className="hidden min-[440px]:inline">{t.label}</span>
                    </>
                  ) : (
                    t.label
                  )}
                </button>
              );
            })}
          </div>

          <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`} className="mt-4">
            {tab === "paste" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  check(pgn, "paste");
                }}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`${uid}-pgn`} className="text-[12.5px] font-medium text-faint">
                    Paste your PGN
                  </label>
                  <span className="text-[12px] text-faint">{pgn.length ? `${pgn.length.toLocaleString()} characters` : "Headers optional"}</span>
                </div>
                <textarea
                  id={`${uid}-pgn`}
                  value={pgn}
                  onChange={(e) => edit(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  autoCapitalize="off"
                  placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6…"
                  className="mt-2 w-full resize-y panel bg-surface-2 px-4 py-3 font-mono text-[14px] leading-relaxed outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-accent focus:"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="submit" className="btn btn-primary h-12 flex-1 px-6 text-[16px]">
                    Review my game <ArrowRight size={18} />
                  </button>
                  <button type="button" onClick={() => edit(OPERA_GAME)} className="btn btn-ghost h-12 px-4 text-[14px]">
                    Load example
                  </button>
                </div>
              </form>
            )}

            {tab === "upload" && (
              <>
                <button
                  type="button"
                  onClick={() => file.current?.click()}
                  className="pressable group flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-7 text-center hover:border-line-strong hover:bg-surface-2"
                >
                  <FileArrowUp size={30} className="text-muted" />
                  <span className="text-[15px] font-semibold">Choose a .pgn file</span>
                  <span className="text-[13px] text-faint">or drop it on this card. Files with many games let you pick one.</span>
                </button>
                <input
                  ref={file}
                  type="file"
                  accept=".pgn,.txt,application/x-chess-pgn,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    readFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </>
            )}

            {tab === "import" && (
              <div className="grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ["chesscom", "Chess.com", "By username", PawnIcon, "green"],
                    ["lichess", "Lichess", "Username or game link", KnightGlyph, "blue"],
                    ["bots", "Kibitz bots", "Games you played here", Robot, "violet"],
                  ] as const
                ).map(([from, name, hint, Icon, tone]) => (
                  <button
                    key={from}
                    type="button"
                    onClick={() => router.push(`/review?from=${from}`)}
                    style={toneVar(tone)}
                    className="tinted pressable flex items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-line-strong sm:flex-col sm:items-start"
                  >
                    <span className="icon-chip">
                      <Icon size={19} />
                    </span>
                    <span>
                      <span className="block text-[14px] font-semibold">{name}</span>
                      <span className="block text-[12.5px] text-faint">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div aria-live="polite">
              {error && (
                <p role="alert" className="mt-3 rounded-xl px-3 py-2 text-[13.5px]" style={{ color: "var(--l-blunder)", background: "color-mix(in srgb, var(--l-blunder) 10%, transparent)" }}>
                  {error}
                </p>
              )}
              {many && (
                <div className="mt-3 space-y-2">
                  <p className="text-[13px] text-muted">{many.length} games found. Pick the one to review.</p>
                  <div className="quiet-scroll max-h-[260px] overflow-y-auto">
                    <GameList games={many} onPick={(g) => pick(g.pgn)} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
        {["No account required", "No daily limits", "Free forever"].map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--l-best)]" />
            {t}
          </span>
        ))}
      </p>

      {dragging && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-bg/85 backdrop-blur-sm">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-accent">
            <FileArrowUp size={22} /> Drop your .pgn file
          </p>
        </div>
      )}
    </div>
  );
}
