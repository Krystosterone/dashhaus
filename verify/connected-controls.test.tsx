/**
 * When a connected control sends, the same in both skins: a slid or stepped control sends once it is let go, one value
 * per press, holds where it was put until Home Assistant answers, and goes back when Home Assistant refuses. What each
 * card's first presses send is verify/every-card.test.tsx's; what only one skin draws stays beside its card.
 */
import type { ComponentType, ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HaProvider, createHaStore } from "@dashhaus/core";
import type { HassEntities } from "@dashhaus/core";
import { fakeTransport, renderConnected } from "@dashhaus/core/testing";
import coverFixture from "@dashhaus/core/fixtures/cover.json";
import fanFixture from "@dashhaus/core/fixtures/fan.json";
import playerFixture from "@dashhaus/core/fixtures/mediaPlayer.json";
import * as orb from "@dashhaus/orb";
import * as field from "@dashhaus/field";

const [covers, fans, players] = [coverFixture, fanFixture, playerFixture] as unknown as HassEntities[];
const at = "2026-10-19T10:00:00Z";
const entity = (entity_id: string, state: string, attributes: Record<string, unknown>): HassEntities => ({ [entity_id]: { entity_id, state, attributes, last_changed: at, last_updated: at } });

/** Each skin's connected cards, and its cover groove: where it is on the page, and what of it takes the pointer. */
const SKINS = [
  { skin: "orb", entry: orb as object, noun: "Tile", groove: ".cv-bar", hit: ".hd-track-hit", left: -12, width: 124 },
  { skin: "field", entry: field as object, noun: "Module", groove: ".fd-fader", hit: ".fd-hit", left: -9, width: 118 },
];

beforeAll(() => {
  // jsdom has no modal dialog; these do what a browser's do to the `open` attribute.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
  Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe.each(SKINS)("connected, $skin", ({ entry, noun, groove, hit, left, width }) => {
  const card = (name: string, props: Record<string, unknown>): ReactElement => {
    const Card = (entry as Record<string, ComponentType<Record<string, unknown>>>)[`Ha${name}${noun}`];
    return <Card loadHistory={false} {...props} />;
  };
  const slider = (name: string) => screen.findByRole<HTMLInputElement>("slider", { name });
  const press = async (button: HTMLElement) => { await act(async () => { fireEvent.click(button); }); };

  it("light: counts five quick arrow presses while Home Assistant takes 300 ms, and says only the level it reports", async () => {
    const id = "light.living_room";
    const live = renderConnected(card("Light", { entityId: id }), entity(id, "on", { friendly_name: "Living room", supported_color_modes: ["color_temp"], brightness: 196, color_temp_kelvin: 3000 }));
    const bar = await slider("Living room brightness");
    vi.useFakeTimers();
    live.callService.mockImplementation((_domain, _service, data) => new Promise((resolve) => setTimeout(() => {
      live.emitEntity(id, { attributes: { brightness: Math.round(Number(data!.brightness_pct) * 2.55) } });
      resolve(undefined);
    }, 300)));
    for (let i = 0; i < 5; i++) {
      fireEvent.keyDown(bar, { key: "ArrowRight" });
      fireEvent.keyUp(bar, { key: "ArrowRight" });
      await act(async () => { await vi.advanceTimersByTimeAsync(80); });
    }
    expect(live.callService.mock.calls).toEqual([78, 79, 80, 81, 82].map((brightness_pct) => ["light", "turn_on", { entity_id: id, brightness_pct }]));
    // The thumb is where it was sent; the words are the first two presses' answers, all that is confirmed so far.
    expect([bar.value, bar.getAttribute("aria-valuetext")]).toEqual(["82", "79 percent"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect([bar.value, bar.getAttribute("aria-valuetext")]).toEqual(["82", "82 percent"]);

    live.callService.mockImplementation(() => new Promise((_resolve, reject) => setTimeout(() => reject(new Error("offline")), 300)));
    fireEvent.keyDown(bar, { key: "End" });
    expect(bar.value).toBe("100");
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(bar.value).toBe("82");
  });

  it("climate: keeps both ends of its range where they were moved, and puts them back when Home Assistant refuses", async () => {
    const id = "climate.living_room";
    const live = renderConnected(card("Climate", { entityId: id }), entity(id, "heat_cool", {
      friendly_name: "Thermostat", hvac_modes: ["off", "heat_cool"], supported_features: 2 | 128 | 256, hvac_action: "idle", current_temperature: 20.4,
      temperature: null, target_temp_low: 19, target_temp_high: 24, min_temp: 7, max_temp: 30, target_temp_step: 0.5, temperature_unit: "°C",
    }));
    const [low, high] = [await slider("Thermostat, heat below"), await slider("Thermostat, cool above")];
    let refuse: (error: Error) => void = () => undefined;
    live.callService.mockImplementation(() => new Promise((_resolve, reject) => { refuse = reject; }));
    fireEvent.keyDown(low, { key: "ArrowRight" });
    fireEvent.keyDown(low, { key: "ArrowRight" });
    fireEvent.keyDown(high, { key: "ArrowLeft" });
    expect(live.callService).toHaveBeenLastCalledWith("climate", "set_temperature", { entity_id: id, target_temp_low: 20, target_temp_high: 23.5 });
    expect([low.value, high.value]).toEqual(["20", "23.5"]);
    expect(low.getAttribute("aria-valuetext")).toContain("19");
    await act(async () => { refuse(new Error("offline")); });
    expect([low.value, high.value]).toEqual(["19", "24"]);
  });

  it("fan: sends its speed as the percentage Home Assistant takes", async () => {
    const live = renderConnected(card("Fan", { entityId: "fan.bedroom" }), fans);
    const speed = await slider("Bedroom speed");
    expect(speed.getAttribute("aria-valuetext")).toBe("Speed 2 of 3");
    await act(async () => { fireEvent.keyDown(speed, { key: "ArrowLeft" }); });
    expect(live.callService).toHaveBeenCalledWith("fan", "set_percentage", { entity_id: "fan.bedroom", percentage: 33 });
  });

  describe("cover", () => {
    const id = "cover.living_room";
    const draw = async () => {
      const live = renderConnected(card("Cover", { entityId: id }), covers);
      const position = await slider("Living room blinds position");
      return { live, position, sends: () => live.calls.filter(({ service }) => service === "set_cover_position").map(({ data }) => data.position) };
    };

    it("sends one set_cover_position for a drag or a tap, none before the release, and holds where it was let go", async () => {
      const { live, position, sends } = await draw();
      const bar = live.container.querySelector<HTMLElement>(groove)!;
      Object.defineProperty(bar, "getBoundingClientRect", { value: () => ({ left, width }) });
      const pointer = (...moves: [string, number][]) => act(() => {
        for (const [type, clientX] of moves) {
          const event = new MouseEvent(type, { bubbles: true, clientX, button: 0 });
          Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: "mouse" } });
          fireEvent(bar.querySelector(hit)!, event);
        }
      });
      const tap = (x: number) => pointer(["pointerdown", x], ["pointerup", x]);

      pointer(["pointerdown", 80], ["pointermove", 60], ["pointermove", 40]);
      expect(sends(), "nothing between press and release").toEqual([]);
      pointer(["pointerup", 40]);
      expect(sends(), "one set, where it was let go").toEqual([40]);
      // Held where it was let go until Home Assistant reports, then follows what it reports.
      expect(position.value).toBe("40");
      tap(40);
      expect(sends(), "a tap where it is sends nothing").toEqual([40]);
      expect(position.value).toBe("40");
      act(() => live.emitEntity(id, { attributes: { current_position: 45 } }));
      expect(position.value).toBe("45");
      tap(45);
      expect(sends()).toEqual([40]);
      tap(60);
      expect(sends(), "a tap elsewhere sends once").toEqual([40, 60]);
    });

    it("sends one set_cover_position for held keys, on key up", async () => {
      const { position, sends } = await draw();
      fireEvent.keyDown(position, { key: "ArrowLeft" });
      fireEvent.keyDown(position, { key: "ArrowLeft" });
      expect(sends(), "nothing while a key is held").toEqual([]);
      expect(position.value).toBe("98");
      fireEvent.keyUp(position, { key: "ArrowLeft" });
      expect(sends()).toEqual([98]);
    });
  });

  describe("media player", () => {
    const id = "media_player.kitchen";
    const HERE = { name: "Open Kitchen speaker in Home Assistant" };

    it("seeks once, when its position is let go after several steps", async () => {
      const live = renderConnected(card("MediaPlayer", { entityId: id, defaultOpen: true }), players);
      const position = await slider("Kitchen speaker position");
      fireEvent.keyDown(position, { key: "ArrowLeft" });
      fireEvent.keyDown(position, { key: "ArrowLeft" });
      expect(live.callService).not.toHaveBeenCalled();
      await act(async () => { fireEvent.keyUp(position, { key: "ArrowLeft" }); });
      // Reported long ago and playing, it is at its end: two steps back is 10 seconds before it.
      expect(live.callService.mock.calls).toEqual([["media_player", "media_seek", { entity_id: id, seek_position: 235 }]]);
    });

    it.each(["up", "down"])("steps the volume %s, once per tap, of a player that can't set it", async (way) => {
      const tv = "media_player.living_room_tv";
      const live = renderConnected(card("MediaPlayer", { entityId: tv, defaultOpen: true }), { ...players, [tv]: { ...players[tv], state: "on" } });
      await press(await screen.findByRole("button", { name: `Living room TV: volume ${way}` }));
      expect(live.callService.mock.calls).toEqual([["media_player", `volume_${way}`, { entity_id: tv }]]);
    });

    it("opens Home Assistant's own player from its details where the host has one, and offers none where it hasn't", async () => {
      const player = card("MediaPlayer", { entityId: id, defaultOpen: true });
      const moreInfo = vi.fn();
      render(<HaProvider store={createHaStore(fakeTransport(players).transport)} moreInfo={moreInfo}>{player}</HaProvider>);
      await press(await screen.findByRole("button", HERE));
      expect(moreInfo).toHaveBeenCalledWith(id);
      cleanup();
      renderConnected(player, players);
      await slider("Kitchen speaker position");
      expect(screen.queryByRole("button", HERE)).toBeNull();
    });
  });
});
