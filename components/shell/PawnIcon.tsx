/** Kibitz's own pawn, drawn to match the Phosphor icons beside it (256 grid, 16px stroke). */
export function PawnIcon({ size = 24, weight = "duotone", className }: { size?: number; weight?: "fill" | "duotone"; className?: string }) {
  const solid = weight === "fill";
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" className={className} aria-hidden>
      <g
        fill="currentColor"
        fillOpacity={solid ? 1 : 0.2}
        stroke="currentColor"
        strokeWidth={solid ? 8 : 16}
        strokeLinejoin="round"
      >
        <circle cx="128" cy="70" r="30" />
        <rect x="90" y="108" width="76" height="18" rx="9" />
        <path d="M108 126c0 34-14 54-30 72h100c-16-18-30-38-30-72Z" />
        <rect x="58" y="198" width="140" height="26" rx="11" />
      </g>
    </svg>
  );
}
