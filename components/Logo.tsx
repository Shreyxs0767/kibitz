import { useId } from "react";

const BUBBLE =
  "M18 4h28a14 14 0 0 1 14 14v20a14 14 0 0 1-14 14H29l-11 9.2c-1.3 1.1-3.2.2-3.2-1.5V52A12 12 0 0 1 4 40V18A14 14 0 0 1 18 4Z";
const KNIGHT =
  "M44 48H20.5c0-5.2 2.6-9.6 8-12.6l-2.6-2.2c-3.6 1.6-7.4 1.2-9.1-1.6-1.4-2.3-.6-4.8 1.6-6.6l7.8-6.6.4-6.2 3.6 3.2c8.6-.4 15.2 6.2 15.6 15.4.2 5.8-1.8 10.4-1.8 17.2Z";
const SPARK = "M52 9.5c.5 2.6 1.4 3.5 4 4-2.6.5-3.5 1.4-4 4-.5-2.6-1.4-3.5-4-4 2.6-.5 3.5-1.4 4-4Z";

/** Kibitz mark: a gold knight inside a glass speech bubble, the onlooker who comments on your game. */
export function LogoMark({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24432f" />
          <stop offset="1" stopColor="#0b1610" />
        </linearGradient>
        <linearGradient id={`${id}k`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdeab0" />
          <stop offset="1" stopColor="#d39f3c" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx=".3" cy=".12" r=".75">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={BUBBLE} fill={`url(#${id}t)`} stroke={`url(#${id}k)`} strokeWidth="2" />
      <path d={BUBBLE} fill={`url(#${id}g)`} />
      <g transform="translate(1.5 -1.5) scale(.94)" fill={`url(#${id}k)`}>
        <path d={KNIGHT} />
        <rect x="18" y="46.5" width="29" height="4.2" rx="2.1" />
        <circle cx="25.6" cy="24.2" r="1.7" fill="#0f2017" />
      </g>
      <path d={SPARK} fill="#fdeab0" />
    </svg>
  );
}

export function Wordmark({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={30} />
      {showName && <span className="font-serif text-[21px] font-medium leading-none tracking-tight">Kibitz</span>}
    </span>
  );
}
