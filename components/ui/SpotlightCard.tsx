"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import Link from "next/link";
import type { PointerEvent, ReactNode } from "react";

const MotionLink = motion.create(Link);
const spring = { stiffness: 160, damping: 18, mass: 0.6 };

/**
 * A card whose border and surface light up under the cursor, and that
 * optionally tilts towards it in 3D. Pass `href` to make the whole card a link.
 */
export function SpotlightCard({
  children,
  className = "",
  href,
  tilt = false,
  onClick,
  style,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  tilt?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}) {
  const reduce = useReducedMotion();
  const rx = useSpring(useMotionValue(0), spring);
  const ry = useSpring(useMotionValue(0), spring);
  const canTilt = tilt && !reduce;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    // Set directly on the element: no React re-render per mouse move
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    if (canTilt && e.pointerType === "mouse") {
      rx.set((0.5 - y) * 7);
      ry.set((x - 0.5) * 9);
    }
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  const props = {
    className: `spot relative isolate overflow-hidden rounded-[26px] border border-line bg-surface shadow-[var(--shadow)] ${className}`,
    onPointerMove: onMove,
    onPointerLeave: onLeave,
    style: { ...style, rotateX: rx, rotateY: ry, transformPerspective: 1000 },
  };

  if (href)
    return (
      <MotionLink href={href} {...props}>
        {children}
      </MotionLink>
    );
  return (
    <motion.div {...props} onClick={onClick}>
      {children}
    </motion.div>
  );
}
