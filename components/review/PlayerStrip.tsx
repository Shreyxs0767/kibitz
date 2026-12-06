import type { Color } from "@/lib/analysis/types";

function formatClock(seconds: number): string {
  if (seconds < 20) return seconds.toFixed(1);
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

const initials = (name: string) =>
  name
    .split(/[\s/_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** Player avatar: initials on a chip in their piece colour. */
export function Avatar({ name, color, size = 32 }: { name: string; color: Color; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center font-semibold"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        fontSize: size * 0.38,
        background:
          color === "w" ? "linear-gradient(160deg, #ffffff, #d5dbe1)" : "linear-gradient(160deg, #3b414b, #191c21)",
        color: color === "w" ? "#2a2f36" : "#e6e9ec",
        boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.25), 0 1px 2px rgb(0 0 0 / 0.3)",
      }}
    >
      {initials(name) || (color === "w" ? "W" : "B")}
    </span>
  );
}

export function PlayerStrip({
  name,
  elo,
  color,
  clock,
  material,
  toMove,
}: {
  name: string;
  elo: string | null;
  color: Color;
  clock?: number;
  material: number;
  toMove: boolean;
}) {
  return (
    <div className="flex h-11 items-center gap-2.5">
      <Avatar name={name} color={color} />
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="truncate text-[14px] font-semibold">{name}</span>
        {elo && <span className="font-mono text-[12px] text-muted">{elo}</span>}
        {material > 0 && <span className="font-mono text-[12px] font-medium text-faint">+{material}</span>}
      </div>
      {clock !== undefined && (
        <span
          className="ml-auto rounded-lg px-2.5 py-1 font-mono text-[14px] font-semibold tabular-nums"
          style={{
            background: toMove ? (color === "w" ? "var(--eval-white)" : "var(--surface-3)") : "transparent",
            color: toMove ? (color === "w" ? "#1d2126" : "var(--text)") : "var(--muted)",
            transition: "background-color 150ms ease, color 150ms ease",
          }}
        >
          {formatClock(clock)}
        </span>
      )}
    </div>
  );
}
