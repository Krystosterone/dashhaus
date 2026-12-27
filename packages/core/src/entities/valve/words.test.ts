import { describe, expect, it } from "vitest";
import type { ValveEntity } from "./types";
import { VALVE_ASK_WAITING, valveAskAction, valveAskDetail, valveAsksHint, valveKind, valveQuestion, valveText } from "./words";

const valve = (over: Partial<ValveEntity> = {}): ValveEntity => ({ entityId: "valve.x", name: "X", state: "closed", supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: false, ...over });

describe("valve words", () => {
  it.each([
    [{ state: "open" }, "Open"],
    [{ state: "open", position: 40.4 }, "Open · 40%"],
    [{ state: "open", position: 100 }, "Open"],
    [{ state: "open", position: 0.2 }, "Open"],
    [{ state: "closed", position: 0 }, "Closed"],
    [{ state: "opening", position: 0 }, "Opening · 0%"],
    [{ state: "closing" }, "Closing"],
    [{ state: "unknown" }, "Unknown"],
    [{ state: "unavailable" }, "Unavailable"],
  ] as [Partial<ValveEntity>, string][])("says %j as %s", (over, text) => {
    expect(valveText(valve(over))).toBe(text);
  });

  it("names what runs through it where Home Assistant says", () => {
    expect([valveKind({}), valveKind({ deviceClass: "water" }), valveKind({ deviceClass: "gas" })]).toEqual(["Valve", "Water valve", "Gas valve"]);
  });

  it("asks before gas flows, and says what yes means", () => {
    expect(valveQuestion("open", "Hob gas")).toBe("Open Hob gas?");
    expect(valveQuestion({ position: 40 }, "Hob gas")).toBe("Set Hob gas to 40%?");
    expect([valveAskAction("open"), valveAskAction({ position: 40 })]).toEqual(["Open valve", "Set to 40%"]);
    expect(valveAskDetail("open", valve())).toBe("Gas flows as soon as it opens. Check nothing is left on.");
    expect(valveAskDetail("open", valve({ state: "unknown", supportsStop: false }))).toBe("Gas flows as soon as it opens. Check nothing is left on. Where it is isn't known. It can't be stopped from here.");
    expect(valveAskDetail({ position: 40 }, valve({ state: "open", position: 80 }))).toBe("It lets less gas through.");
    expect(VALVE_ASK_WAITING).toBe("Waiting for the valve");
  });

  it("says what asks first, its position with it only where that is set", () => {
    expect(valveAsksHint(valve())).toBe("Opening asks first.");
    expect(valveAsksHint(valve({ supportsPosition: true, position: 0 }))).toBe("Opening and setting its position ask first.");
  });
});
