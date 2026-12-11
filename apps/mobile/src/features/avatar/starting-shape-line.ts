import { BODY_PARTS, windowDaysLeft, type AvatarResponse } from "@levelup/shared";

/**
 * Home's line under the hero while any body part's starting-shape window is open
 * (docs/ARCHITECTURE.md, "Starting shape for experienced lifters"): "Setting your starting
 * shape from your lifts: 9 days left", counting to the LAST open window's end (today
 * included). Null when no window is open: before the first workout, and once every trained
 * part's window has closed.
 */
export function startingShapeLine(
  avatar: Pick<AvatarResponse, "startingShape"> | undefined,
  today: string,
): string | null {
  if (!avatar) return null;
  const left = Math.max(
    0,
    ...BODY_PARTS.map((part) => {
      const window = avatar.startingShape[part];
      return window ? windowDaysLeft(window.windowEndsOn, today) : 0;
    }),
  );
  if (left === 0) return null;
  return `Setting your starting shape from your lifts: ${left} ${left === 1 ? "day" : "days"} left`;
}
