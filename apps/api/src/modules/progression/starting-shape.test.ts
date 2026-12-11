import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  avatarResponseSchema,
  epleyOneRepMax,
  finishWorkoutResponseSchema,
  startFromRatio,
  type FinishWorkoutResponse,
} from "@levelup/shared";
import { setNow } from "../../lib/clock.js";
import { prisma } from "../../lib/prisma.js";
import { app, seedExercises, signUpPlayer, type TestUser } from "../../test/helpers.js";
import * as progressionService from "./progression.service.js";

// Milestone 6d: the starting shape (docs/ARCHITECTURE.md, "Starting shape for experienced
// lifters"). Through the real Finish: the window opens with a part's first workout, the
// start only rises while it's open, it's frozen after, and only honest sets that earned XP
// count. The summary's before/after include the start in ledger order, so they repeat.

const MINUTE = 60_000;
const BODYWEIGHT = 75;
const SIGN_UP = "2026-10-05T07:00:00Z"; // a Monday

let ids: Record<string, string>;
beforeEach(async () => {
  ids = await seedExercises();
});
afterEach(() => setNow(null));

async function player(): Promise<TestUser> {
  setNow(SIGN_UP);
  return signUpPlayer({ bodyweightKg: BODYWEIGHT, timeZone: "UTC" });
}

type SetIn = { reps: number; weightKg: number };
const day = (n: number) => `2026-10-${String(5 + n).padStart(2, "0")}`;
const at = (n: number) => `${day(n)}T18:00:00.000Z`;

async function finish(
  user: TestUser,
  startedAt: string,
  exercises: { slug: string; sets: SetIn[] }[],
  options: { syncedAt?: string; clientId?: string } = {},
): Promise<FinishWorkoutResponse> {
  const start = Date.parse(startedAt);
  setNow(options.syncedAt ?? new Date(start + 70 * MINUTE).toISOString());
  const res = await request(app)
    .post("/v1/workouts")
    .set("Cookie", user.cookie)
    .send({
      clientId: options.clientId ?? randomUUID(),
      startedAt,
      finishedAt: new Date(start + 60 * MINUTE).toISOString(),
      exercises: exercises.map((e) => ({
        exerciseId: ids[e.slug]!,
        sets: e.sets.map((s, i) => ({ ...s, completedAt: new Date(start + (i + 1) * 3 * MINUTE).toISOString() })),
      })),
    });
  expect([200, 201], res.text).toContain(res.status);
  return finishWorkoutResponseSchema.parse(res.body);
}

const squats = (weightKg: number, n = 3) => ({
  slug: "barbell-back-squat",
  sets: Array.from({ length: n }, () => ({ reps: 5, weightKg })),
});
/** The start a back squat of `kg` × 5 gives at 75 kg (load factor 1, no bodyweight share). */
const squatStart = (kg: number) => startFromRatio("legs", epleyOneRepMax(kg, 5) / BODYWEIGHT);

async function avatar(user: TestUser) {
  const res = await request(app).get("/v1/avatar").set("Cookie", user.cookie);
  expect(res.status, res.text).toBe(200);
  return avatarResponseSchema.parse(res.body);
}

describe("the window and the start", () => {
  it("a part's first workout opens its 14-day window and sets its start; untrained parts have none", async () => {
    const user = await player();
    await finish(user, at(0), [squats(120)]);
    const a = await avatar(user);
    expect(squatStart(120)).toBeGreaterThan(0.3); // a strong squat for 75 kg
    expect(a.startingShape.legs).toEqual({ start: squatStart(120), windowEndsOn: day(13) });
    expect(a.startingShape.chest).toBeNull();
    expect(a.development.legs).toBeGreaterThan(squatStart(120)); // start + (1 − start) × progress
    expect(a.development.chest).toBe(0);
  });

  it("rises with a heavier lift inside the window; a lighter one records nothing", async () => {
    const user = await player();
    await finish(user, at(0), [squats(100)]);
    await finish(user, at(3), [squats(90)]);
    expect((await avatar(user)).startingShape.legs!.start).toBe(squatStart(100));
    await finish(user, at(13), [squats(110)]); // the window's last day
    expect((await avatar(user)).startingShape.legs!.start).toBe(squatStart(110));
    expect(await prisma.bodyPartStart.count()).toBe(2); // opened, then raised once
  });

  it("is frozen after the window, however strong the lift", async () => {
    const user = await player();
    await finish(user, at(0), [squats(100)]);
    await finish(user, at(14), [squats(115)]);
    expect((await avatar(user)).startingShape.legs).toEqual({ start: squatStart(100), windowEndsOn: day(13) });
  });

  it("each part has its own window, from its own first workout", async () => {
    const user = await player();
    await finish(user, at(0), [squats(100)]);
    await finish(user, at(10), [{ slug: "barbell-bench-press", sets: [{ reps: 5, weightKg: 80 }] }]);
    const a = await avatar(user);
    expect(a.startingShape.legs!.windowEndsOn).toBe(day(13));
    expect(a.startingShape.chest!.windowEndsOn).toBe(day(23));
  });
});

describe("only honest sets that earned XP count", () => {
  it("a flagged (implausible: over the squat's 450 kg limit) set can't raise it", async () => {
    const user = await player();
    await finish(user, at(0), [
      {
        slug: "barbell-back-squat",
        sets: [
          { reps: 5, weightKg: 60 },
          { reps: 5, weightKg: 480 },
        ],
      },
    ]);
    expect((await avatar(user)).startingShape.legs!.start).toBe(squatStart(60));
  });

  it("a jump-capped set (far above the player's history) can't raise it", async () => {
    const user = await player();
    await finish(user, at(0), [squats(60)]);
    const jump = await finish(user, at(2), [squats(140, 1)]);
    expect(jump.summary.sets[0]!.flagReason).toBe("above_history");
    expect((await avatar(user)).startingShape.legs!.start).toBe(squatStart(60));
  });

  it("dev grants never open a window", async () => {
    const user = await player();
    setNow(at(0));
    await progressionService.grantDevTraining(user.userId, {
      bodyPart: "legs",
      setsPerWeek: 12,
      weeks: 4,
      until: day(0),
    });
    await progressionService.grantDevXp(user.userId, 50_000);
    expect((await avatar(user)).startingShape.legs).toBeNull();
  });

  it("a workout synced too late for XP sets nothing", async () => {
    const user = await player();
    await finish(user, at(0), [squats(120)], { syncedAt: `${day(16)}T09:00:00.000Z` });
    expect((await avatar(user)).startingShape.legs).toBeNull();
  });
});

describe("level and XP are unchanged", () => {
  it("the starting shape adds no ledger rows and no XP", async () => {
    const user = await player();
    const res = await finish(user, at(0), [squats(120)]);
    const rows = await prisma.xpEvent.findMany({ where: { userId: user.userId } });
    expect(rows.every((r) => r.source === "workout_set" || r.source === "weekly_goal")).toBe(true);
    const profile = await prisma.profile.findUniqueOrThrow({ where: { userId: user.userId } });
    expect(profile.totalXp).toBe(rows.reduce((sum, r) => sum + r.amount, 0));
    expect(res.summary.xp.total).toBe(profile.totalXp);
  });
});

describe("the summary's before / after", () => {
  it("includes a start this workout opened or raised, and repeats exactly (retries, later reads)", async () => {
    const user = await player();
    const clientId = randomUUID();
    const first = await finish(user, at(0), [squats(120)], { clientId });
    expect(first.summary.avatar!.before.legs).toBe(0);
    expect(first.summary.avatar!.after.legs).toBeGreaterThan(squatStart(120));

    // A later workout raises the start; the first one's summary still reads the same.
    const second = await finish(user, at(4), [squats(130)]);
    expect(second.summary.avatar!.before.legs).toBeGreaterThanOrEqual(squatStart(120));
    expect(second.summary.avatar!.after.legs - second.summary.avatar!.before.legs).toBeGreaterThan(
      squatStart(130) - squatStart(120) - 0.001,
    );
    const retried = await finish(user, at(0), [squats(120)], { clientId });
    expect(retried.summary.avatar).toEqual(first.summary.avatar);
    const read = await request(app).get(`/v1/workouts/${first.workout.id}/summary`).set("Cookie", user.cookie);
    expect(finishWorkoutResponseSchema.parse(read.body).summary.avatar).toEqual(first.summary.avatar);
  });
});
