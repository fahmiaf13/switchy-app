import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake keyboard: every command takes a few ms, and we record what reached it.
const sent: [channel: number, valueId: number, data: number[]][] = [];
vi.mock("@/lib/keyboard/protocol", () => ({
  LightValue: { Brightness: 1, Effect: 2, EffectSpeed: 3, Color: 4 },
  setCustomValue: vi.fn(async (channel: number, valueId: number, ...data: number[]) => {
    await new Promise((r) => setTimeout(r, 5));
    sent.push([channel, valueId, data]);
  }),
}));

const session = await import("@/lib/lighting/session");
const CH = 3;
const CAPS = { speed: true, color: true };
const BASE = { brightness: 255, effect: 45, speed: 128, hue: 10, sat: 237 };
const brightnessSent = () => sent.filter(([c, id]) => c === CH && id === 1).map(([, , d]) => d[0]);

beforeEach(() => {
  session.resetLightingSession();
  sent.length = 0;
});

describe("send queue", () => {
  it("sends the first value at once and only the latest one after it", async () => {
    for (const v of [10, 20, 30]) session.sendValue(CH, 1, [v], () => {});
    await session.settle(CH);
    expect(brightnessSent()).toEqual([10, 30]);
  });

  it("can drop values that were not sent yet", async () => {
    for (const v of [10, 20]) session.sendValue(CH, 1, [v], () => {});
    await session.settle(CH, { drop: true });
    expect(brightnessSent()).toEqual([10]);
  });

  it("waits for tracked work too", async () => {
    let done = false;
    session.track(CH, new Promise((r) => setTimeout(r, 20)).then(() => (done = true)));
    await session.settle(CH);
    expect(done).toBe(true);
  });
});

describe("unsaved changes", () => {
  it("tracks changes against the baseline and clears them on save", () => {
    session.trackChannel(CH, CAPS, BASE);
    expect(session.isDirty(CH)).toBe(false);
    session.setCurrent(CH, { ...BASE, brightness: 90 });
    expect(session.isDirty(CH)).toBe(true);
    expect(session.hasUnsavedLighting()).toBe(true);
    session.markSaved(CH);
    expect(session.isDirty(CH)).toBe(false);
    expect(session.baselineOf(CH)?.brightness).toBe(90);
  });

  it("keeps the first baseline when the tab is opened again", () => {
    session.trackChannel(CH, CAPS, BASE);
    session.trackChannel(CH, CAPS, { ...BASE, brightness: 90 });
    expect(session.baselineOf(CH)?.brightness).toBe(255);
    expect(session.isDirty(CH)).toBe(true);
  });

  it("reverts after pending slider values, so the keyboard ends at the baseline", async () => {
    session.trackChannel(CH, CAPS, BASE);
    session.setCurrent(CH, { ...BASE, brightness: 30 });
    for (const v of [200, 100, 30]) session.sendValue(CH, 1, [v], () => {});
    const restored = await session.revertChannel(CH);
    expect(restored).toEqual(BASE);
    expect(brightnessSent().slice(-1)).toEqual([255]);
    expect(session.isDirty(CH)).toBe(false);
  });

  it("reverts every dirty channel", async () => {
    session.trackChannel(CH, CAPS, BASE);
    session.setCurrent(CH, { ...BASE, effect: 12 });
    await session.revertAllLighting();
    expect(sent.some(([c, id, d]) => c === CH && id === 2 && d[0] === 45)).toBe(true);
    expect(session.hasUnsavedLighting()).toBe(false);
  });
});

describe("detectOnce", () => {
  it("runs detection once per connection and shares the result", async () => {
    const detect = vi.fn(async () => "found");
    await Promise.all([session.detectOnce(detect), session.detectOnce(detect)]);
    expect(await session.detectOnce(detect)).toBe("found");
    expect(detect).toHaveBeenCalledTimes(1);
    session.resetLightingSession();
    await session.detectOnce(detect);
    expect(detect).toHaveBeenCalledTimes(2);
  });

  it("allows a retry after a failed detection", async () => {
    await expect(session.detectOnce(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await session.detectOnce(async () => "ok")).toBe("ok");
  });
});
