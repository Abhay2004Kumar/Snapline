import { describe, expect, it } from "vitest";
import { DROP_HEIGHT, FLOOR, HALF, restingOnFloor } from "../../src/game/physics/probe";

describe("hallway floor contact", () => {
  it("allows a little contact slop", () => {
    expect(restingOnFloor(FLOOR + HALF - 0.002, 0.001)).toBe(true);
  });
  it("rejects a suspended, buried or bouncing block", () => {
    expect(restingOnFloor(DROP_HEIGHT, 0)).toBe(false);
    expect(restingOnFloor(0, 0)).toBe(false);
    expect(restingOnFloor(FLOOR + HALF, -0.5)).toBe(false);
  });
});
