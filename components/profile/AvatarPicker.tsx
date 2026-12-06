"use client";

import { Check, TextAa, UploadSimple, User, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { TONES, type Tone } from "@/components/ui/FeatureIcon";
import { profileStore, setPhoto, useProfile } from "@/lib/profile";
import { play } from "@/lib/sound";

type Art =
  | { kind: "piece"; piece: string; tone: Tone; pale?: boolean }
  | { kind: "board"; piece: string; squares: [string, string] }
  | { kind: "player"; tone: Tone };

const piece = (p: string, tone: Tone, pale = false): Art => ({ kind: "piece", piece: p, tone, pale });
const board = (p: string, light: string, dark: string): Art => ({ kind: "board", piece: p, squares: [light, dark] });

/** Every avatar a player can pick. Ids are saved on the profile, so never rename one. */
export const AVATARS: Record<string, { label: string; group: "Pieces" | "Boards" | "Players"; art: Art }> = {
  "w-king": { label: "White king", group: "Pieces", art: piece("wK", "gold") },
  "w-queen": { label: "White queen", group: "Pieces", art: piece("wQ", "violet") },
  "w-rook": { label: "White rook", group: "Pieces", art: piece("wR", "blue") },
  "w-bishop": { label: "White bishop", group: "Pieces", art: piece("wB", "teal") },
  "w-knight": { label: "White knight", group: "Pieces", art: piece("wN", "green") },
  "w-pawn": { label: "White pawn", group: "Pieces", art: piece("wP", "orange") },
  "b-king": { label: "Black king", group: "Pieces", art: piece("bK", "gold", true) },
  "b-queen": { label: "Black queen", group: "Pieces", art: piece("bQ", "violet", true) },
  "b-rook": { label: "Black rook", group: "Pieces", art: piece("bR", "blue", true) },
  "b-bishop": { label: "Black bishop", group: "Pieces", art: piece("bB", "teal", true) },
  "b-knight": { label: "Black knight", group: "Pieces", art: piece("bN", "green", true) },
  "b-pawn": { label: "Black pawn", group: "Pieces", art: piece("bP", "red", true) },
  "board-green": { label: "Green board", group: "Boards", art: board("wK", "#eef0d4", "#6f9a5e") },
  "board-wood": { label: "Wooden board", group: "Boards", art: board("bN", "#f0dcb8", "#b0835a") },
  "board-ice": { label: "Ice board", group: "Boards", art: board("wQ", "#e4ecf2", "#7f9fb6") },
  "board-stone": { label: "Stone board", group: "Boards", art: board("bR", "#e3e3e0", "#7a7a76") },
  "board-dusk": { label: "Dusk board", group: "Boards", art: board("wB", "#ebe2f5", "#8a6fb5") },
  "board-coral": { label: "Coral board", group: "Boards", art: board("bP", "#f7e4da", "#c77a62") },
  "player-gold": { label: "Gold player", group: "Players", art: { kind: "player", tone: "gold" } },
  "player-green": { label: "Green player", group: "Players", art: { kind: "player", tone: "green" } },
  "player-blue": { label: "Blue player", group: "Players", art: { kind: "player", tone: "blue" } },
  "player-red": { label: "Red player", group: "Players", art: { kind: "player", tone: "red" } },
  "player-violet": { label: "Violet player", group: "Players", art: { kind: "player", tone: "violet" } },
  "player-teal": { label: "Teal player", group: "Players", art: { kind: "player", tone: "teal" } },
};
const GROUPS = ["Pieces", "Boards", "Players"] as const;

/** Draws one avatar as a circle. Returns null for an unknown id so callers fall back to initials. */
export function AvatarArt({ id, size }: { id: string; size: number }) {
  const art = AVATARS[id]?.art;
  if (!art) return null;
  const circle = "relative grid shrink-0 place-items-center overflow-hidden rounded-full ring-2 ring-[rgb(255_255_255/0.08)]";
  if (art.kind === "board")
    return (
      <span
        className={circle}
        style={{ width: size, height: size, background: `repeating-conic-gradient(${art.squares[1]} 0 25%, ${art.squares[0]} 0 50%) 0 0 / 50% 50%` }}
      >
        <PieceImg piece={art.piece} size={size * 0.74} />
      </span>
    );
  const [light, dark] = TONES[art.tone];
  const background =
    art.kind === "piece" && art.pale ? `linear-gradient(155deg, #ffffff, ${light} 85%)` : `linear-gradient(155deg, ${light}, ${dark} 80%)`;
  return (
    <span className={circle} style={{ width: size, height: size, background, boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.5)" }}>
      {art.kind === "piece" ? (
        <PieceImg piece={art.piece} size={size * 0.78} />
      ) : (
        <User size={size * 0.72} weight="fill" className="translate-y-[14%] text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.3)]" />
      )}
    </span>
  );
}

function PieceImg({ piece, size }: { piece: string; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny local SVG
    <img src={`/pieces/cburnett/${piece}.svg`} alt="" width={size} height={size} className="drop-shadow-[0_2px_2px_rgb(0_0_0/0.35)]" draggable={false} />
  );
}

/** Pop-up grid of avatars, plus upload-a-photo and plain initials. */
export function AvatarPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useProfile();
  const [error, setError] = useState<string | null>(null);
  const current = profile.photo ? "photo" : (profile.avatar ?? "initials");
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const choose = (avatar: string | undefined) => {
    profileStore.set((p) => ({ ...p, avatar, photo: undefined }));
    play("sparkle");
  };

  // Portalled to <body>: the profile card is transformed, which would trap a fixed overlay inside it
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 light:bg-[rgb(60_45_25/0.2)] px-4 py-[8vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Choose your avatar"
            className="glass relative w-full max-w-[560px] overflow-hidden rounded-[26px] p-6 shadow-[0_40px_80px_-20px_rgb(0_0_0/0.7)]"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <span aria-hidden className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[rgb(241_205_118/0.5)] to-transparent" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgb(241_205_118/0.16),transparent_70%)]" />

            <div className="relative flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-[26px] font-medium leading-tight">
                  Pick your <em className="text-gold">avatar</em>
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">A piece, a board or a player. You can change it any time.</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="pressable grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-text">
                <X size={18} weight="bold" />
              </button>
            </div>

            {GROUPS.map((group) => (
              <section key={group} className="relative mt-5">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{group}</p>
                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                  {Object.entries(AVATARS)
                    .filter(([, a]) => a.group === group)
                    .map(([id, a]) => (
                      <Choice key={id} label={a.label} on={current === id} onClick={() => choose(id)}>
                        <AvatarArt id={id} size={58} />
                      </Choice>
                    ))}
                </div>
              </section>
            ))}

            <div className="relative mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
              <label className="btn btn-ghost h-10 cursor-pointer px-4 text-[13.5px] focus-within:ring-2 focus-within:ring-accent">
                <UploadSimple size={16} weight="bold" />
                {current === "photo" ? "Change photo" : "Upload a photo"}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Upload a profile picture"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setError(null);
                    setPhoto(file).then(() => play("sparkle"), (err: Error) => setError(err.message));
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => choose(undefined)}
                aria-pressed={current === "initials"}
                className={`btn h-10 px-4 text-[13.5px] ${current === "initials" ? "btn-gold" : "btn-ghost"}`}
              >
                <TextAa size={16} weight="bold" />
                Use my initials
              </button>
              {error && (
                <p role="alert" className="w-full text-[13px] text-[var(--l-blunder)]">
                  {error}
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const noop = () => () => {};

function Choice({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={`relative grid aspect-square place-items-center rounded-full transition-transform duration-150 ease-out hover:scale-[1.06] active:scale-[0.96] ${
        on ? "ring-2 ring-gold ring-offset-2 ring-offset-[var(--surface)]" : ""
      }`}
    >
      {children}
      {on && (
        <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-[#f1cd76] text-[#1b1406] shadow-[0_2px_6px_rgb(0_0_0/0.4)]">
          <Check size={11} weight="bold" />
        </span>
      )}
    </button>
  );
}
