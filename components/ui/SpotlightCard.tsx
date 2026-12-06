import Link from "next/link";
import type { ReactNode } from "react";

/** A plain surface card. Pass `href` to make the whole card a link; it lifts its border on hover. */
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
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const cls = `relative isolate overflow-hidden rounded-[22px] border border-line bg-surface ${className}`;
  if (href)
    return (
      <Link href={href} style={style} className={`${cls} pressable transition-colors duration-150 hover:border-line-strong hover:bg-surface-2`}>
        {children}
      </Link>
    );
  return (
    <div style={style} onClick={onClick} className={cls}>
      {children}
    </div>
  );
}
