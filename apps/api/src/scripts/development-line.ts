import { BODY_PARTS, windowDaysLeft, type AvatarResponse, type DevelopmentValues } from "@levelup/shared";

/**
 * The line dev:grant-xp prints after a grant, e.g. "Development today: chest 0, back 0, ...,
 * legs 0.56": every body part in BODY_PARTS order, to 2 decimals (what a phone check
 * compares against). The values are GET /v1/avatar's, from the same service call.
 */
export function developmentLine(development: DevelopmentValues): string {
  const parts = BODY_PARTS.map((part) => `${part} ${Number(development[part].toFixed(2))}`);
  return `Development today: ${parts.join(", ")}`;
}

/**
 * The starting-shape line dev:grant-xp prints after the development line, e.g. "Starting
 * shape: legs 0.38 (window open, 9 days left), chest 0 (frozen); untrained: back, ...":
 * each trained part's start and whether its 14-day window is still open on `today` (the
 * player's local day). dev grants never change it: only real workouts set a start.
 */
export function startingShapeLine(startingShape: AvatarResponse["startingShape"], today: string): string {
  const trained = BODY_PARTS.filter((part) => startingShape[part] !== null).map((part) => {
    const { start, windowEndsOn } = startingShape[part]!;
    const left = windowDaysLeft(windowEndsOn, today);
    const state = left > 0 ? `window open, ${left} ${left === 1 ? "day" : "days"} left` : "frozen";
    return `${part} ${Number(start.toFixed(2))} (${state})`;
  });
  const untrained = BODY_PARTS.filter((part) => startingShape[part] === null);
  const shown = trained.length > 0 ? trained.join(", ") : "none yet";
  return `Starting shape: ${shown}${untrained.length > 0 ? `; untrained: ${untrained.join(", ")}` : ""}`;
}
