const BUBBLE =
  "M18 4h28a14 14 0 0 1 14 14v20a14 14 0 0 1-14 14H29l-11 9.2c-1.3 1.1-3.2.2-3.2-1.5V52A12 12 0 0 1 4 40V18A14 14 0 0 1 18 4Z";
const KNIGHT =
  "M44 48H20.5c0-5.2 2.6-9.6 8-12.6l-2.6-2.2c-3.6 1.6-7.4 1.2-9.1-1.6-1.4-2.3-.6-4.8 1.6-6.6l7.8-6.6.4-6.2 3.6 3.2c8.6-.4 15.2 6.2 15.6 15.4.2 5.8-1.8 10.4-1.8 17.2Z";

/** Kibitz mark: a white knight inside a speech bubble (app/icon.svg is the same drawing), the onlooker who comments on your game. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d={BUBBLE} fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth="2" />
      <g transform="translate(1.5 -1.5) scale(.94)" fill="var(--gold)">
        <path d={KNIGHT} />
        <rect x="18" y="46.5" width="29" height="4.2" rx="2.1" />
      </g>
    </svg>
  );
}

export function Wordmark({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={28} />
      {showName && <span className="text-[18px] font-semibold leading-none tracking-[-0.02em]">Kibitz</span>}
    </span>
  );
}
