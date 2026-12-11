import { startingShapeLine } from "./starting-shape-line";

const none = { chest: null, back: null, shoulders: null, arms: null, core: null, legs: null };
const open = (windowEndsOn: string) => ({ start: 0.2, windowEndsOn });

describe("startingShapeLine (Home, under the hero)", () => {
  it("counts to the last open window's end, today included", () => {
    const avatar = { startingShape: { ...none, legs: open("2026-12-14"), chest: open("2026-12-20") } };
    expect(startingShapeLine(avatar, "2026-12-12")).toBe("Setting your starting shape from your lifts: 9 days left");
    expect(startingShapeLine(avatar, "2026-12-20")).toBe("Setting your starting shape from your lifts: 1 day left");
  });

  it("is gone before the first workout and once every window has closed", () => {
    expect(startingShapeLine({ startingShape: none }, "2026-12-12")).toBeNull();
    expect(startingShapeLine({ startingShape: { ...none, legs: open("2026-12-14") } }, "2026-12-15")).toBeNull();
    expect(startingShapeLine(undefined, "2026-12-12")).toBeNull();
  });
});
