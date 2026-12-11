import { BODY_PARTS, type BodyPart, type PartStart } from "@levelup/shared";
import { prisma, type Db } from "../../lib/prisma.js";

// body_part_start: the starting shape's append-only rows (one per Finish that opened a
// part's window or raised its start). A part's start is its latest row. A player has a
// handful of rows per part at most (the window is 14 days), so they're read whole and the
// latest picked here, rather than with a per-part SQL query.

export type StartsByPart = Record<BodyPart, PartStart | null>;

const toDate = (day: string) => new Date(`${day}T00:00:00Z`); // a Postgres DATE
const toDay = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Each part's latest start. `asOf`: only rows recorded before this moment, plus the rows of
 * `includeWorkoutId` (a workout's own rows share its transaction's timestamp), so a workout's
 * summary reads the same starts on every request.
 */
export async function latestStarts(
  db: Db,
  userId: string,
  asOf?: { recordedBefore: Date; includeWorkoutId?: string },
): Promise<StartsByPart> {
  const rows = await db.bodyPartStart.findMany({
    where: {
      userId,
      ...(asOf
        ? {
            OR: [
              { createdAt: { lt: asOf.recordedBefore } },
              ...(asOf.includeWorkoutId ? [{ workoutId: asOf.includeWorkoutId }] : []),
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { bodyPart: true, start: true, windowEndsOn: true },
  });
  const starts = Object.fromEntries(BODY_PARTS.map((p) => [p, null])) as StartsByPart;
  for (const row of rows) starts[row.bodyPart] = { start: Number(row.start), windowEndsOn: toDay(row.windowEndsOn) };
  return starts;
}

/** Records new starts for one workout, inside the Finish transaction. */
export async function insertStarts(
  db: Db,
  userId: string,
  workoutId: string,
  starts: { bodyPart: BodyPart; start: PartStart }[],
): Promise<void> {
  if (starts.length === 0) return;
  await db.bodyPartStart.createMany({
    data: starts.map(({ bodyPart, start }) => ({
      userId,
      workoutId,
      bodyPart,
      start: start.start,
      windowEndsOn: toDate(start.windowEndsOn),
    })),
  });
}

/** Every part's latest start, outside a transaction (GET /v1/avatar). */
export const currentStarts = (userId: string) => latestStarts(prisma, userId);
