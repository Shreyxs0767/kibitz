"use client";

import { Check, LinkSimple, ShareNetwork } from "@phosphor-icons/react";
import { useState } from "react";
import { practiceTheme } from "@/lib/analysis/explain";
import type { Review } from "@/lib/analysis/review";
import type { Color } from "@/lib/analysis/types";
import type { GameRecord } from "@/lib/game/parse";
import { THEMES } from "@/lib/puzzles/lichess";
import { shareLink } from "@/lib/share";
import { SITE_URL } from "@/lib/site";

const W = 1080;
const H = 1350;

/** What the card says for one player. Only numbers and names: the moves themselves are never shared. */
export function cardFacts(review: Review, side: Color) {
  const p = review.players[side];
  const c = p.counts;
  const worst = review.moves
    .filter((m) => m.color === side && (m.label === "mistake" || m.label === "miss" || m.label === "blunder"))
    .sort((a, b) => b.loss - a.loss)[0];
  const theme = worst ? THEMES.find((t) => t.id === practiceTheme(worst)) : null;
  return {
    name: p.name,
    accuracy: p.accuracy === null ? "—" : `${p.accuracy.toFixed(1)}%`,
    best: c.brilliant + c.great + c.best,
    mistakes: c.mistake + c.miss,
    blunders: c.blunder,
    lesson: theme ? theme.name : worst ? "Thinking one move further" : "Clean game: no mistakes",
  };
}

async function drawCard(review: Review, game: GameRecord, side: Color): Promise<Blob> {
  const f = cardFacts(review, side);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#121814");
  bg.addColorStop(1, "#0b0e0c");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(241,205,118,0.10)";
  g.beginPath();
  g.arc(W - 120, 120, 420, 0, Math.PI * 2);
  g.fill();

  const serif = "Georgia, 'Times New Roman', serif";
  const sans = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  g.textBaseline = "alphabetic";
  g.fillStyle = "#a9b0aa";
  g.font = `600 30px ${sans}`;
  g.fillText("MY GAME REVIEW", 90, 150);
  g.fillStyle = "#f1cd76";
  g.font = `700 44px ${sans}`;
  g.fillText("KIBITZ", 90, 210);

  const opp = side === "w" ? review.players.b.name : review.players.w.name;
  g.fillStyle = "#eef0f2";
  g.font = `500 52px ${serif}`;
  g.fillText(clip(g, f.name, W - 180), 90, 330);
  g.fillStyle = "#a9b0aa";
  g.font = `400 32px ${sans}`;
  g.fillText(clip(g, `vs ${opp}${game.headers.Result && game.headers.Result !== "*" ? ` · ${game.headers.Result}` : ""}`, W - 180), 90, 385);

  g.fillStyle = "#f1cd76";
  g.font = `500 200px ${serif}`;
  g.fillText(f.accuracy, 80, 620);
  g.fillStyle = "#a9b0aa";
  g.font = `400 32px ${sans}`;
  g.fillText("accuracy", 92, 705);

  const stats: [string, number, string][] = [
    ["Best moves", f.best, "#7fc77f"],
    ["Mistakes", f.mistakes, "#f0a04b"],
    ["Blunders", f.blunders, "#e8604f"],
  ];
  stats.forEach(([label, n, color], i) => {
    const x = 90 + i * 310;
    roundRect(g, x, 770, 280, 190, 28, "rgba(255,255,255,0.05)");
    g.fillStyle = color;
    g.font = `600 84px ${sans}`;
    g.fillText(String(n), x + 32, 875);
    g.fillStyle = "#a9b0aa";
    g.font = `400 30px ${sans}`;
    g.fillText(label, x + 32, 925);
  });

  roundRect(g, 90, 1010, W - 180, 160, 28, "rgba(241,205,118,0.10)");
  g.fillStyle = "#a9b0aa";
  g.font = `600 26px ${sans}`;
  g.fillText("LESSON FROM THIS GAME", 130, 1070);
  g.fillStyle = "#eef0f2";
  g.font = `600 44px ${sans}`;
  g.fillText(clip(g, f.lesson, W - 260), 130, 1132);

  g.fillStyle = "#6f7771";
  g.font = `400 30px ${sans}`;
  g.fillText(`Reviewed with Kibitz · ${SITE_URL.replace("https://", "")}`, 90, 1250);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

function clip(g: CanvasRenderingContext2D, text: string, max: number) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

/** Makes a shareable picture of the review: shares it on phones, downloads it elsewhere. */
export function ShareButton({ review, game, side }: { review: Review; game: GameRecord; side: Color }) {
  const [busy, setBusy] = useState(false);
  async function share() {
    setBusy(true);
    try {
      const blob = await drawCard(review, game, side);
      const file = new File([blob], "kibitz-review.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My Kibitz game review", url: SITE_URL });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "kibitz-review.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch {
      // the share sheet was closed: nothing to do
    } finally {
      setBusy(false);
    }
  }
  return (
    <button onClick={share} disabled={busy} className="btn btn-ghost h-11 px-4 text-[14px]" title="Share a picture of this review">
      <ShareNetwork size={16} weight="bold" /> {busy ? "Making card…" : "Share card"}
    </button>
  );
}

/**
 * Shares a link that reopens this review (optionally at one move). Uses the
 * phone's share sheet where there is one, otherwise copies the link.
 */
export function ShareLinkButton({ game, side, ply = 0, label = "Copy link" }: { game: GameRecord; side: Color; ply?: number; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      const url = await shareLink(game, side, ply);
      const touch = window.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.share) await navigator.share({ title: "My Kibitz game review", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // the share sheet was closed, or the clipboard was refused
    }
  }
  return (
    <button onClick={share} className="btn btn-ghost h-10 px-4 text-[13.5px]" title="Anyone with the link can open this review">
      {copied ? <Check size={16} weight="bold" className="text-[var(--l-best)]" /> : <LinkSimple size={16} weight="bold" />}
      <span aria-live="polite">{copied ? "Link copied" : label}</span>
    </button>
  );
}
