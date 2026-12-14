"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

// Set after the first page has hydrated. The first page must show at once: if it
// started invisible, phones would see a blank screen until the JavaScript loads.
let hydrated = false;

/** Each page glides in when you move between them. */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [glide] = useState(() => hydrated);
  useEffect(() => {
    hydrated = true;
  }, []);
  return (
    <motion.div
      className="flex w-full flex-1 flex-col"
      initial={!glide ? false : reduce ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.div>
  );
}
