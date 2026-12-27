import { describe, expect, it } from "vitest";
import { closesNow, hasSettablePosition, opensNow, valveAskOpens, valveAskPosition, valveAskSettled, valveAskTo, valveAsksFirst, valvePress } from "./position";
import type { ValveEntity } from "./types";

const valve = (over: Partial<ValveEntity> = {}): ValveEntity => ({ entityId: "valve.x", name: "X", state: "closed", supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: false, ...over });

describe("what a valve's press does", () => {
  it.each([
    ["closed, it opens", {}, "open"],
    ["open, it closes", { state: "open" }, "close"],
    ["part way, it closes", { state: "open", position: 40 }, "close"],
    ["on its way, it stops", { state: "opening" }, "stop"],
    ["on its way without a stop, it goes back", { state: "opening", supportsStop: false }, "close"],
    ["closing without a stop, it opens again", { state: "closing", position: 40, supportsStop: false }, "open"],
    ["unknown, it opens", { state: "unknown" }, "open"],
    ["closed, one that only closes has nothing to do", { supportsOpen: false }, undefined],
    ["open, one that only opens has nothing to do", { state: "open", supportsClose: false }, undefined],
    ["part way, one that only opens opens the rest", { state: "open", position: 40, supportsClose: false }, "open"],
    ["unknown, one that only closes closes", { state: "unknown", supportsOpen: false }, "close"],
    ["one that declares no service has nothing to do", { supportsOpen: false, supportsClose: false, supportsStop: false }, undefined],
    ["one that only takes a position opens by it", { supportsOpen: false, supportsClose: false, supportsPosition: true }, "open"],
    ["unavailable, nothing", { state: "unavailable" }, undefined],
  ] as [string, Partial<ValveEntity>, ReturnType<typeof valvePress>][])("%s", (_name, over, does) => {
    expect(valvePress(valve(over))).toBe(does);
  });
});

describe("the ends that act now", () => {
  const ends = (over: Partial<ValveEntity>) => [closesNow(valve(over)), opensNow(valve(over))];
  it("leaves out the end it is at or going to, and any it doesn't support", () => {
    expect(ends({ state: "closed" })).toEqual([false, true]);
    expect(ends({ state: "open" })).toEqual([true, false]);
    expect(ends({ state: "open", position: 40 })).toEqual([true, true]);
    expect(ends({ state: "opening" })).toEqual([true, false]);
    expect(ends({ state: "closing" })).toEqual([false, true]);
    expect(ends({ state: "open", position: 40, supportsOpen: false })).toEqual([true, false]);
  });
  it("offers both where its place is unknown or only assumed", () => {
    expect(ends({ state: "unknown" })).toEqual([true, true]);
    expect(ends({ assumedState: true })).toEqual([true, true]);
    expect(ends({ state: "unavailable", assumedState: true })).toEqual([false, false]);
  });
});

it("sets a position only where the valve takes and reports one", () => {
  expect(hasSettablePosition(valve({ supportsPosition: true, position: 0 }))).toBe(true);
  expect(hasSettablePosition(valve({ supportsPosition: true }))).toBe(false);
  expect(hasSettablePosition(valve({ position: 40 }))).toBe(false);
});

describe("a gas valve's question", () => {
  it("is asked only where it can be opened from here", () => {
    const shutOff = { deviceClass: "gas", supportsOpen: false } as const;
    expect([valve({ deviceClass: "gas" }), valve(shutOff), valve({ ...shutOff, supportsPosition: true }), valve()].map(valveAsksFirst)).toEqual([true, false, true, false]);
  });
  it("asks to open at the top, and to set it between", () => {
    expect(valveAskTo(100)).toBe("open");
    expect(valveAskTo(40)).toEqual({ position: 40 });
    expect([valveAskPosition("open"), valveAskPosition({ position: 40 })]).toEqual([100, 40]);
    expect(valveAskOpens({ position: 40 }, { state: "open", position: 60 })).toBe(false);
  });
  it("stands until the valve gets there or goes away, a part-open valve still being asked to open", () => {
    expect(valveAskSettled("open", { state: "closed" })).toBe(false);
    expect(valveAskSettled("open", { state: "open", position: 40 })).toBe(false);
    expect(valveAskSettled("open", { state: "open" })).toBe(true);
    expect(valveAskSettled("open", { state: "opening", position: 10 })).toBe(true);
    expect(valveAskSettled({ position: 40 }, { state: "open", position: 40 })).toBe(true);
    expect(valveAskSettled({ position: 40 }, { state: "unavailable" })).toBe(true);
  });
});
