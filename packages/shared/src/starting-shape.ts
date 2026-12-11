import { clampXpBodyweight, effectiveKg, epleyOneRepMax, type ExerciseTuning } from "./progression.js";
import type { ScoredSet } from "./set-scoring.js";
import type { BodyPart, RepsUnit } from "./workouts.js";

// ---------------------------------------------------------------------------
// The starting shape (docs/ARCHITECTURE.md, "Starting shape for experienced lifters",
// Milestone 6d). An experienced lifter's avatar shouldn't start as a stickman: in each body
// part's first 14 days of training, the player's best lift relative to bodyweight sets
// where that part's development starts (up to halfway, 0.5):
//
//   ratio = best effective estimated 1RM ÷ bodyweight among the part's sets in its window
//   r     = ratio ÷ the part's benchmark (what the simulated intermediate lifts)
//   start = 0.5 × clamp((r − 0.6) / 0.8, 0, 1)     // r 0.6 → 0, 1.0 → 0.25, 1.4+ → 0.5
//
// Calibrated from logged lifts, not a self-reported level (free to exaggerate). Only
// honest-looking sets count: a flagged set (implausible) or a jump-capped one (far above the
// player's history) never raises it. Development is then start + (1 − start) × progress, so
// a start only ever adds, and shrinking returns to it, never below.
// ---------------------------------------------------------------------------

export const STARTING_SHAPE = {
  /** A part's window: this many days from the first day it was trained (that day included). */
  windowDays: 14,
  /** The highest starting shape: what an honest intermediate's training reaches in about 5 months. */
  max: 0.5,
  /** r (ratio ÷ benchmark) where the start begins to rise, and where it reaches the max. */
  fromR: 0.6,
  toR: 1.4,
  /**
   * Each part's benchmark ratio (best effective estimated 1RM ÷ bodyweight): the simulated
   * intermediate's (80 kg, push/pull/legs) in its first 14 days, so it starts at 0.25.
   * Per part, because the load factors don't equalise exactly (a deadlift's ratio is about
   * 1.5 times a bench's). Core, which the intermediate doesn't train: the catalog's hanging
   * leg raise for that lifter, 0 kg × 12 at 80 kg (bodyweight share 0.35, load factor 2.4).
   * A test checks these against `pnpm --filter @levelup/shared sim`.
   */
  benchmarks: {
    chest: 1.583,
    back: 2.459,
    shoulders: 1.583,
    arms: 1.225,
    core: 1.176, // (80 × 0.35 × 2.4) × (1 + 12 / 30) ÷ 80
    legs: 1.583,
  } satisfies Record<BodyPart, number>,
} as const;

/** One completed set, as the starting shape needs it. */
export type StrengthSet = {
  reps: number;
  weightKg: number;
  /** The XP bodyweight on the set's date (xpBodyweightOnDate), clamped like XP's. */
  xpBodyweightKg: number;
  exercise: ExerciseTuning & { repsUnit: RepsUnit };
  scored: Pick<ScoredSet, "isFlagged" | "flagReason">;
};

/**
 * A set's strength ratio: its effective estimated 1RM ÷ bodyweight, or null when it can't
 * count (flagged, jump-capped, or a timed exercise, which has no 1RM).
 */
export function strengthRatio(set: StrengthSet): number | null {
  if (set.scored.isFlagged || set.scored.flagReason === "above_history") return null;
  if (set.exercise.repsUnit === "seconds" || set.reps < 1) return null;
  const bodyweightKg = clampXpBodyweight(set.xpBodyweightKg);
  return epleyOneRepMax(effectiveKg(set.weightKg, bodyweightKg, set.exercise), set.reps) / bodyweightKg;
}

/** The starting shape a best ratio gives a part (0 to 0.5), rounded like development (4 decimals). */
export function startFromRatio(part: BodyPart, ratio: number | null): number {
  if (ratio === null) return 0;
  const { max, fromR, toR, benchmarks } = STARTING_SHAPE;
  const r = ratio / benchmarks[part];
  const start = max * Math.min(1, Math.max(0, (r - fromR) / (toR - fromR)));
  return Math.round(start * 10_000) / 10_000;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The last day of a window that opens on `firstDay` ("YYYY-MM-DD"): 13 days later. */
export function windowEndsOn(firstDay: string): string {
  return addDays(firstDay, STARTING_SHAPE.windowDays - 1);
}

/** Days left in a window on `today`, counting today (the last day: 1); 0 once it has closed. */
export function windowDaysLeft(windowEnd: string, today: string): number {
  const left = Math.round((Date.parse(`${windowEnd}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS) + 1;
  return Math.max(0, left);
}

/** A part's stored starting shape: its start and the last day of its window. */
export type PartStart = { start: number; windowEndsOn: string };

/**
 * What one workout does to a part's starting shape: the row to record, or null when nothing
 * changes. The window opens with the first workout that trains the part (any growth stimulus);
 * while it's open (on `today`, the player's local day) the start can only rise, to what this
 * workout's best ratio gives; after it, the start is frozen (a snapshot: a later retune of the
 * benchmarks never moves an old start).
 *
 * `day`: the workout's local day. `trained`: the workout gave the part growth stimulus.
 * `bestRatio`: the best strengthRatio among the part's sets that earned XP, or null.
 */
export function nextPartStart(input: {
  part: BodyPart;
  current: PartStart | null;
  day: string;
  today: string;
  trained: boolean;
  bestRatio: number | null;
}): PartStart | null {
  const { part, current, day, today, trained, bestRatio } = input;
  if (!current) {
    if (!trained) return null;
    // Opens the window, even at 0: Home's line and the freeze both need to know it's open.
    return { start: startFromRatio(part, bestRatio), windowEndsOn: windowEndsOn(day) };
  }
  if (today > current.windowEndsOn || day > current.windowEndsOn) return null; // frozen
  const start = Math.max(current.start, startFromRatio(part, bestRatio));
  return start > current.start ? { start, windowEndsOn: current.windowEndsOn } : null;
}
