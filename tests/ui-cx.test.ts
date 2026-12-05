import { describe, expect, it } from "vitest";
import { buttonClass, cx } from "@/components/ui";

const has = (classes: string, ...names: string[]) => names.every((n) => classes.split(" ").includes(n));
const lacks = (classes: string, ...names: string[]) => names.every((n) => !classes.split(" ").includes(n));

describe("cx (tailwind-merge)", () => {
  it("skips falsy parts", () => {
    expect(cx("a", false, null, undefined, "b")).toBe("a b");
  });

  it("lets the last conflicting class win", () => {
    const c = cx("bg-paper p-5 rounded-xl", "bg-white p-6");
    expect(has(c, "bg-white", "p-6", "rounded-xl")).toBe(true);
    expect(lacks(c, "bg-paper", "p-5")).toBe(true);
  });

  it("knows the theme's custom shadows and animations", () => {
    expect(cx("shadow-pop-sm", "shadow-pop")).toBe("shadow-pop");
    expect(cx("shadow-pop", "shadow-pop-lg")).toBe("shadow-pop-lg");
    expect(cx("animate-pop-in", "animate-wobble")).toBe("animate-wobble");
  });

  it("keeps classes that only look alike", () => {
    // font size vs text colour, border width vs border colour
    expect(has(cx("text-xs", "text-ink"), "text-xs", "text-ink")).toBe(true);
    expect(has(cx("border-2", "border-ink"), "border-2", "border-ink")).toBe(true);
    expect(cx("border-2", "border-[3px]")).toBe("border-[3px]");
    expect(cx("border-ink", "border-transparent")).toBe("border-transparent");
  });

  it("lets buttons be restyled from className", () => {
    const c = buttonClass("primary", "h-8 px-2 py-0 shadow-pop");
    expect(has(c, "h-8", "px-2", "py-0", "shadow-pop", "bg-mustard")).toBe(true);
    expect(lacks(c, "px-3.5", "py-1.5", "shadow-pop-sm")).toBe(true);
  });
});
