import { describe, expect, it } from "vitest";
import { arrangeKeys, layoutBounds, parseKle } from "@/lib/keyboard/kle";

/** KLE legend with "row,col" top-left and an optional "group,choice" bottom-right. */
const key = (pos: string, option?: string) => (option ? `${pos}\n\n\n\n\n\n\n\n${option}` : pos);

describe("parseKle", () => {
  it("places keys left to right and row by row, with widths", () => {
    const keys = parseKle([["0,0", "0,1"], [{ w: 2 }, "1,0"]]);
    expect(keys.map(({ x, y, w, row, col }) => ({ x, y, w, row, col }))).toEqual([
      { x: 0, y: 0, w: 1, row: 0, col: 0 },
      { x: 1, y: 0, w: 1, row: 0, col: 1 },
      { x: 0, y: 1, w: 2, row: 1, col: 0 },
    ]);
  });

  it("skips metadata objects, decals and labels without a matrix position", () => {
    const keys = parseKle([{ name: "meta" } as unknown, [{ d: true }, "decal", "0,0", "no position"]] as unknown[]);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatchObject({ row: 0, col: 0, x: 1 });
  });

  it("reads layout option tags", () => {
    expect(parseKle([[key("0,0", "1,2")]])[0].option).toEqual([1, 2]);
  });
});

describe("arrangeKeys", () => {
  // Group 0: choice 0 at x=0, choice 1 drawn off to the side at x=4.
  const keys = parseKle([[key("0,0", "0,0"), { x: 3 }, key("0,1", "0,1"), "0,2"]]);

  it("keeps only the chosen option and keys without options", () => {
    expect(arrangeKeys(keys, [0]).map((k) => k.col)).toEqual([0, 2]);
  });

  it("moves an alternative choice onto the position of choice 0", () => {
    const chosen = arrangeKeys(keys, [1]).find((k) => k.col === 1)!;
    expect(chosen.x).toBe(0);
  });
});

describe("layoutBounds", () => {
  it("spans all keys", () => {
    expect(layoutBounds(parseKle([["0,0", "0,1"], [{ w: 2 }, "1,0"]]))).toEqual({ minX: 0, minY: 0, maxX: 2, maxY: 2 });
  });
});
