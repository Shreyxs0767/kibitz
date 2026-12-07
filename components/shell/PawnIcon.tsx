/** Kibitz's own pawn, drawn as a line icon to match Lucide (256 grid; strokeWidth is in Lucide's 24-unit scale). */
export function PawnIcon({ size = 24, strokeWidth = 2, className }: { size?: number; strokeWidth?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" className={className} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={(strokeWidth * 256) / 24}
        strokeLinejoin="round"
      >
        <PawnShape />
      </g>
    </svg>
  );
}

/** The pawn's parts on the 256 grid, for other icons to reuse. */
export function PawnShape() {
  return (
    <>
      <circle cx="128" cy="70" r="30" />
      <rect x="90" y="108" width="76" height="18" rx="9" />
      <path d="M108 126c0 34-14 54-30 72h100c-16-18-30-38-30-72Z" />
      <rect x="58" y="198" width="140" height="26" rx="11" />
    </>
  );
}

/** A white pawn and a black pawn side by side: two players, one board. */
export function PawnPairIcon({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" className={className} aria-hidden>
      <g transform="translate(-6 28) scale(0.78)" fill="#1d1f22" stroke="#f4f1ea" strokeOpacity={0.75} strokeWidth={12} strokeLinejoin="round">
        <PawnShape />
      </g>
      <g transform="translate(62 52) scale(0.78)" fill="#f4f1ea" stroke="#1d1f22" strokeWidth={12} strokeLinejoin="round">
        <PawnShape />
      </g>
    </svg>
  );
}

/** A knight silhouette cut from the board's own knight (cburnett set, CC BY-SA), drawn in the current colour. */
export function KnightGlyph({ size = 24, className = "" }: { size?: number; strokeWidth?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block bg-current ${className}`}
      style={{ width: size * 1.15, height: size * 1.15, mask: "url(/pieces/cburnett/bN.svg) center / contain no-repeat", WebkitMask: "url(/pieces/cburnett/bN.svg) center / contain no-repeat" }}
    />
  );
}

