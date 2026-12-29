/**
 * What every card does, whichever domain it draws, in both skins: a card's own test holds only what is special to it.
 *
 * Drawn on its domain's seeds, with a spy for every handler the domain declares:
 *
 * - unavailable, a card says so and when it was last seen, once on the card and once in its details, and nothing on
 *   either takes a press but the details' Close (Orb's `Unavailable · Last seen 08:20`; Field's blank segments, its
 *   keys flat but still focusable, so a hold opens the details);
 * - a reading has no disc and no key, and never glows (spec/orb.md → Composing for a glance, spec/field.md);
 * - a control's switch sends one toggle per press, and Field's latching key is pressed and lit while it is on;
 * - a compact row leads with its key or its glyph (Field), and carries one state cue (Orb);
 * - while Home Assistant only assumes a state, on and off are two controls in the details;
 * - no two buttons in the details that do different things share an accessible name: a cover's sheet and the cover
 *   itself both close, so a sheet's X that said only `Close Gas main` would sound like the control that shuts the gas.
 *
 * Connected, on the domain's fixture in core (`packages/core/src/ha/fixtures`), a skin's `Ha<Name>Tile` or
 * `Ha<Name>Module` maps every entity and draws all its hook makes of the host's options, sends what its presses say to
 * that entity and nothing where it asks first, draws a missing entity as unavailable, and follows the store when the
 * entity goes. When a slid control sends is connected-controls.test.tsx's.
 *
 * The domains come from the scaffolder's `domains.json`, so a new card joins on its own; `SENDS` then says which
 * service each press is. What asks first is held in full by guarded-actions.test.tsx, and warnings by Orb's
 * `cards/alerts.test.tsx`. Studies keep their own design (spec/skins.md → Studies), so only the two skins are drawn.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentType } from "react";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as core from "@dashhaus/core";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import { skinTemplates } from "../scripts/packages.js";
import * as orb from "@dashhaus/orb";
import * as field from "@dashhaus/field";

interface Action { action: string }
interface Domain { kind: string; domains: string[]; actions: string[]; leftOut: string[]; guarded: Action[]; levels: Action[]; choices: Action[]; switches: Action[]; options: string[]; fixtureId: string }
type Seed = Record<string, unknown> & { entity: Record<string, unknown> & { name: string; state: string; lastSeen?: string } };
const domains = JSON.parse(readFileSync(join(process.cwd(), skinTemplates.package, "src/domains.json"), "utf8")) as Record<string, Domain>;

const SKINS = {
  orb: { entry: orb as object, noun: "Tile", root: "article.hd", footprints: ["compact", "standard", "featured"] },
  field: { entry: field as object, noun: "Module", root: ".fd-module", footprints: ["compact", "standard"] },
};
type Skin = keyof typeof SKINS;
/** Controls whose actions are in their details only: on the dashboard they are readings. */
const READINGS = ["guestWifi", "owlet"];
const isReading = (name: string) => domains[name].kind === "reading" || READINGS.includes(name);
/** A switch: every press of its orb, pill or key is `onToggle`, but one that asks first, whose name says so. */
const isSwitch = (name: string) => !isReading(name) && domains[name].actions.join() === "onToggle";
const ASKS = /…$|: asks first$/;
/** What may glow: energy at work (spec/orb.md, ORB-D07). */
const GLOWS = ["climate", "cover", "dyson", "light"];

const capital = (name: string) => `${name[0].toUpperCase()}${name.slice(1)}`;
const component = (skin: Skin, name: string, prefix = "") =>
  (SKINS[skin].entry as Record<string, ComponentType<Record<string, unknown>>>)[`${prefix}${capital(name)}${SKINS[skin].noun}`];
/** Every card the skins' entries export (their conformance tests hold that): `orb fan`, `field fan`, … */
const cards = Object.keys(domains).flatMap((name) => (Object.keys(SKINS) as Skin[]).filter((skin) => component(skin, name)).map((skin) => ({ skin, name })));
async function seedsOf(name: string) {
  const exports = (await import(`../packages/core/src/seeds/${name}.ts`)) as Record<string, object>;
  return Object.entries(exports).filter(([key]) => /_(SEEDS|WORST_CASE)$/.test(key)).flatMap(([, seeds]) => Object.entries(seeds) as [string, Seed][]);
}
const fixtureOf = async (name: string) => ((await import(`../packages/core/src/ha/fixtures/${name}.json`)) as { default: HassEntities }).default;

/** A sock that says why it reports nothing (off the foot, on its charger) says that instead. */
const isGone = ({ entity: e }: Seed) => e.state === "unavailable" && !e.alerts && !e.charging && e.heartRate == null;

/** Every handler the domain declares, and the ones only some cards take. */
function spies(name: string) {
  const d = domains[name];
  const actions = [...d.actions, ...d.leftOut, ...[d.guarded, d.levels, d.choices, d.switches].flat().map(({ action }) => action), "onTurnOn", "onTurnOff", ...(name === "camera" ? ["onOpenLive"] : [])];
  return Object.fromEntries(actions.map((action) => [action, vi.fn(async () => true)]));
}
function draw(skin: Skin, name: string, seed: Seed, props: Record<string, unknown> = {}) {
  const Card = component(skin, name);
  const handlers = spies(name);
  render(<Card {...handlers} {...seed} {...props} />);
  return { handlers, card: document.querySelector<HTMLElement>(SKINS[skin].root)!, details: document.querySelector<HTMLElement>("dialog[open]") };
}

/** What a screen reader calls a control: its label, or its words without what is hidden from it. */
function nameOf(control: Element) {
  const said = control.cloneNode(true) as Element;
  for (const hidden of said.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return (control.getAttribute("aria-label") ?? said.textContent ?? "").replace(/\s+/g, " ").trim();
}
const isLive = (el: Element) => !(el as HTMLButtonElement).disabled && el.getAttribute("aria-disabled") !== "true";
/** What takes a press on a surface, beside what opens the details. */
const controls = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>("button, [role=slider], input")].filter((el) => isLive(el) && !/details$/.test(nameOf(el)));
const buttons = (root: HTMLElement) => controls(root).filter((el) => el.matches("button"));
const times = (root: Element, words: string) => (root.textContent ?? "").split(words).length - 1;

/**
 * Buttons in one card's details that share a name because they are one action: the orb of a cover that asks first and
 * the end of the control under it ask the same question.
 */
const SAME_NAME: Record<string, string[]> = { "orb cover": ["Close Garage door…", "Close Gate…"], "orb valve": ["Open Gas main…"] };

/** Seeds a control's card draws as a reading, since the entity declares nothing to press. */
const ONLY_READ: Record<string, string[]> = { valve: ["readOnly"] };

beforeAll(() => {
  // jsdom has no modal dialog; these do what a browser's do to the `open` attribute.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe.each(["orb", "field"] as const)("%s dashboard settings", (skin) => {
  const current = (card: HTMLElement) => card.querySelector(".hd-current, .fd-current")?.textContent?.replace(/^ · /, "");
  const seedFor = async (name: string, key: string) => Object.fromEntries(await seedsOf(name))[key];

  it.each([
    ["climate", "heating", "Home"],
    ["cover", "blind", "Slats 50%"],
    ["dyson", "on", "Front airflow"],
    ["fan", "ceiling", "Reverse"],
    ["humidifier", "on", "Normal"],
    ["mediaPlayer", "playing", "Spotify"],
    ["vacuum", "cleaning", "Standard"],
  ])("shows the %s setting once on a standard card only", async (name, key, value) => {
    const seed = await seedFor(name, key);
    for (const footprint of SKINS[skin].footprints) {
      const { card } = draw(skin, name, seed, { footprint, defaultOpen: true });
      expect(current(card), footprint).toBe(footprint === "standard" ? value : undefined);
      expect(card.querySelectorAll(".hd-current, .fd-current").length).toBeLessThanOrEqual(1);
      expect(document.querySelector("dialog .hd-current, dialog .fd-current")).toBeNull();
      cleanup();
    }
  });

  it.each([
    ["climate", "heating", { presetMode: "none" }],
    ["climate", "heating", { presetMode: "heating" }],
    ["climate", "heating", { state: "off" }],
    ["cover", "blind", { state: "opening" }],
    ["cover", "blind", { tilt: undefined }],
    ["cover", "blind", { deviceClass: "garage" }],
    ["dyson", "poorAir", {}],
    ["fan", "ceiling", { supportsDirection: false }],
    ["fan", "ceiling", { presetMode: "reverse" }],
    ["fan", "ceiling", { state: "off" }],
    ["humidifier", "on", { targetHumidity: undefined }],
    ["humidifier", "on", { mode: "humidifying" }],
    ["mediaPlayer", "playing", { title: "SPOTIFY" }],
    ["mediaPlayer", "playing", { title: undefined, artist: undefined, app: "spotify" }],
    ["mediaPlayer", "playing", { state: "standby" }],
    ["vacuum", "paused", { battery: 9 }],
    ["vacuum", "docked", {}],
    ["vacuum", "cleaning", { status: "Standard" }],
  ] as const)("omits a redundant or stale %s setting on %s (%j)", async (name, key, override) => {
    const seed = await seedFor(name, key);
    const { card } = draw(skin, name, seed, { entity: { ...seed.entity, ...override } });
    expect(current(card)).toBeUndefined();
  });

  it.each([
    ["cover", "blind", { tilt: 0 }, "Slats 0%"],
    ["dyson", "on", { auto: true, nightMode: true }, "Night"],
    ["vacuum", "paused", { fanSpeed: "max_plus" }, "Max plus"],
    ["vacuum", "cleaning", { area: undefined, lastChanged: undefined }, "Standard"],
  ] as const)("keeps the reported %s setting on %s", async (name, key, override, value) => {
    const seed = await seedFor(name, key);
    const { card } = draw(skin, name, seed, { entity: { ...seed.entity, ...override } });
    expect(current(card)).toBe(value);
  });

  it("needs no separator when the fan has no room or other detail", async () => {
    const seed = await seedFor("fan", "ceiling");
    const { card } = draw(skin, "fan", seed, { entity: { ...seed.entity, area: undefined, lastChanged: undefined } });
    expect(card.querySelector(".hd-area, .fd-area")?.textContent).toBe("Reverse");
  });
});

describe.each(cards)("$skin $name", ({ skin, name }) => {
  it("says it is unavailable and when it was last seen, and takes no press", async () => {
    const gone = (await seedsOf(name)).filter(([, seed]) => isGone(seed));
    expect(gone.length, "no seed is unavailable").toBeGreaterThan(0);
    for (const [key, seed] of gone) {
      const seen = seed.entity.lastSeen && `Last seen ${seed.entity.lastSeen}`;
      for (const footprint of SKINS[skin].footprints) {
        const { card, handlers } = draw(skin, name, seed, { footprint });
        expect(card.dataset.state, key).toBe("unavailable");
        expect(controls(card).map(nameOf), `${key} (${footprint}): nothing takes a press`).toEqual([]);
        if (skin === "orb") {
          expect(card.hasAttribute("data-glow"), key).toBe(false);
          if (footprint === "compact") expect(card.querySelector(".hd-sub")?.textContent, key).toBe("Unavailable");
          else expect(times(card, "Unavailable"), key).toBeGreaterThan(0);
        } else {
          expect(card.querySelector(".fd-digits")?.getAttribute("data-pad"), `${key}: blank segments`).toMatch(/^-+$/);
          if (footprint === "standard") expect(card.querySelector(".fd-meta")?.textContent, key).toBe(`Unavailable${seen ?? ""}`);
          expect(card.querySelector(".fd-key-cap"), `${key}: a key has no state word`).toBeNull();
          for (const button of card.querySelectorAll<HTMLButtonElement>(".fd-key")) expect(button.disabled, `${key}: a flat key keeps its focus and its hold`).toBe(false);
        }
        if (seen && footprint === "standard") expect(times(card, seen), key).toBe(1);
        for (const button of card.querySelectorAll("button")) fireEvent.click(button);
        for (const [action, spy] of Object.entries(handlers)) expect(spy, `${key}: ${action}`).not.toHaveBeenCalled();
        cleanup();
      }
      const details = draw(skin, name, seed, { defaultOpen: true }).details!;
      expect(controls(details).map(nameOf).filter((said) => !said.startsWith("Close ")), `${key}: nothing in its details takes a press`).toEqual([]);
      if (seen) expect(times(details, seen), key).toBe(1);
      cleanup();
    }
  });

  it(isReading(name) ? "is a reading: no disc, no key and no glow" : "is a control, and glows only with energy at work", async () => {
    for (const [key, seed] of (await seedsOf(name)).filter(([, { readOnly }]) => !readOnly)) {
      const reads = isReading(name) || !!ONLY_READ[name]?.includes(key);
      for (const footprint of ["compact", "standard"]) {
        const { card, handlers } = draw(skin, name, seed, { footprint });
        if (skin === "orb") {
          const { role } = card.dataset;
          if (reads) expect([role, !!card.querySelector(".hd-orb--static")], key).toEqual(["reading", true]);
          else expect(GLOWS.includes(name) ? ["state", "energy"] : ["state"], key).toContain(role);
          if (role !== "energy") expect(card.hasAttribute("data-glow"), key).toBe(false);
        } else {
          expect(card.querySelectorAll(".fd-key").length > 0, key).toBe(!reads);
          if (footprint === "compact") expect(card.querySelector(`:scope > ${reads ? ".fd-glyph" : ".fd-key"}`), `${key}: what leads the row`).not.toBeNull();
        }
        if (isSwitch(name)) {
          const on = String(card.dataset.state === "on");
          for (const button of card.querySelectorAll(".fd-key[aria-pressed]")) expect([button.getAttribute("aria-pressed"), button.querySelector(".fd-led")?.getAttribute("data-lit")], key).toEqual([on, on]);
          buttons(card).forEach((button, i) => {
            for (const spy of Object.values(handlers)) spy.mockClear();
            fireEvent.click(button);
            const called = Object.entries(handlers).flatMap(([action, spy]) => spy.mock.calls.map(() => action));
            expect(called, `${key}: "${nameOf(button)}" does one thing`).toHaveLength(ASKS.test(nameOf(button)) ? 0 : 1);
            if (i === 0 && !card.querySelector(".hd-orb--static")) expect(called, key).toEqual(["onToggle"]);
          });
        }
        cleanup();
      }
    }
  });

  it("names every button in its details apart", async () => {
    const alike = new Set<string>();
    for (const [, seed] of await seedsOf(name)) {
      const { details } = draw(skin, name, seed, { defaultOpen: true });
      const names = [...details!.querySelectorAll("button, [role=button]")].map(nameOf);
      for (const said of names) if (names.indexOf(said) !== names.lastIndexOf(said)) alike.add(said);
      cleanup();
    }
    expect([...alike].sort(), "two buttons sound the same: give one a name of its own (the sheet's X takes CardFrame's `closeLabel`, a group of chips `sayLabel`)").toEqual(SAME_NAME[`${skin} ${name}`] ?? []);
  });
});

/** The one state cue of a compact Orb row, by domain and seed (spec/orb.md, ORB-D11). */
it.each([
  ["dyson", "off", "Off"], ["fan", "off", "Off"], ["fan", "on", "Speed 2"], ["humidifier", "off", "47% · Off"], ["lock", "unlocked", "Unlocked"],
  ["mediaPlayer", "off", "Off"], ["sound", "off", "Off"], ["vacuum", "docked", "Docked"],
  ["valve", "closed", "Closed"],
])("orb %s: its compact row, %s, says its state once: %s", async (name, key, cue) => {
  const [, seed] = (await seedsOf(name)).find(([k]) => k === key)!;
  expect(draw("orb", name, seed, { footprint: "compact" }).card.querySelector(".hd-sub")?.textContent).toBe(cue);
});

/** What travels: a transition is said as the verb, never as the end it is guessed to reach (spec/cards.md → What every card says). */
describe.each(cards.filter(({ name }) => ["cover", "valve"].includes(name)))("$skin $name on its way", ({ skin, name }) => {
  it("says which way it goes on every surface, and never an end it hasn't reached", async () => {
    const history = { samples: Array<number>(24).fill(0), currentHour: 11 };
    const moving = (await seedsOf(name)).filter(([, { entity }]) => /ing$/.test(entity.state));
    expect(moving.length).toBeGreaterThan(1);
    for (const [key, seed] of moving) {
      const way = capital(seed.entity.state);
      for (const footprint of SKINS[skin].footprints) {
        const { card } = draw(skin, name, seed, { footprint });
        // A Field row's one cue is its screen: how far open it is, where the entity says.
        const cue = skin === "field" && footprint === "compact" && seed.entity.position != null ? `${Math.round(seed.entity.position as number)}%` : way;
        // Orb hides a header figure that repeats its control, so it says nothing here.
        card.querySelector(".hd-num")?.remove();
        expect(card.textContent, `${key} (${footprint})`).toContain(cue);
        cleanup();
      }
      const { details } = draw(skin, name, seed, { defaultOpen: true, history });
      expect(details!.textContent, key).toContain(way);
      if (seed.entity.lastChanged) expect(details!.textContent, key).toContain(`${way} since ${seed.entity.lastChanged}`);
      expect(details!.textContent, key).not.toMatch(/(Open|Closed) since/);
      cleanup();
    }
  });
});

/** Domains with a demo seed whose state Home Assistant assumes, but a cover, whose two ends are there anyway. */
it.each(["fan", "light", "mediaPlayer", "toggle"].flatMap((name) => (Object.keys(SKINS) as Skin[]).map((skin) => [skin, name] as const)))(
  "%s %s: offers on and off apart in the details while its state is assumed", async (skin, name) => {
    const [, seed] = (await seedsOf(name)).find(([key]) => key === "assumed")!;
    const { details, handlers } = draw(skin, name, seed, { defaultOpen: true });
    expect(details!.textContent).toContain("Home Assistant assumes its state, so both are here.");
    for (const [action, said] of [["onTurnOn", /(^|, turn )on$/i], ["onTurnOff", /(^|, turn )off$/i]] as const) {
      handlers[action].mockClear();
      fireEvent.click(buttons(details!).filter((b) => said.test(nameOf(b))).at(-1)!);
      expect(handlers[action]).toHaveBeenCalledOnce();
    }
  });

/** What a fixture's entity is sent from the dashboard: by both skins' first control, then by the rest of each skin's. */
const SENDS: Record<string, string | { first: string; orb?: string[]; field?: string[] }> = {
  "climate.living_room": { first: "climate.turn_off", orb: ["climate.set_temperature 21", "climate.set_temperature 22"] },
  "climate.basement": { first: "climate.turn_on", orb: ["climate.turn_on"] },
  "cover.living_room": "cover.close_cover",
  "cover.bedroom": "cover.stop_cover",
  "cover.kitchen": "cover.open_cover",
  "cover.garage_door": "cover.stop_cover",
  "fan.bedroom_purifier": "fan.turn_off",
  "fan.office_pure_cool_link": "fan.turn_on",
  "fan.bedroom": "fan.turn_off",
  "fan.office": "fan.turn_on",
  "humidifier.bedroom": { first: "humidifier.toggle", orb: ["humidifier.set_humidity 44", "humidifier.set_humidity 46"] },
  "light.living_room": "light.toggle",
  "lock.back_door": { first: "lock.lock", orb: ["lock.lock"] },
  "lock.garage_side": { first: "lock.lock", orb: ["lock.lock"] },
  "media_player.kitchen": { first: "media_player.media_pause", orb: ["media_player.media_pause"], field: ["media_player.media_next_track"] },
  "media_player.living_room_tv": { first: "media_player.turn_on", orb: ["media_player.turn_on"] },
  "switch.bedroom": { first: "switch.toggle", orb: ["switch.toggle"] },
  "input_boolean.guest_mode": { first: "input_boolean.toggle", orb: ["input_boolean.toggle"] },
  "switch.lamp": { first: "switch.toggle", orb: ["switch.toggle"] },
  "vacuum.downstairs": { first: "vacuum.pause", orb: ["vacuum.pause"], field: ["vacuum.return_to_base"] },
  "vacuum.upstairs": { first: "vacuum.start", orb: ["vacuum.start"] },
  "vacuum.kitchen": { first: "vacuum.start", orb: ["vacuum.start"], field: ["vacuum.return_to_base"] },
  "valve.water_main": { first: "valve.close_valve", orb: ["valve.close_valve"] },
  "valve.garden_beds": "valve.close_valve",
  "valve.greenhouse_drip": "valve.stop_valve",
  "valve.pool_fill": { first: "valve.stop_valve", orb: ["valve.stop_valve", "valve.open_valve"] },
  "valve.cistern": { first: "valve.close_valve", orb: ["valve.close_valve", "valve.open_valve"] },
};

/** What a host may set beside the entity: every hook takes its own of these, and a card the last ones. */
const HOST = {
  name: "Named here", area: "Somewhere", lastSeen: "08:20", icon: "guest", description: "Lets visitors on the Wi-Fi.", outdoor: true,
  warnAbove: 1000, warnBelow: 700, unit: "°F", temperatureUnit: "°F", windSpeedUnit: "mph", pressureUnit: "inHg", deviceClass: "gate",
  exitDelay: 45, entryDelay: 15, openSensors: ["Back door"], triggeredBy: "Back door", access: "password", network: "Guests", latitude: 45.5, longitude: -73.6,
  onTurnOnFor: () => undefined, durations: [7],
};

describe.each(cards)("connected, $skin $name", ({ skin, name }) => {
  const domain = domains[name];
  const Card = component(skin, name, "Ha");
  const connect = async (props: Record<string, unknown>, raw: HassEntities) => {
    const live = renderConnected(<Card {...props} />, raw);
    await act(async () => { await Promise.resolve(); });
    return { ...live, card: () => live.container.querySelector<HTMLElement>(SKINS[skin].root)! };
  };

  it("maps each entity, and sends what its presses say, but nothing that asks first", async () => {
    const raw = await fixtureOf(name);
    const ids = Object.keys(raw).filter((id) => domain.domains.includes(id.split(".")[0]) && !/^(unknown|unavailable)$/.test(raw[id].state));
    expect(ids).toContain(domain.fixtureId);
    for (const id of ids) {
      const live = await connect({ entityId: id }, raw);
      expect(live.card().dataset.state, id).not.toBe("unavailable");
      const read = live.calls.length; // What a hook reads as it mounts: a calendar's events, the weather's forecasts.
      const pressed = buttons(live.card());
      for (const button of pressed) await act(async () => { fireEvent.click(button); });
      const sent = live.calls.slice(read);
      expect(sent.filter(({ data }) => data.entity_id !== id), id).toEqual([]);
      const said = sent.map(({ domain: d, service, data }) => [`${d}.${service}`, ...Object.entries(data).filter(([key]) => key !== "entity_id").map(([, value]) => value)].join(" "));
      const sends = SENDS[id];
      if (sends) expect(said, id).toEqual(typeof sends === "string" ? [sends] : [sends.first, ...(sends[skin] ?? [])]);
      else if (isReading(name)) expect(pressed.map(nameOf), id).toEqual([]);
      else if (isSwitch(name)) expect(said.length, `${id}: each press is sent once`).toBe(pressed.map(nameOf).filter((label) => !ASKS.test(label)).length);
      else expect(said, `${id}: every press asks first, or say in SENDS what each sends`).toEqual([]);
      cleanup();
    }
  });

  it("draws all its hook makes of the host's options: the entity, its history and a control for each action", async () => {
    const raw = await fixtureOf(name);
    const useDomain = (core as unknown as Record<string, (id: string, options: object) => { entity: object; actions?: Record<string, unknown> }>)[`useHa${capital(name)}`];
    const seeds = (await seedsOf(name)).map(([, seed]) => seed);
    const given = Object.fromEntries(["history", "hourly", "daily"].filter((key) => domain.options.includes(key)).map((key) => [key, seeds.find((seed) => seed[key])?.[key]]));
    const props = { ...HOST, ...given, footprint: "compact", defaultOpen: true };
    const Plain = component(skin, name);
    function Whole({ entityId }: { entityId: string }) {
      const { actions, ...live } = useDomain(entityId, props);
      return <Plain {...props} {...live} {...actions} {...(name === "lock" ? { onOpen: undefined, onOpenDoor: actions!.onOpen } : {})} />;
    }
    const apart: string[] = [];
    vi.useFakeTimers({ toFake: ["Date"] }); // Both drawings are of one moment.
    for (const entityId of Object.keys(raw).filter((id) => domain.domains.includes(id.split(".")[0]))) {
      const drawn: string[] = [];
      for (const ui of [<Whole key="whole" entityId={entityId} />, <Card key="live" entityId={entityId} {...props} />]) {
        const { container } = renderConnected(ui, raw);
        await act(async () => { await Promise.resolve(); });
        drawn.push(container.innerHTML.replace(/_r_\w+_/g, "id"));
        cleanup();
      }
      if (drawn[0] !== drawn[1]) apart.push(entityId);
    }
    expect(apart, `Ha${capital(name)}${SKINS[skin].noun} leaves out something useHa${capital(name)} returns`).toEqual([]);
  });

  it("opens its details from its name, and draws a missing entity as unavailable", async () => {
    const raw = await fixtureOf(name);
    const live = await connect({ entityId: domain.fixtureId, ...HOST, defaultOpen: true }, raw);
    expect([...live.card().querySelectorAll("button")].map(nameOf).some((said) => /^Named here( weather)? details$/.test(said)), "its name opens its details").toBe(true);
    let said = live.container.textContent;
    cleanup();
    const missing = await connect({ entityId: `${domain.fixtureId.split(".")[0]}.missing`, ...HOST }, raw);
    expect(missing.card().dataset.state).toBe("unavailable");
    expect(missing.card().textContent).toMatch(/Named here.*Unavailable.*Last seen 08:20/);
    said += missing.container.textContent ?? "";
    // Orb's guest Wi-Fi names its network in the area's place.
    if (domain.options.includes("area") && !(skin === "orb" && name === "guestWifi")) expect(said).toContain(HOST.area);
  });

  it("follows the store when the entity stops responding", async () => {
    const [raw, id] = [await fixtureOf(name), domain.fixtureId];
    const live = await connect({ entityId: id }, raw);
    act(() => live.emit({ ...raw, [id]: { ...raw[id], state: "unavailable" } }));
    await waitFor(() => expect(live.card().dataset.state).toBe("unavailable"));
    expect(controls(live.card()).map(nameOf)).toEqual([]);
  });
});
