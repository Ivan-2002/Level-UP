import { nextPartStart, type PartStart } from "../src/starting-shape.js";
import { BODY_PARTS, type BodyPart } from "../src/workouts.js";
import type { SimResult } from "./simulate.js";

// The starting shape for the simulated players, through the REAL rule (nextPartStart, the
// call Finish makes), session by session as the server would see them: each session is
// finished the day it's played. `pnpm --filter @levelup/shared sim` prints the table.

export type PartStartRow = {
  part: BodyPart;
  /** The best strength ratio in the part's window, or null (untrained, or no set that counts). */
  bestRatio: number | null;
  /** The starting shape after the window closed (0 when untrained). */
  start: number;
};

/** Each body part's starting shape once every window has closed. */
export function startingShapeRows(result: SimResult): PartStartRow[] {
  return BODY_PARTS.map((part) => {
    const days = [...new Set(result.stimulus.filter((s) => s.bodyPart === part).map((s) => s.day))].sort();
    let current: PartStart | null = null;
    let bestRatio: number | null = null;
    for (const day of days) {
      const trained = result.stimulus.some((s) => s.bodyPart === part && s.day === day && s.stimulus > 0);
      const ratios = result.strength.filter((s) => s.bodyPart === part && s.day === day).map((s) => s.ratio);
      const ratio = ratios.length > 0 ? Math.max(...ratios) : null;
      const next = nextPartStart({ part, current, day, today: day, trained, bestRatio: ratio });
      const open = current === null ? next !== null : day <= current.windowEndsOn;
      if (open && ratio !== null) bestRatio = Math.max(bestRatio ?? 0, ratio);
      if (next) current = next;
    }
    return { part, bestRatio, start: current?.start ?? 0 };
  });
}
