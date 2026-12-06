import type { Color } from "@/lib/analysis/types";

/** sessionStorage key for a game waiting to be reviewed (read by ReviewApp). */
export const HANDOFF_KEY = "kibitz-handoff";

/** Queues a game for the review page; the caller then navigates to /review. */
export function queueReview(pgn: string, side: Color | null) {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ pgn, side }));
  } catch {}
}
