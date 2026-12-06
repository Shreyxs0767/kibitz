/**
 * Fixed decorative background: a soft gold and felt-green glow and fine grain.
 * Sits behind everything and never scrolls or takes clicks.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="drift absolute -left-[20%] -top-[30%] h-[80vh] w-[80vw] rounded-full opacity-[0.6] blur-[120px]"
        style={{ background: "radial-gradient(closest-side, var(--accent-soft), transparent)" }}
      />
      <div
        className="drift-slow absolute -bottom-[30%] -right-[10%] h-[70vh] w-[60vw] rounded-full opacity-50 blur-[120px]"
        style={{ background: "radial-gradient(closest-side, var(--primary-soft), transparent)" }}
      />
      {/* Faint chessboard grid, fading out towards the edges */}
      <div
        className="absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 0%, #000 20%, transparent 75%)",
        }}
      />
      <svg className="absolute inset-0 h-full w-full opacity-[0.035] mix-blend-overlay">
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </div>
  );
}
