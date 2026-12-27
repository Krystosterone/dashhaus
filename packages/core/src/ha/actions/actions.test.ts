/**
 * What every action module does alike, held once for each action it declares (`<NAME>_ACTIONS`): one service call on
 * the entity, a refusal reported and never thrown raw, and nothing sent while the entity is unavailable. The modules
 * are the ones core exports, so a new domain joins by itself; one whose actions need more than an on/off entity says
 * what in `DOMAINS`. The services and data each action sends are in its domain's own test.
 */
import { describe, expect, it, vi } from "vitest";
import * as core from "../../index";
import type { ActionKind } from "./kinds";
import { HaActionError } from "../types";

type Handlers = Record<string, ((...args: unknown[]) => unknown) | undefined>;
type Create = (caller: { callService: (...call: unknown[]) => Promise<unknown> }, entity: object, options: object) => Handlers;

interface Domain {
  /** What the entity declares, beyond an on/off entity's id, name and state, so every action is offered. */
  entity?: Record<string, unknown>;
  /** Its companions, as its hook hands them over. */
  options?: object;
  /** What each action is called with, where its kind doesn't say: a level gets 20, a choice its first, a code 1234. */
  args?: Record<string, unknown[]>;
  /** Why it has no unavailable entity to refuse; its own test holds what it does instead. */
  noRefusal?: string;
}

const button = (entityId: string) => ({ entityId, state: "unknown" });
const DOMAINS: Record<string, Domain> = {
  Light: { entity: { supportsBrightness: true, supportsColorTemp: true, supportsColor: true }, args: { onKelvinChange: [3000], onColorChange: [[31, 94]] } },
  Climate: {
    entity: { state: "heat_cool", hvacModes: ["heat_cool"], minTemp: 7, maxTemp: 30, step: 0.5, presetModes: ["home"], fanModes: ["low"] },
    args: { onTargetChange: [20], onRangeChange: [19, 24], onModeChange: ["heat_cool"] },
  },
  Cover: { entity: { state: "open", deviceClass: "blind", supportsPosition: true, supportsStop: true, supportsTilt: true } },
  Valve: { entity: { state: "open", supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: true } },
  Alarm: { entity: { state: "disarmed", modes: ["away"] }, args: { onArm: ["away", "1234"] }, noRefusal: "a disarm is never refused for the alarm's state" },
  Owlet: { entity: { baseOn: true }, options: { baseEntityId: "switch.sock_base" }, noRefusal: "it is offered only while its switch says on or off" },
  Humidifier: { entity: { targetHumidity: 40, minHumidity: 0, maxHumidity: 100, modes: ["eco"] } },
  Sound: { options: { volume: { entityId: "number.volume", min: 0, max: 100, step: 1 } } },
  Lock: { entity: { state: "locked", supportsOpen: true } },
  Fan: { entity: { supportsSpeed: true, supportsPreset: true, presetModes: ["sleep"], supportsOscillate: true, supportsDirection: true } },
  GuestWifi: { options: { refresh: button("button.update"), newCode: button("button.create") }, noRefusal: "it is offered only while its button is reachable" },
  MediaPlayer: {
    entity: {
      sources: ["Radio"], duration: 245,
      ...Object.fromEntries(["Play", "Pause", "Stop", "Previous", "Next", "TurnOn", "TurnOff", "Volume", "Seek", "Mute", "Source"].map((name) => [`supports${name}`, true])),
    },
  },
  Vacuum: { entity: { fanSpeeds: ["turbo"], ...Object.fromEntries(["Start", "Pause", "Return", "Locate", "FanSpeed"].map((name) => [`supports${name}`, true])) } },
  Dyson: {
    entity: {
      supportsSpeed: true, supportsAuto: true, autoPreset: "Auto", manualPreset: "Normal", supportsOscillate: true, oscillationBy: "angle",
      oscillationModes: ["45°"], supportsDirection: true, supportsNightMode: true, supportsHeat: true,
    },
    options: { nightModeEntityId: "switch.night_mode", heatEntityId: "climate.heat" },
    args: { onAimChange: [120], onSpreadChange: [90] },
  },
};

/** The levels a slider sets: its thumb stays on what was asked for until the handler answers `done` or `failed`. */
const SLID = [
  "Light onBrightnessChange", "Light onKelvinChange", "Climate onTargetChange", "Climate onRangeChange", "Humidifier onTargetChange", "Sound onVolumeChange",
  "Fan onPercentageChange", "Dyson onPercentageChange", "MediaPlayer onVolumeChange", "Cover onSetPosition", "Cover onSetTilt",
  "Valve onSetPosition",
];

const modules = Object.entries(core).flatMap(([name, create]) => {
  const domain = /^create(\w+)Handlers$/.exec(name)?.[1];
  if (!domain) return [];
  const kinds = (core as Record<string, unknown>)[`${domain.replace(/(?!^)([A-Z])/g, "_$1").toUpperCase()}_ACTIONS`] as Record<string, ActionKind>;
  return [{ domain, create: create as unknown as Create, kinds }];
});
const actions = modules.flatMap(({ domain, create, kinds }) => Object.entries(kinds).map(([action, kind]) => ({ domain, action, create, kind })));

/** One module's handlers for an entity that declares everything, and what they send and report. */
function handlersOf({ domain, create }: (typeof actions)[number], callService: () => Promise<unknown>, state?: string) {
  const { entity: declares, options } = DOMAINS[domain] ?? {};
  // Assumed, so the pair that switches it either way is offered too.
  const entity = { entityId: "switch.main", name: "Main", state: "on", assumedState: true, ...declares, ...(state && { state }) } as Record<string, unknown>;
  const sent = vi.fn(callService);
  const onError = vi.fn<(error: HaActionError) => void>();
  // The guest Wi-Fi's actions are its buttons' alone: it has no entity to hand over.
  const handlers = domain === "GuestWifi" ? (create as unknown as (caller: object, options: object) => Handlers)({ callService: sent }, { ...options, onError }) : create({ callService: sent }, entity, { ...options, onError });
  return { entity, handlers, sent, onError };
}

/** Call one action as a card does and wait until everything it started has settled. */
async function act(one: (typeof actions)[number], callService: () => Promise<unknown>, { state, args }: { state?: string; args?: unknown[] } = {}) {
  const { domain, action, kind } = one;
  const { entity, handlers, sent, onError } = handlersOf(one, callService, state);
  const byKind = () => {
    if (kind.takes === "choice") return [(typeof kind.options === "string" ? entity[kind.options] as string[] : kind.options)[0]];
    return { nothing: [], code: ["1234"], switch: [true], level: [20], value: [] }[kind.takes];
  };
  const handler = handlers[action];
  expect(handler, `${domain} offers ${action} to an entity that declares it: say what it needs in DOMAINS`).toBeTypeOf("function");
  let answer: unknown;
  let threw: unknown;
  try { answer = await handler!(...(args ?? DOMAINS[domain]?.args?.[action] ?? byKind())); } catch (error) { threw = error; }
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { answer, threw, calls: sent.mock.calls as unknown as Array<[string, string, Record<string, unknown>]>, errors: onError.mock.calls.map(([error]) => error), entityId: entity.entityId };
}

const took = async () => undefined;
const refused = async () => { throw new Error("denied by the provider"); };

describe("every action", () => {
  it("is declared for every module core exports", () => {
    expect(modules.length).toBeGreaterThan(10);
    for (const { domain, kinds } of modules) expect(Object.keys(kinds ?? {}), `${domain}'s declared actions`).not.toEqual([]);
    expect(SLID.filter((name) => !actions.some(({ domain, action }) => `${domain} ${action}` === name))).toEqual([]);
  });

  it.each(actions)("$domain $action", async (one) => {
    const slid = SLID.includes(`${one.domain} ${one.action}`);

    const done = await act(one, took);
    expect(done.errors).toEqual([]);
    expect(done.threw).toBeUndefined();
    expect(done.calls).toHaveLength(1);
    const [[domain, service, data]] = done.calls;
    expect(data.entity_id).toMatch(/^\w+\.\w+$/);
    if (slid) expect(done.answer).toBe("done");
    else expect([undefined, "done", true]).toContain(done.answer);

    // A refusal: reported once, as what was sent and in no words of the provider's, and answered, or thrown sanitized.
    const no = await act(one, refused);
    expect(no.errors).toHaveLength(1);
    expect(no.errors[0]).toBeInstanceOf(HaActionError);
    expect(no.errors[0]).toMatchObject({ code: "service_failed", domain, service, entityId: data.entity_id });
    expect(no.errors[0].message).not.toContain("provider");
    if (no.threw) expect(no.threw).toBe(no.errors[0]);
    else expect(slid ? ["failed"] : [undefined, "failed", false]).toContain(no.answer);

    if (slid) {
      const never = await act(one, took, { args: [NaN, NaN] });
      expect(never).toMatchObject({ answer: "failed", calls: [], errors: [{ code: "invalid_input" }] });
    }
    if (DOMAINS[one.domain]?.noRefusal) return;
    if ("either" in one.kind) {
      expect(handlersOf(one, took, "unavailable").handlers[one.action], "switching it either way is no choice").toBeUndefined();
      return;
    }
    const away = await act(one, took, { state: "unavailable" });
    expect(away.calls).toEqual([]);
    expect(away.errors).toHaveLength(1);
    expect(away.errors[0]).toMatchObject({ code: "unsupported", entityId: away.entityId });
    expect(slid ? ["failed"] : [undefined, "failed", false]).toContain(away.answer);
  });
});
