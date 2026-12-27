import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HaLightModule } from "./HaLightModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "light.living_room": {
    entity_id: "light.living_room",
    state: "on",
    attributes: { friendly_name: "Living room", supported_color_modes: ["color_temp"], brightness: 196, color_temp_kelvin: 3000 },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};


const renderLive = () => renderConnected(<HaLightModule entityId="light.living_room" />, raw);

describe("HaLightModule", () => {
  it("routes the key to light.toggle and the fader to light.turn_on", async () => {
    const fake = renderLive();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Living room" })).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Living room" }));
      fireEvent.change(screen.getByRole("slider", { name: "Living room brightness" }), { target: { value: "40" } });
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.living_room" });
    expect(fake.callService).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.living_room", brightness_pct: 40 });
  });

  it("lays the controls flat when the light stops responding", async () => {
    const fake = renderLive();
    await waitFor(() => expect(screen.getByRole("button", { name: "Living room" })).toBeTruthy());
    act(() => fake.emit({ "light.living_room": { ...raw["light.living_room"], state: "unavailable" } }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Living room, unavailable" }).getAttribute("aria-disabled")).toBe("true"));
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("counts five quick arrow presses while Home Assistant takes 300 ms, and says only the level it reports", async () => {
    const fake = renderConnected(<HaLightModule entityId="light.living_room" />, raw);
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
