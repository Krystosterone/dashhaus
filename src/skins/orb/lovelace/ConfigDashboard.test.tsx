import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HaProvider, createHaStore } from "@dashhaus/core";
import type { HassEntities } from "@dashhaus/core";
import { fakeTransport, renderConnected } from "@dashhaus/core/testing";
import { parseDashboardConfig } from "./config";
import { ConfigDashboard } from "./ConfigDashboard";

const light = (id: string, name: string) => ({ entity_id: id, state: "on", attributes: { friendly_name: name, supported_color_modes: ["onoff"] } });
const raw: HassEntities = { "light.a": light("light.a", "Desk"), "light.b": light("light.b", "Pendant") };

function draw(yaml: Record<string, unknown>, entities: HassEntities = raw) {
  const config = parseDashboardConfig(yaml);
  return renderConnected(
    <ConfigDashboard config={{ ...config, rows: config.rows ?? [] }} panels={{ "baby-view": { url_path: "baby-view", title: "Baby View" } }} now={new Date(2026, 9, 17, 11, 54)} />,
    entities,
  );
}

const nav = () => screen.queryByRole("navigation", { name: "Dashboard" });
const rows = [{ title: "Quick actions", cards: ["light.a"] }, { title: "Home status", cards: ["light.b"] }];

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { history.replaceState(null, "", "/"); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("ConfigDashboard nav", () => {
  it("lists the titled rows by default, and jumps to one", async () => {
    draw({ rows });
    const bar = nav()!;
    expect(within(bar).getAllByRole("button").map((b) => b.textContent)).toEqual(["Quick actions", "Home status"]);

    fireEvent.click(within(bar).getByRole("button", { name: "Home status" }));
    expect(document.querySelector("[data-section-id=section-home-status]")!.scrollIntoView).toHaveBeenCalled();
    expect(within(bar).getByRole("button", { name: "Home status" }).getAttribute("aria-current")).toBe("location");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
  });

  it("sends each of two same-titled rows' pills to its own row", async () => {
    draw({ rows: [{ title: "Nursery", cards: ["light.a"] }, { title: "Status", cards: ["light.b"] }, { title: "Nursery", cards: ["light.b"] }] });
    const pills = within(nav()!).getAllByRole("button", { name: "Nursery" });
    expect(pills).toHaveLength(2);
    fireEvent.click(pills[1]);
    // One mock on the prototype: which element it scrolled is the call's `this`.
    const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock.contexts;
    expect(scrolled).toEqual([document.querySelector("[data-section-id=section-nursery-2]")]);
    expect(pills[1].getAttribute("aria-current")).toBe("location");
    expect(pills[0].hasAttribute("aria-current")).toBe(false);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
  });

  it("opens the card's own pages, keeps them in the URL, and follows back", async () => {
    draw({ title: "Home", rows, pages: [{ id: "living", title: "Living room", rows: [{ title: "Lights", cards: ["light.b"] }] }] });
    const bar = nav()!;
    expect(within(bar).getAllByRole("button").map((b) => b.textContent)).toEqual(["Home", "Living room"]);

    fireEvent.click(within(bar).getByRole("button", { name: "Living room" }));
    expect(screen.getByRole("heading", { level: 1, name: "Living room" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Lights" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Quick actions" })).toBeNull();
    expect(location.hash).toBe("#page=living");
    expect(within(bar).getByRole("button", { name: "Living room" }).getAttribute("aria-current")).toBe("page");

    act(() => {
      history.replaceState(null, "", "/");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Quick actions" })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
  });

  it("returns to the main page for a row picked from another page", async () => {
    history.replaceState(null, "", "/#page=living");
    draw({ rows, pages: [{ id: "living", title: "Living room", rows: [{ title: "Lights", cards: ["light.b"] }] }], nav: [{ page: "living" }, { section: "Home status" }] });
    fireEvent.click(within(nav()!).getByRole("button", { name: "Home status" }));
    expect(location.hash).toBe("");
    await waitFor(() => expect(document.querySelector("[data-section-id=section-home-status]")?.scrollIntoView).toHaveBeenCalled());
  });

  it("leaves for another dashboard through Home Assistant's router, named from its panels", () => {
    draw({ rows, nav: [{ section: "Quick actions" }, { navigate: "/baby-view/0" }] });
    const heard = vi.fn();
    addEventListener("location-changed", heard);
    const leave = within(nav()!).getByRole("button", { name: "Baby View, another dashboard" });
    fireEvent.click(leave);
    removeEventListener("location-changed", heard);
    expect(location.pathname).toBe("/baby-view/0");
    expect(heard).toHaveBeenCalledOnce();
  });

  it("has no nav when told so, on a wall panel by default, or with one place to go", async () => {
    const cases = [{ rows, nav: false }, { rows, viewing: "far" }, { rows: [rows[0]] }];
    for (const yaml of cases) {
      const view = draw(yaml);
      expect(nav()).toBeNull();
      await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
      view.unmount();
    }
    draw({ rows, viewing: "far", nav: [{ section: "Quick actions" }, { section: "Home status" }] });
    expect(nav()).not.toBeNull();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
  });
});

describe("ConfigDashboard layout", () => {
  const cellOf = (name: string) => screen.getByRole("heading", { name }).closest(".dash-place") as HTMLElement;

  it("places each card on the row's unit grid where the YAML puts it, in YAML order", async () => {
    draw({ rows: [{ title: "Glance", columns: 3, align: "bottom", cards: [
      { entity: "light.a", column: 1, width: 2, footprint: "featured" },
      { entity: "light.b", column: 3 },
    ] }] });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
    const grid = document.querySelector(".dash-row") as HTMLElement;
    expect(grid.dataset.tracks).toBe("3");
    expect(grid.style.gridTemplateColumns).toBe("repeat(3, minmax(0px, 1fr))");
    // The featured hero is four units; the standard card beside it two, moved down to the row's bottom.
    expect([cellOf("Desk").style.gridColumn, cellOf("Desk").style.gridRow]).toEqual(["1 / span 2", "1 / span 4"]);
    expect([cellOf("Pendant").style.gridColumn, cellOf("Pendant").style.gridRow]).toEqual(["3 / span 1", "3 / span 2"]);
    expect([...grid.children].map((cell) => cell.querySelector("h3")?.textContent)).toEqual(["Desk", "Pendant"]);
  });

  it("names devices that repeat the column heading and preserves chosen names", async () => {
    draw({ rows: [{ columns: 2, flow: "dense", cards: [
      { entity: "switch.a", column: 1, area: "Bedroom", footprint: "compact" },
      { entity: "light.a", column: 1, area: "Bedroom", footprint: "compact" },
      { entity: "valve.a", column: 1, area: "Bedroom", footprint: "compact" },
      { entity: "light.b", column: 2, area: "Kitchen", name: "Kitchen", footprint: "compact" },
      { entity: "light.c", column: 2, area: "Kitchen", footprint: "compact" },
    ] }] }, {
      "switch.a": { entity_id: "switch.a", state: "on", attributes: { friendly_name: "Bedroom" } },
      "valve.a": { entity_id: "valve.a", state: "open", attributes: { friendly_name: "Bedroom", supported_features: 3 } },
      "light.a": light("light.a", "bedroom"), "light.b": light("light.b", "Kitchen"), "light.c": light("light.c", "Pendant"),
    });
    await screen.findByRole("heading", { name: "Switch" });
    expect([...document.querySelectorAll(".dash-col h3")].map((h) => h.textContent)).toEqual(["Switch", "Light", "Valve", "Kitchen", "Pendant"]);
  });

  it("keeps a hand-written mixed column unnamed", async () => {
    draw({ rows: [{ columns: 3, flow: "dense", cards: [
      { entity: "light.a", column: 1, area: "Office", footprint: "compact" },
      { entity: "light.b", column: 2, area: "Kitchen", footprint: "compact" },
      { entity: "light.c", column: 3, area: "Hall", footprint: "compact" },
      { entity: "light.d", column: 3, footprint: "compact" },
    ] }] });
    await screen.findByRole("heading", { name: "Desk" });
    expect([...document.querySelectorAll(".dash-col > h2")].map((h) => h.textContent)).toEqual(["Office", "Kitchen"]);
    expect(screen.queryByRole("region", { name: "House" })).toBeNull();
  });

  it("draws plain cards as one untitled grid, with no heading", async () => {
    draw({ cards: ["light.a", "light.b"] });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Desk" })).toBeTruthy());
    expect(document.querySelectorAll(".dash-row")).toHaveLength(1);
    expect(document.querySelector(".dash-sec")).toBeNull();
    expect(nav()).toBeNull();
  });
});

describe("ConfigDashboard quiet", () => {
  const speaker: HassEntities = {
    "media_player.kitchen": {
      entity_id: "media_player.kitchen", state: "playing", last_changed: "2026-10-17T11:40:00+00:00", last_updated: "2026-10-17T11:53:30+00:00",
      attributes: { friendly_name: "Kitchen speaker", media_title: "Sunday Morning", media_duration: 245, media_position: 83, media_position_updated_at: "2026-10-17T11:53:30+00:00", supported_features: 18877 },
    },
  } as HassEntities;
  const card = { cards: [{ entity: "media_player.kitchen", footprint: "featured" }] };

  it("draws a featured media player's progress line and clock, which run on by themselves", async () => {
    draw(card, speaker);
    await waitFor(() => expect(screen.getByText("Sunday Morning", { selector: ".mp-title" })).toBeTruthy());
    expect(document.querySelector(".mp-prog")).not.toBeNull();
  });

  it("draws no progress line or clock on a media player under the dashboard's quiet", async () => {
    draw({ ...card, quiet: true }, speaker);
    await waitFor(() => expect(screen.getByText("Sunday Morning", { selector: ".mp-title" })).toBeTruthy());
    expect(document.querySelector(".mp-prog")).toBeNull();
  });

  it.each([[false, 2], [true, 1]])("refreshes a camera's still every 10 seconds, and under quiet (%s) on no timer", async (quiet, stills) => {
    vi.useFakeTimers();
    const asked = vi.fn();
    vi.stubGlobal("Image", class { set src(url: string) { if (url) asked(url); } decode() { return Promise.resolve(); } });
    draw({ cards: ["camera.door"], quiet }, { "camera.door": { entity_id: "camera.door", state: "idle", attributes: { friendly_name: "Door", entity_picture: "/api/camera_proxy/camera.door?token=t" } } });
    await act(() => vi.advanceTimersByTimeAsync(9_900));
    expect(asked).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(asked).toHaveBeenCalledTimes(stills);
  });
});

describe("ConfigDashboard hour_cycle", () => {
  const changed = new Date(new Date().setHours(0, 5, 0, 0)).toISOString();
  const door = { "lock.front": { entity_id: "lock.front", state: "locked", last_changed: changed, last_updated: changed, attributes: { friendly_name: "Front door" } } } as HassEntities;

  it.each([["h12", "12:05\u00a0AM", "11:54AM"], ["h23", "00:05", "11:54"]] as const)("says every card's times and the header's clock on the YAML's %s", async (cycle, said, clock) => {
    draw({ title: "Home", header: { right: "time" }, cards: ["lock.front"], hour_cycle: cycle }, door);
    expect(document.querySelector(".hh-time")?.textContent).toBe(clock);
    await waitFor(() => expect(document.querySelector(".hd-area")?.textContent).toContain(said));
  });
});

describe("ConfigDashboard header", () => {
  const pages = [{ id: "living", title: "Living room", cards: ["light.b"] }];
  const h1 = (name: string) => screen.getByRole("heading", { level: 1, name });

  it("leaves out the title, on every page, and keeps its name for a screen reader and the nav", () => {
    draw({ title: "Upstairs", header: { left: "time" }, rows, pages });
    expect(document.querySelector(".hh-title, .hh-sub")).toBeNull();
    expect(h1("Upstairs").className).toBe("hd-sr");
    fireEvent.click(within(nav()!).getByRole("button", { name: "Living room" }));
    expect(h1("Living room").className).toBe("hd-sr");
  });

  it("leaves out the subtitle and the date, on every page", () => {
    draw({ title: "Upstairs", subtitle: "Everyone home", header: { left: "title" }, rows, pages });
    expect(h1("Upstairs").className).toBe("hh-title");
    expect(document.querySelector(".hh-sub")).toBeNull();
    fireEvent.click(within(nav()!).getByRole("button", { name: "Living room" }));
    expect(document.querySelector(".hh-sub")).toBeNull();
  });

  it("draws no header with `header: false`, and only the clock when that is all it lists", () => {
    const { unmount } = draw({ title: "Upstairs", header: false, rows });
    expect(document.querySelector(".hh")).toBeNull();
    expect(h1("Upstairs")).toBeTruthy();
    unmount();
    draw({ header: { right: "time" }, rows });
    expect(document.querySelector(".hh .hh-time")).not.toBeNull();
  });
});

describe("ConfigDashboard header parts", () => {
  // The camera's details follow its button in the header; they are not a part of the row.
  const order = () => [...document.querySelectorAll(".hh > [class^='hh-']")].map((part) => part.className.slice(3));
  const page = { title: "Nursery", shortcut: "camera.nursery", rows, pages: [{ id: "living", title: "Living room", cards: ["light.b"] }] };

  it.each([
    [undefined, ["t", "slack", "shortcut"]],
    [{ left: ["title", "subtitle"], right: ["time", "shortcut"] }, ["t", "slack", "time", "shortcut"]],
    [{ left: "time", right: "shortcut" }, ["time", "slack", "shortcut"]],
    [{ left: ["time", "title"], right: "shortcut" }, ["time", "t", "slack", "shortcut"]],
    [{ right: ["shortcut", "title"] }, ["slack", "shortcut", "t"]],
    [{ left: "title" }, ["t", "slack"]],
  ])("draws %j in that order, and the page's name once", (header, parts) => {
    draw({ ...page, header });
    expect(order()).toEqual(parts);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Nursery"]);
  });

  it("stacks a title and a subtitle listed together, in their order, and keeps them apart otherwise", () => {
    const blocks = (header: unknown) => {
      const view = draw({ ...page, subtitle: "Asleep", header });
      const words = [...document.querySelectorAll(".hh-t")].map((block) => [...block.children].map((word) => word.textContent));
      view.unmount();
      return words;
    };
    expect(blocks(undefined)).toEqual([["Nursery", "Asleep"]]);
    expect(blocks({ left: ["subtitle", "title"] })).toEqual([["Asleep", "Nursery"]]);
    expect(blocks({ left: "title", right: ["subtitle", "shortcut"] })).toEqual([["Nursery"], ["Asleep"]]);
    expect(blocks({ left: ["title", "time", "subtitle"] })).toEqual([["Nursery"], ["Asleep"]]);
    expect(blocks({ left: "subtitle" })).toEqual([["Asleep"]]);
  });

  it("keeps the arrangement on every page, less a shortcut the page doesn't name", () => {
    draw({ ...page, header: { left: "time", right: ["title", "shortcut"] } });
    fireEvent.click(within(nav()!).getByRole("button", { name: "Living room" }));
    expect(order()).toEqual(["time", "slack", "t"]);
  });
});

describe("ConfigDashboard sensors listed on their own", () => {
  const sensors: HassEntities = {
    "sensor.office_co2": { entity_id: "sensor.office_co2", state: "812", attributes: { friendly_name: "Office air", device_class: "carbon_dioxide", unit_of_measurement: "ppm", state_class: "measurement" } },
    "sensor.office_temperature": { entity_id: "sensor.office_temperature", state: "21.4", attributes: { friendly_name: "Office", device_class: "temperature", unit_of_measurement: "\u00b0C", state_class: "measurement" } },
  };
  const cardOf = (name: string) => screen.getByRole("heading", { name }).closest(".hd") as HTMLElement;

  it("draws a CO\u2082 sensor listed on its own as the numeric card, and a temperature as the room sensor", async () => {
    draw({ cards: ["sensor.office_co2", "sensor.office_temperature"] }, sensors);
    await waitFor(() => expect(cardOf("Office air").classList.contains("nm")).toBe(true));
    expect(cardOf("Office").classList.contains("sw")).toBe(true);
  });

  it("keeps the room sensor where card: sensor says so, and numeric where card: numeric does", async () => {
    draw({ cards: [{ entity: "sensor.office_co2", card: "sensor" }, { entity: "sensor.office_temperature", card: "numeric" }] }, sensors);
    await waitFor(() => expect(cardOf("Office air").classList.contains("sw")).toBe(true));
    expect(cardOf("Office").classList.contains("nm")).toBe(true);
  });
});

describe("ConfigDashboard area", () => {
  const areasOf = (yaml: Record<string, unknown>) => {
    draw(yaml);
    return waitFor(() => {
      const cards = [...document.querySelectorAll(".hd")];
      expect(cards.length).toBeGreaterThan(0);
      return cards.map((card) => card.textContent!.includes("Nursery"));
    });
  };
  const desk = { entity: "light.a", area: "Nursery" };

  it("leaves the page's room off its cards, whatever its rows are titled", async () => {
    expect(await areasOf({ rows: [{ title: "Bedtime", cards: [desk] }], nav: false })).toEqual([true]);
    document.body.replaceChildren();
    expect(await areasOf({ area: "Nursery", rows: [{ title: "Bedtime", cards: [desk] }, { cards: [desk] }], nav: false })).toEqual([false, false]);
    document.body.replaceChildren();
    expect(await areasOf({ area: "nursery", cards: [desk], nav: false })).toEqual([false]);
  });

  it("follows a row's own area before the page's, and keeps another room's name", async () => {
    expect(await areasOf({ area: "Office", rows: [{ area: "Nursery", cards: [desk] }, { cards: [desk] }], nav: false })).toEqual([false, true]);
  });
});

describe("ConfigDashboard card colours", () => {
  const card = (name: string, within: ParentNode = document) => [...within.querySelectorAll("article.hd")].find((el) => el.querySelector("h2, h3")?.textContent?.startsWith(name))!;

  it("colours the card that names one, its sheet with it, and leaves the rest to the accent", async () => {
    draw({ cards: [{ entity: "light.a", color: "lilac" }, "light.b"] });
    await waitFor(() => expect(card("Desk")).toBeTruthy());
    expect(card("Desk").getAttribute("data-color")).toBe("lilac");
    expect(card("Pendant").hasAttribute("data-color")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Desk details" }));
    expect((await screen.findByRole("dialog")).querySelector("article.hd--sheet")!.getAttribute("data-color")).toBe("lilac");
  });

  it("keeps a bundle's footprint on a coloured member, and the lead's colour off the members in its sheet", async () => {
    draw({ cards: [{ bundle: "lead", cards: [{ entity: "light.a", color: "pink" }, "light.b"] }, { bundle: "joined", cards: [{ entity: "light.a", name: "First", color: "sage" }, { entity: "light.b", name: "Second" }] }] });
    await waitFor(() => expect(card("Desk")).toBeTruthy());
    expect(card("First").classList.contains("hd--compact")).toBe(true);
    expect(card("First").getAttribute("data-color")).toBe("sage");
    fireEvent.click(screen.getByRole("button", { name: "Desk details" }));
    const sheet = await screen.findByRole("dialog");
    expect(card("Desk", sheet).getAttribute("data-color")).toBe("pink");
    expect(card("Pendant", sheet).hasAttribute("data-color")).toBe(false);
  });
});

describe("ConfigDashboard shortcut", () => {
  const camera = (id: string, name: string, state = "idle") => ({ entity_id: id, state, attributes: { friendly_name: name, entity_picture: `/api/camera_proxy/${id}?token=demo` } });
  const house: HassEntities = { ...raw, "camera.nursery": camera("camera.nursery", "Nursery"), "camera.living_room": camera("camera.living_room", "Living room") };
  const yaml = {
    title: "Nursery",
    shortcut: "camera.nursery",
    rows,
    pages: [
      { id: "living", title: "Living room", shortcut: { entity: "camera.living_room", name: "Living room camera" }, cards: ["light.b"] },
      { id: "office", title: "Office", cards: ["light.b"] },
    ],
  };
  const button = () => document.querySelector<HTMLButtonElement>(".hh-shortcut");
  const go = (name: string) => fireEvent.click(within(nav()!).getByRole("button", { name }));

  it("keeps the clock at its end across pages, and draws no empty heading for a blank title", () => {
    draw({ ...yaml, title: "", subtitle: "", header: { left: ["time", "title", "subtitle"], right: "shortcut" } }, house);
    const clock = () => document.querySelector(".hh > .hh-time:first-child time");
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(clock()?.textContent).toBe("11:54");
    expect(button()).not.toBeNull();
    go("Office");
    expect(screen.getByRole("heading", { level: 1, name: "Office" })).toBeTruthy();
    expect(clock()?.textContent).toBe("11:54");
    expect(button()).toBeNull();
  });

  it("draws each page's own camera in its header, and none on a page that names none", async () => {
    draw(yaml, house);
    expect(await screen.findByRole("button", { name: "Nursery: Idle. Open details" })).toBe(button());
    go("Living room");
    expect(button()!.getAttribute("aria-label")).toBe("Living room camera: Idle. Open details");
    go("Office");
    expect(button()).toBeNull();
  });

  it("opens the host's own dialog in one tap, and no sheet of Orb's", async () => {
    const moreInfo = vi.fn();
    const config = parseDashboardConfig(yaml);
    render(<HaProvider store={createHaStore(fakeTransport(house).transport)} moreInfo={moreInfo}><ConfigDashboard config={{ ...config, rows: config.rows! }} /></HaProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Nursery: Idle. Open live view" }));
    expect(moreInfo.mock.calls).toEqual([["camera.nursery"]]);
    expect(screen.queryByRole("dialog", { name: "Nursery details" })).toBeNull();
  });

  it("opens the camera's details where the host has no dialog, with a still only where the dashboard draws them", async () => {
    for (const stills of [true, false]) {
      const view = draw({ ...yaml, stills }, house);
      const opener = await screen.findByRole("button", { name: "Nursery: Idle. Open details" });
      expect(document.querySelector(".hd-pic")).toBeNull();
      fireEvent.click(opener);
      const sheet = screen.getByRole("dialog", { name: "Nursery details" });
      expect(!!sheet.querySelector(".hd-pic")).toBe(stills);
      view.unmount();
    }
  });

  it("keeps the button, alone in the header, with the title left out", async () => {
    draw({ ...yaml, header: { right: "shortcut" } }, house);
    expect(await screen.findByRole("button", { name: "Nursery: Idle. Open details" })).toBe(button());
    expect(document.querySelector(".hh-title, .hh-sub")).toBeNull();
    go("Office");
    expect(document.querySelector(".hh")).toBeNull();
  });

  it("keeps the same button, focused and pressable, while its camera is unavailable or missing", async () => {
    const { emitEntity } = draw(yaml, house);
    const opener = await screen.findByRole("button", { name: "Nursery: Idle. Open details" });
    opener.focus();
    act(() => emitEntity("camera.nursery", { state: "unavailable" }));
    expect(button()).toBe(opener);
    expect(document.activeElement).toBe(opener);
    expect(opener.getAttribute("aria-label")).toBe("Nursery: Unavailable. Open details");
    expect(opener.dataset.state).toBe("unavailable");
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Nursery details" })).toBeTruthy();
  });
});
