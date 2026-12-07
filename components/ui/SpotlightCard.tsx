import Link from "next/link";
import type { ReactNode } from "react";

/** A plain card: surface, hairline border, a brighter border on hover. Pass `href` to make the whole card a link. */
export function SpotlightCard({
  children,
  className = "",
  href,
  onClick,
  style,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  /** Ignored: kept so older call sites still type-check. */
  tilt?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const cls = `relative isolate overflow-hidden rounded-2xl border border-line bg-surface transition-colors duration-150 ${
    href || onClick ? "hover:border-line-strong" : ""
  } ${className}`;
  if (href)
    return (
      <Link href={href} className={cls} style={style}>
        {children}
      </Link>
    );
  return (
    <div className={cls} style={style} onClick={onClick}>
      {children}
    </div>
  );
}
