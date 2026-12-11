/**
 * The stages and their cumulative extras, as Milestone 6a's migration inserts them into
 * avatar_stage (docs/ARCHITECTURE.md). For the UI preview and `pnpm avatar:render` only;
 * the app gets the real ones from the API.
 */
export const PREVIEW_STAGES: readonly { name: string; extras: readonly string[] }[] = [
  { name: "Rookie", extras: [] },
  { name: "Regular", extras: ["wristbands"] },
  { name: "Athlete", extras: ["wristbands", "outfit"] },
  { name: "Champion", extras: ["wristbands", "outfit", "headband"] },
  { name: "Legend", extras: ["wristbands", "outfit", "headband", "cape"] },
];

/** A stage's extras by name. */
export function previewExtras(stage: string): readonly string[] {
  const found = PREVIEW_STAGES.find((s) => s.name === stage);
  if (!found) throw new Error(`No stage named ${stage}`);
  return found.extras;
}
