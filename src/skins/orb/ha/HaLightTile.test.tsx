import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HaLightTile } from "./HaLightTile";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "light.living_room": {
    entity_id: "light.living_room",
    state: "on",
    attributes: {
      friendly_name: "Living room",
      supported_color_modes: ["color_temp", "brightness"],
      brightness: 196,
      color_temp_kelvin: 3000,
      min_color_temp_kelvin: 2000,
      max_color_temp_kelvin: 5000,
    },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};


describe("HaLightTile", () => {
  it("maps a raw light entity into the existing LightTile and routes toggle through the store", async () => {
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, raw);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Living room" })).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Living room" }));
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.living_room" });
  });

  it("keeps the brightness bar while the light is off, though Home Assistant reports no brightness then", async () => {
    const off: HassEntities = { "light.living_room": { ...raw["light.living_room"], state: "off", attributes: { ...raw["light.living_room"].attributes, brightness: null, color_temp_kelvin: null } } };
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, off);

    const bar = await screen.findByRole("slider", { name: "Living room brightness" });
    expect(bar.getAttribute("aria-valuetext")).toBe("Off");
    expect(screen.queryByRole("button", { name: /^Living room: / })).toBeNull();
    // Switched on, the same bar reads the level: the slot never changes control.
    act(() => fake.emit(raw));
    await waitFor(() => expect(screen.getByRole("slider", { name: "Living room brightness" }).getAttribute("aria-valuetext")).toBe("77 percent"));
  });

  it.each(["off", "unknown"])("starts keyboard steps at minimum brightness while %s without a reading", async (state) => {
    const light = raw["light.living_room"];
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, {
      "light.living_room": { ...light, state, attributes: { ...light.attributes, brightness: null } },
    });
    const bar = await screen.findByRole("slider", { name: "Living room brightness" });
    fireEvent.keyDown(bar, { key: "ArrowLeft" });
    fireEvent.keyUp(bar, { key: "ArrowLeft" });
    expect(fake.callService).not.toHaveBeenCalled();

    fireEvent.keyDown(bar, { key: "ArrowRight" });
    fireEvent.keyUp(bar, { key: "ArrowRight" });
    await waitFor(() => expect(fake.callService).toHaveBeenCalledWith("light", "turn_on", {
      entity_id: "light.living_room", brightness_pct: 2,
    }));
  });

  it("drives a light Home Assistant reports as unknown, and says Unknown rather than Off or Unavailable", async () => {
    const unknown: HassEntities = { "light.living_room": { ...raw["light.living_room"], state: "unknown", attributes: { ...raw["light.living_room"].attributes, brightness: null } } };
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, unknown);

    const bar = await screen.findByRole("slider", { name: "Living room brightness" });
    expect(bar.getAttribute("aria-valuetext")).toBe("Unknown");
    expect(screen.queryByText("Unavailable")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Living room" }));
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.living_room" });
  });

  it("shows the unavailable slot when the light stops responding", async () => {
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, raw);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Living room" })).toBeTruthy());

    act(() => fake.emit({
      ...raw,
      "light.living_room": { ...raw["light.living_room"], state: "unavailable" },
    }));
    await waitFor(() => expect(screen.getByText("Unavailable")).toBeTruthy());
  });

  it("sends on and off apart from the sheet while Home Assistant only assumes its state", async () => {
    const rf: HassEntities = {
      "light.lantern": { entity_id: "light.lantern", state: "off", attributes: { friendly_name: "Lantern", supported_color_modes: ["hs"], assumed_state: true }, last_changed: "2026-10-19T10:00:00Z", last_updated: "2026-10-19T10:00:00Z" },
    };
    const fake = renderConnected(<HaLightTile entityId="light.lantern" defaultOpen />, rf);
    const turn = await screen.findByRole("group", { name: "Turn" });
    await act(async () => {
      fireEvent.click(within(turn).getByRole("button", { name: "Off" }));
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("light", "turn_off", { entity_id: "light.lantern" });
    // Off, a quick level turns it on there; lit, its own colour's chip is the one selected.
    fireEvent.click(within(screen.getByRole("group", { name: "Quick levels" })).getByRole("button", { name: /^Dim/ }));
    await waitFor(() => expect(fake.callService).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.lantern", brightness_pct: 25 }));
    act(() => fake.emitEntity("light.lantern", { state: "on", attributes: { color_mode: "hs", hs_color: [35, 100] } }));
    await waitFor(() => expect(within(screen.getByRole("group", { name: "Colour" })).getAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual(["Amber"]));
  });

  it("counts five quick arrow presses while Home Assistant takes 300 ms, and says only the level it reports", async () => {
    const fake = renderConnected(<HaLightTile entityId="light.living_room" />, raw);
    const bar = await screen.findByRole<HTMLInputElement>("slider", { name: "Living room brightness" });
    vi.useFakeTimers();
    try {
      fake.callService.mockImplementation((_domain, _service, data) => new Promise((resolve) => setTimeout(() => {
        fake.emitEntity("light.living_room", { attributes: { brightness: Math.round(Number(data!.brightness_pct) * 2.55) } });
        resolve(undefined);
      }, 300)));
      for (let i = 0; i < 5; i++) {
        fireEvent.keyDown(bar, { key: "ArrowRight" });
        fireEvent.keyUp(bar, { key: "ArrowRight" });
        await act(async () => { await vi.advanceTimersByTimeAsync(80); });
      }
      expect(fake.callService.mock.calls.map(([, , data]) => data!.brightness_pct)).toEqual([78, 79, 80, 81, 82]);
      // The thumb is where it was sent; the words are the first two presses' answers, all that is confirmed so far.
      expect(bar.value).toBe("82");
      expect(bar.getAttribute("aria-valuetext")).toBe("79 percent");
      await act(async () => { await vi.advanceTimersByTimeAsync(300); });
      expect(bar.value).toBe("82");
      expect(bar.getAttribute("aria-valuetext")).toBe("82 percent");

      fake.callService.mockImplementation(() => new Promise((_resolve, reject) => setTimeout(() => reject(new Error("offline")), 300)));
      fireEvent.keyDown(bar, { key: "End" });
      expect(bar.value).toBe("100");
      await act(async () => { await vi.advanceTimersByTimeAsync(300); });
      expect(bar.value).toBe("82");
    } finally {
      vi.useRealTimers();
    }
  });
});
