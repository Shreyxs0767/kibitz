/** Kibitz mark: a speech bubble with a pawn — a friendly onlooker commenting on your game. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path
        d="M8 3h16a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5h-9.5l-5.6 4.3c-.66.5-1.6.03-1.6-.8V25H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z"
        fill="var(--accent)"
      />
      <circle cx="16" cy="10.4" r="2.9" fill="var(--accent-ink)" />
      <path d="M13.6 14.2h4.8l1.1 4.6h-7Z" fill="var(--accent-ink)" />
      <rect x="11.2" y="18.8" width="9.6" height="2.4" rx="1.2" fill="var(--accent-ink)" />
    </svg>
  );
}

export function Wordmark({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={28} />
      {showName && <span className="font-serif text-[21px] font-medium leading-none tracking-tight">Kibitz</span>}
    </span>
  );
}
