import { describe, expect, it } from "vitest";
import { progressSeries, type StimulusDay } from "./development.js";
import { epleyOneRepMax } from "./progression.js";
import {
  nextPartStart,
  startFromRatio,
  STARTING_SHAPE,
  strengthRatio,
  windowDaysLeft,
  windowEndsOn,
  type PartStart,
  type StrengthSet,
} from "./starting-shape.js";

const SQUAT = { loadFactor: 1, bodyweightRatio: 0, repsUnit: "reps" as const };
const honest = { isFlagged: false, flagReason: null };
const set = (over: Partial<StrengthSet> = {}): StrengthSet => ({
  reps: 5,
  weightKg: 100,
  xpBodyweightKg: 80,
  exercise: SQUAT,
  scored: honest,
  ...over,
});

describe("strengthRatio", () => {
  it("is the effective estimated 1RM (Epley) over bodyweight", () => {
    expect(strengthRatio(set())).toBeCloseTo(epleyOneRepMax(100, 5) / 80, 10);
    // A bodyweight move counts the share of the body moved, times its load factor.
    const pullUp = { loadFactor: 1.3, bodyweightRatio: 1, repsUnit: "reps" as const };
    expect(strengthRatio(set({ exercise: pullUp, weightKg: 0, reps: 8 }))).toBeCloseTo(
      epleyOneRepMax(80 * 1.3, 8) / 80,
      10,
    );
  });

  it("uses the XP bodyweight, clamped like XP's (a fake 30 kg counts as 40)", () => {
    expect(strengthRatio(set({ xpBodyweightKg: 30 }))).toBe(strengthRatio(set({ xpBodyweightKg: 40 })));
  });

  it("leaves out flagged sets, jump-capped sets and timed exercises", () => {
    expect(strengthRatio(set({ scored: { isFlagged: true, flagReason: "weight_above_range" } }))).toBeNull();
    expect(strengthRatio(set({ scored: { isFlagged: false, flagReason: "above_history" } }))).toBeNull();
    expect(strengthRatio(set({ exercise: { ...SQUAT, repsUnit: "seconds" } }))).toBeNull();
  });
});

describe("startFromRatio", () => {
  const legs = STARTING_SHAPE.benchmarks.legs;

  it("is 0 up to 0.6 of the benchmark, 0.25 at it, and 0.5 from 1.4 of it", () => {
    expect(startFromRatio("legs", 0.6 * legs)).toBe(0);
    expect(startFromRatio("legs", 0.3 * legs)).toBe(0);
    expect(startFromRatio("legs", legs)).toBe(0.25);
    expect(startFromRatio("legs", 1.4 * legs)).toBe(0.5);
    expect(startFromRatio("legs", 3 * legs)).toBe(0.5);
    expect(startFromRatio("legs", null)).toBe(0);
  });

  it("uses each part's own benchmark", () => {
    expect(startFromRatio("back", STARTING_SHAPE.benchmarks.back)).toBe(0.25);
    expect(startFromRatio("arms", STARTING_SHAPE.benchmarks.legs)).toBeGreaterThan(0.25); // arms lift less
  });
});

describe("the window", () => {
  it("is 14 days, the first day included", () => {
    expect(windowEndsOn("2026-12-01")).toBe("2026-12-14");
    expect(windowDaysLeft("2026-12-14", "2026-12-01")).toBe(14);
    expect(windowDaysLeft("2026-12-14", "2026-12-14")).toBe(1);
    expect(windowDaysLeft("2026-12-14", "2026-12-15")).toBe(0);
  });
});

describe("nextPartStart", () => {
  const strong = 1.2 * STARTING_SHAPE.benchmarks.legs; // start 0.375
  const step = (current: PartStart | null, day: string, bestRatio: number | null, trained = true, today = day) =>
    nextPartStart({ part: "legs", current, day, today, trained, bestRatio });

  it("opens the window with the first workout that trains the part, even at a start of 0", () => {
    expect(step(null, "2026-12-01", null)).toEqual({ start: 0, windowEndsOn: "2026-12-14" });
    expect(step(null, "2026-12-01", strong)).toEqual({ start: 0.375, windowEndsOn: "2026-12-14" });
  });

  it("a workout with no growth stimulus (only warm-ups or flagged sets) opens nothing", () => {
    expect(step(null, "2026-12-01", strong, false)).toBeNull();
  });

  it("only rises while the window is open", () => {
    const open = { start: 0.375, windowEndsOn: "2026-12-14" };
    expect(step(open, "2026-12-05", 1.4 * STARTING_SHAPE.benchmarks.legs)).toEqual({ ...open, start: 0.5 });
    expect(step(open, "2026-12-05", STARTING_SHAPE.benchmarks.legs)).toBeNull(); // lower: unchanged
    expect(step(open, "2026-12-14", 1.4 * STARTING_SHAPE.benchmarks.legs)).toEqual({ ...open, start: 0.5 });
  });

  it("is frozen once the window has closed, however strong the workout", () => {
    const closed = { start: 0.1, windowEndsOn: "2026-12-14" };
    expect(step(closed, "2026-12-15", 2 * STARTING_SHAPE.benchmarks.legs)).toBeNull();
    // A late-synced workout from inside the window, finished after it closed: frozen too.
    expect(step(closed, "2026-12-10", 2 * STARTING_SHAPE.benchmarks.legs, true, "2026-12-16")).toBeNull();
  });
});

describe("property: adding a set never lowers development, starts included", () => {
  /** A small deterministic PRNG (mulberry32), so a failure reproduces from its seed. */
  function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const MONDAY = "2026-01-05";
  const plus = (day: string, n: number) =>
    new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

  /** A workout as Finish records it: its day, stimulus and best ratio, and the day it was finished (synced). */
  type Workout = StimulusDay & { ratio: number | null; finishedOn: string };

  /**
   * Development on every day up to `end`, with the start as Finish records it: workouts in
   * LEDGER order (by finishedOn; a late sync can finish an earlier day's workout), each one
   * calling nextPartStart on the day it was finished. Like the server, one start per part.
   */
  function developmentSeries(workouts: Workout[], end: string): number[] {
    let current: PartStart | null = null;
    for (const w of workouts)
      current =
        nextPartStart({
          part: "legs",
          current,
          day: w.day,
          today: w.finishedOn,
          trained: w.stimulus > 0,
          bestRatio: w.ratio,
        }) ?? current;
    const start = current?.start ?? 0;
    const days = [...workouts].sort((a, b) => a.day.localeCompare(b.day));
    return progressSeries(days, MONDAY, end).map(({ progress }) => start + (1 - start) * progress);
  }

  // Scope: an added workout is the NEWEST Finish (how sets are added). Replayed by DAY, an
  // added earlier workout would move a part's window and could lower its start; the server
  // never does that, because the window is anchored at the first Finish that trains the part.
  it("holds for 300 random histories (late syncs included), each with a newest workout added, on every day", () => {
    const benchmark = STARTING_SHAPE.benchmarks.legs;
    for (let seed = 1; seed <= 300; seed++) {
      const random = rng(seed);
      const workouts: Workout[] = [];
      for (let d = 0; d < 80; d++) {
        if (random() < 0.3) {
          const late = random() < 0.15 ? 1 + Math.floor(random() * 13) : 0; // synced up to 13 days later
          workouts.push({
            day: plus(MONDAY, d),
            stimulus: Math.round(random() * 12 * 100) / 100,
            ratio: random() < 0.2 ? null : random() * 2 * benchmark,
            finishedOn: plus(MONDAY, d + late),
          });
        }
        if (random() < 0.05) d += 10 + Math.floor(random() * 30); // a break
      }
      workouts.sort((a, b) => a.finishedOn.localeCompare(b.finishedOn)); // ledger order
      const lastFinish = workouts.at(-1)?.finishedOn ?? MONDAY;
      const day = plus(MONDAY, Math.floor(random() * 100));
      const added: Workout = {
        day,
        stimulus: 0.05 + random() * 3,
        ratio: random() * 2 * benchmark,
        finishedOn: day > lastFinish ? day : lastFinish, // the newest Finish
      };
      const end = plus(MONDAY, 200);
      const before = developmentSeries(workouts, end);
      const after = developmentSeries([...workouts, added], end);
      after.forEach((value, i) => {
        if (value < before[i]! - 1e-12)
          throw new Error(
            `seed ${seed}: day ${i} fell from ${before[i]} to ${value} after adding ${JSON.stringify(added)}`,
          );
      });
    }
  });
});
