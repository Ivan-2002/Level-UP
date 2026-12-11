import { describe, expect, it } from "vitest";
import { developmentLine, startingShapeLine } from "./development-line.js";

describe("developmentLine (dev:grant-xp's output)", () => {
  it("lists every body part in BODY_PARTS order, to 2 decimals, untrained parts as 0", () => {
    expect(developmentLine({ chest: 0, back: 0.0004, shoulders: 0.1, arms: 0.125, core: 0, legs: 0.5612 })).toBe(
      "Development today: chest 0, back 0, shoulders 0.1, arms 0.13, core 0, legs 0.56",
    );
  });
});

describe("startingShapeLine (dev:grant-xp's output)", () => {
  const none = { chest: null, back: null, shoulders: null, arms: null, core: null, legs: null };

  it("shows each trained part's start and whether its window is open, then the untrained parts", () => {
    const line = startingShapeLine(
      {
        ...none,
        legs: { start: 0.3751, windowEndsOn: "2026-12-14" },
        chest: { start: 0, windowEndsOn: "2026-12-05" },
      },
      "2026-12-06",
    );
    expect(line).toBe(
      "Starting shape: chest 0 (frozen), legs 0.38 (window open, 9 days left); untrained: back, shoulders, arms, core",
    );
  });

  it("the window's last day is 1 day left; nothing trained says so", () => {
    expect(startingShapeLine({ ...none, arms: { start: 0.1, windowEndsOn: "2026-12-14" } }, "2026-12-14")).toContain(
      "arms 0.1 (window open, 1 day left)",
    );
    expect(startingShapeLine(none, "2026-12-14")).toBe(
      "Starting shape: none yet; untrained: chest, back, shoulders, arms, core, legs",
    );
  });
});
