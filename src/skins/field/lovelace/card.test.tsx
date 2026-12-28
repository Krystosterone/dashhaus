import { act } from "react";
// The card renders through its own React root, outside testing-library; tell React this is a test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Connection } from "@dashhaus/core/websocket";
import type { HaTransport, HassEntities } from "@dashhaus/core";

const entities: HassEntities = {
  "light.kitchen": { entity_id: "light.kitchen", state: "on", attributes: { friendly_name: "Kitchen", supported_color_modes: ["onoff"] } },
  "light.desk": { entity_id: "light.desk", state: "off", attributes: { friendly_name: "Desk", supported_color_modes: ["brightness"] } },
  "climate.living_room": { entity_id: "climate.living_room", state: "heat", attributes: { friendly_name: "Thermostat", hvac_modes: ["off", "heat"], current_temperature: 20.4, temperature: 21.5 } },
  "sensor.office_temperature": { entity_id: "sensor.office_temperature", state: "21.2", attributes: { friendly_name: "Office air", device_class: "temperature", unit_of_measurement: "°C" } },
  "sensor.office_power": { entity_id: "sensor.office_power", state: "84", attributes: { friendly_name: "Office power", device_class: "power" } },
  "light.hidden": { entity_id: "light.hidden", state: "off", attributes: { friendly_name: "Hidden" } },
  "input_text.note": { entity_id: "input_text.note", state: "", attributes: { friendly_name: "Note" } },
};

const adapter = vi.hoisted(() => ({ createHomeAssistantTransport: vi.fn() }));
vi.mock("@dashhaus/core/websocket", () => adapter);
adapter.createHomeAssistantTransport.mockImplementation((): HaTransport => ({
  subscribeEntities(listener) {
    queueMicrotask(() => listener(entities));
    return () => undefined;
  },
  callService: async () => undefined,
}));

const { createFieldCard } = await import("./card");
const { DashboardConfigError } = await import("@dashhaus/core/lovelace");

customElements.define("dashhaus-field-test", createFieldCard(":root { --fd-press: 120ms; } :root[data-fd-finish=\"black\"] { --fd-page: #111; }"));
type Card = HTMLElement & { setConfig(raw: unknown): void; hass: unknown };
const Element = customElements.get("dashhaus-field-test") as unknown as { new (): Card; getStubConfig(): Record<string, unknown> };

const connection = {} as Connection;
const hass = (darkMode = false) => ({
  connection,
  states: entities,
  themes: { darkMode },
  entities: {
    "light.kitchen": { device_id: "lamp" },
    "light.desk": { area_id: "office" },
    "climate.living_room": { area_id: "living" },
    "sensor.office_temperature": { area_id: "office" },
    "light.hidden": { hidden: true },
  },
  devices: { lamp: { area_id: "kitchen" } },
  areas: { kitchen: { name: "Kitchen" }, living: { name: "Living room" }, office: { name: "Office" } },
});

async function mount(config: Record<string, unknown>, darkMode = false) {
  const card = document.createElement("dashhaus-field-test") as Card;
  card.setConfig(config);
  card.hass = hass(darkMode);
  await act(async () => {
    document.body.append(card);
    await Promise.resolve();
  });
  return card;
}

const names = (card: Card) => [...card.shadowRoot!.querySelectorAll(".fd-module .fd-open-t")].map((n) => n.textContent);
const legends = (card: Card) => [...card.shadowRoot!.querySelectorAll(".fd-dash-area > .fd-legend")].map((n) => n.textContent);

// jsdom doesn't scroll; the nav's jumps are checked by what they ask to scroll.
beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); });

afterEach(async () => {
  await act(async () => document.body.replaceChildren());
  history.replaceState(null, "", location.pathname);
  adapter.createHomeAssistantTransport.mockClear();
  document.head.querySelectorAll("link").forEach((l) => l.remove());
});

describe("dashhaus-field card", () => {
  it("draws every visible light, climate entity and room sensor by area, scopes the skin's tokens to the host, and links its font", async () => {
    const card = await mount({ title: "Home" });
    const shadow = card.shadowRoot!;
    expect(shadow.querySelector("style")?.textContent).toContain(":host { --fd-press: 120ms; }");
    expect(shadow.querySelector(".fd-hh-title")?.textContent).toBe("Home");
    expect(shadow.querySelector(".fd-hh-clock")).toBeNull();
    expect(legends(card)).toEqual(["Kitchen", "Living room", "Office"]);
    expect(names(card)).toEqual(["Kitchen", "Thermostat", "Desk", "Office air"]);
    expect(document.head.querySelector("link[href*='family=Archivo']")).not.toBeNull();
  });

  it("draws a clock in the header with show_time, on the hour cycle asked for, its period with it on 12 hours", async () => {
    for (const [hour_cycle, said] of [["h23", /^\d{2}:\d{2}$/], ["h12", /^\d{1,2}:\d{2}\s?[AP]M$/]] as const) {
      const card = await mount({ title: "Home", show_time: true, hour_cycle });
      expect(card.shadowRoot!.querySelector(".fd-hh-clock")?.textContent).toMatch(said);
    }
  });

  it("leaves the title, the date or both out of the header, keeping the page's name for a screen reader", async () => {
    const parts = async (config: Record<string, unknown>) => {
      const shadow = (await mount({ title: "Home", ...config })).shadowRoot!;
      expect(shadow.querySelector("h1")?.textContent).toBe("Home");
      return [".fd-hh", ".fd-hh-title", ".fd-hh-sub", ".fd-hh-clock"].filter((part) => shadow.querySelector(part));
    };
    expect(await parts({ show_title: false })).toEqual([".fd-hh", ".fd-hh-sub"]);
    expect(await parts({ show_subtitle: false })).toEqual([".fd-hh", ".fd-hh-title"]);
    expect(await parts({ show_title: false, show_subtitle: false })).toEqual([]);
    expect(await parts({ show_title: false, show_subtitle: false, show_time: true })).toEqual([".fd-hh", ".fd-hh-clock"]);
  });

  it("draws only the configured cards when given, in YAML order, omitting an area that repeats the name", async () => {
    const card = await mount({ cards: [{ entity: "light.desk", name: "Desk lamp", area: "Study" }, "light.kitchen"] });
    expect(names(card)).toEqual(["Desk lamp", "Kitchen"]);
    expect(legends(card)).toEqual([]);
    expect([...card.shadowRoot!.querySelectorAll(".fd-area")].map((a) => a.textContent)).toEqual(["Study"]);
  });

  it("follows Home Assistant's dark mode with the black finish by default, or takes a fixed one", async () => {
    expect((await mount({}, true)).getAttribute("data-fd-finish")).toBe("black");
    expect((await mount({}, false)).getAttribute("data-fd-finish")).toBe("alloy");
    expect((await mount({ finish: "auto" }, true)).hasAttribute("data-fd-finish")).toBe(false);
  });

  it("keeps one store per connection as hass updates", async () => {
    const card = await mount({});
    card.hass = hass();
    card.hass = hass();
    expect(adapter.createHomeAssistantTransport).toHaveBeenCalledTimes(1);
  });

  it("throws every config problem for the YAML editor to show", () => {
    const card = document.createElement("dashhaus-field-test") as Card;
    expect(() => card.setConfig({ cards: [{ entity: "light.a", footprnt: "compact" }] })).toThrow('did you mean "footprint"?');
    expect(() => card.setConfig({ cards: ["input_number.note"] })).toThrow(DashboardConfigError);
    expect(() => card.setConfig({ cards: ["input_number.note"] })).toThrow(/input_number\.note must be a light\.\* or .* entity/);
  });

  it("lays out its own rows, a note at a legend's end, places each module, and docks a nav to them", async () => {
    const card = await mount({
      title: "Home",
      subtitle: "Everyone home",
      rows: [
        { title: "Quick", note: "Pressed most", columns: 3, cards: ["light.kitchen", { entity: "light.desk", width: 2 }] },
        { title: "Comfort", columns: 2, cards: [{ entity: "climate.living_room", column: 2 }] },
        { title: "Air", columns: 2, cards: [{ entity: "sensor.office_temperature", column: 1 }, { entity: "light.kitchen", column: 2, footprint: "compact" }] },
      ],
    });
    const shadow = card.shadowRoot!;
    expect(shadow.querySelector(".fd-hh-sub")?.textContent).toBe("Everyone home");
    expect(legends(card)).toEqual(["QuickPressed most", "Comfort", "Air"]);
    expect([...shadow.querySelectorAll("[data-section-id]")].map((s) => s.id)).toEqual(["section-quick", "section-comfort", "section-air"]);
    const desk = shadow.querySelectorAll<HTMLElement>(".fd-dash-place")[1];
    expect(desk.querySelector(".fd-open-t")?.textContent).toBe("Desk");
    expect(desk.style.gridColumn).toBe("2 / span 2");
    expect(shadow.querySelectorAll<HTMLElement>(".fd-dash-grid")[1].querySelector<HTMLElement>(".fd-dash-place")?.style.gridColumn).toBe("2 / span 1");
    // Mixed footprints stack by column, each stack in its own track.
    expect([...shadow.querySelectorAll<HTMLElement>(".fd-dash-stack")].map((stack) => stack.style.gridColumn)).toEqual(["1", "2"]);
    // The plate names the module's own area, from the registries, whatever its row is called.
    expect(desk.querySelector(".fd-area")?.textContent).toBe("Office");
    const keys = [...shadow.querySelectorAll<HTMLButtonElement>(".fd-nav-key")];
    expect(keys.map((k) => k.textContent)).toEqual(["Quick", "Comfort", "Air"]);
    await act(async () => keys[2].click());
    expect(shadow.querySelector("#section-air")!.scrollIntoView).toHaveBeenCalled();
    expect(keys[2].getAttribute("aria-current")).toBe("location");
  });

  it("lays the house out one column per area with layout: wall, each under its legend, and no nav when far", async () => {
    const card = await mount({ layout: "wall", viewing: "far" });
    const shadow = card.shadowRoot!;
    const stacks = [...shadow.querySelectorAll<HTMLElement>(".fd-dash-stack")];
    expect(stacks.map((stack) => stack.getAttribute("aria-label"))).toEqual(["Kitchen", "Living room", "Office"]);
    expect(stacks.map((stack) => stack.style.gridColumn)).toEqual(["1", "2", "3"]);
    expect([...shadow.querySelectorAll(".fd-dash-stack h2")].map((h) => h.textContent)).toEqual(["Kitchen", "Living room", "Office"]);
    // Under its column's legend a plate doesn't print the area again; the office's air leads, read whole, its desk light a row under it.
    expect([...stacks[2].querySelectorAll(".fd-module")].map((module) => [module.getAttribute("data-footprint"), module.querySelector(".fd-area")?.textContent])).toEqual([["standard", undefined], ["compact", undefined]]);
    expect(shadow.querySelector(".fd-nav")).toBeNull();
  });

  it("keeps a footprint the YAML sets for every module on the wall", async () => {
    const card = await mount({ layout: "wall", footprint: "compact" });
    const modules = [...card.shadowRoot!.querySelectorAll(".fd-dash-stack .fd-module")];
    expect(modules.length).toBeGreaterThan(3);
    expect(new Set(modules.map((module) => module.getAttribute("data-footprint")))).toEqual(new Set(["compact"]));
  });

  it("follows a footprint edited into or out of a live wall's YAML", async () => {
    const card = await mount({ layout: "wall" });
    const footprints = () => new Set([...card.shadowRoot!.querySelectorAll(".fd-dash-stack .fd-module")].map((module) => module.getAttribute("data-footprint")));
    expect(footprints()).toEqual(new Set(["standard", "compact"]));
    await act(async () => card.setConfig({ layout: "wall", footprint: "compact" }));
    expect(footprints()).toEqual(new Set(["compact"]));
    await act(async () => card.setConfig({ layout: "wall" }));
    expect(footprints()).toEqual(new Set(["standard", "compact"]));
  });

  it("lists the areas in the automatic layout's nav, and draws none with nav: false", async () => {
    const auto = await mount({});
    expect([...auto.shadowRoot!.querySelectorAll(".fd-nav-key")].map((k) => k.textContent)).toEqual(["Kitchen", "Living room", "Office"]);
    const off = await mount({ nav: false });
    expect(off.shadowRoot!.querySelector(".fd-nav")).toBeNull();
  });

  it("opens a page of its own from the nav, its title heading the page", async () => {
    const card = await mount({
      title: "Home",
      cards: ["light.kitchen"],
      pages: [{ id: "office", title: "Office", rows: [{ title: "Desk", cards: ["light.desk", "sensor.office_temperature"] }] }],
    });
    const shadow = card.shadowRoot!;
    const keys = () => [...shadow.querySelectorAll<HTMLButtonElement>(".fd-nav-key")];
    expect(keys().map((k) => [k.textContent, k.getAttribute("aria-current")])).toEqual([["Home", "page"], ["Office", null]]);
    await act(async () => keys()[1].click());
    expect(shadow.querySelector(".fd-hh-title")?.textContent).toBe("Office");
    expect(names(card)).toEqual(["Desk", "Office air"]);
    expect(location.hash).toBe("#page=office");
    await act(async () => keys()[0].click());
    expect(names(card)).toEqual(["Kitchen"]);
  });

  it("sets a wall panel for distance, with no nav unless its YAML lists one", async () => {
    const far = await mount({ viewing: "far" });
    expect(far.shadowRoot!.querySelector(".fd-dash")?.getAttribute("data-viewing")).toBe("far");
    expect(far.shadowRoot!.querySelector(".fd-nav")).toBeNull();
    const listed = await mount({ viewing: "far", nav: [{ section: "Kitchen" }, { section: "Office" }] });
    expect([...listed.shadowRoot!.querySelectorAll(".fd-nav-key")].map((k) => k.textContent)).toEqual(["Kitchen", "Office"]);
  });

  it("reads temperatures in the unit asked for", async () => {
    const card = await mount({ cards: [{ entity: "climate.living_room", unit: "°F" }] });
    expect(card.shadowRoot!.querySelector(".fd-read")?.textContent).toContain("°F");
  });

  it("adds the house's energy under Energy, last, when Home Assistant's energy preferences land, and never asks for a page laid out by hand", async () => {
    let answer!: (value: unknown) => void;
    const sendMessagePromise = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
    const withEnergy = { ...hass(), connection: { sendMessagePromise } as unknown as Connection };
    const untouched = vi.fn(async () => undefined);
    const laidOut = document.createElement("dashhaus-field-test") as Card;
    laidOut.setConfig({ cards: ["light.desk"] });
    laidOut.hass = { ...hass(), connection: { sendMessagePromise: untouched } as unknown as Connection };
    const card = document.createElement("dashhaus-field-test") as Card;
    card.setConfig({});
    card.hass = withEnergy;
    await act(async () => {
      document.body.append(laidOut, card);
      await Promise.resolve();
    });
    expect(sendMessagePromise).toHaveBeenCalledTimes(1);
    expect(legends(card)).toEqual(["Kitchen", "Living room", "Office"]);
    await act(async () => {
      answer({ energy_sources: [{ type: "grid", stat_rate: "sensor.office_power" }] });
      await Promise.resolve();
    });
    expect(legends(card)).toEqual(["Kitchen", "Living room", "Office", "Energy"]);
    expect(names(card).at(-1)).toBe("Office power");
    expect([...card.shadowRoot!.querySelectorAll(".fd-nav-key")].map((k) => k.textContent)).toEqual(["Kitchen", "Living room", "Office", "Energy"]);
    expect(names(laidOut)).toEqual(["Desk"]);
    expect(untouched).not.toHaveBeenCalled();
  });

  it("pre-fills the card picker in automatic mode", () => {
    expect(Element.getStubConfig()).toEqual({ type: "custom:dashhaus-field" });
  });
});
