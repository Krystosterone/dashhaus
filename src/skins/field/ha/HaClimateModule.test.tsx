import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import { HaClimateModule } from "./HaClimateModule";

const raw: HassEntities = {
  "climate.living_room": {
    entity_id: "climate.living_room",
    state: "heat",
    attributes: {
      friendly_name: "Thermostat",
      hvac_modes: ["off", "heat", "cool", "heat_cool"],
      supported_features: 1 | 2 | 128 | 256,
      hvac_action: "heating",
      current_temperature: 20.4,
      temperature: 21.5,
      min_temp: 7,
      max_temp: 30,
      target_temp_step: 0.5,
      temperature_unit: "°C",
    },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};


const renderLive = () => renderConnected(<HaClimateModule entityId="climate.living_room" loadHistory={false} />, raw);

describe("HaClimateModule", () => {
  it("routes the key and target fader through native climate services", async () => {
    const fake = renderLive();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Thermostat" })).toBeTruthy());

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Thermostat, turn off" }));
      fireEvent.change(screen.getByRole("slider", { name: "Thermostat target temperature" }), { target: { value: "22" } });
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("climate", "turn_off", { entity_id: "climate.living_room" });
    expect(fake.callService).toHaveBeenCalledWith("climate", "set_temperature", { entity_id: "climate.living_room", temperature: 22 });
  });

  it("removes controls when Home Assistant reports the entity unavailable", async () => {
    const fake = renderLive();
    await waitFor(() => expect(screen.getByRole("button", { name: "Thermostat, turn off" })).toBeTruthy());
    act(() => fake.emit({ "climate.living_room": { ...raw["climate.living_room"], state: "unavailable" } }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Thermostat, unavailable" }).getAttribute("aria-disabled")).toBe("true"));
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("keeps both ends of its range where they were moved, and puts them back when Home Assistant refuses", async () => {
    const range: HassEntities = { "climate.living_room": { ...raw["climate.living_room"], state: "heat_cool", attributes: { ...raw["climate.living_room"].attributes, hvac_modes: ["off", "heat_cool"], supported_features: 2 | 128 | 256, temperature: null, target_temp_low: 19, target_temp_high: 24 } } };
    const fake = renderConnected(<HaClimateModule entityId="climate.living_room" />, range);
    const low = await screen.findByRole<HTMLInputElement>("slider", { name: "Thermostat, heat below" });
    const high = screen.getByRole<HTMLInputElement>("slider", { name: "Thermostat, cool above" });
    let refuse: (error: Error) => void = () => undefined;
    fake.callService.mockImplementation(() => new Promise((_resolve, reject) => { refuse = reject; }));
    fireEvent.keyDown(low, { key: "ArrowRight" });
    fireEvent.keyDown(low, { key: "ArrowRight" });
    fireEvent.keyDown(high, { key: "ArrowLeft" });
    expect(fake.callService).toHaveBeenLastCalledWith("climate", "set_temperature", { entity_id: "climate.living_room", target_temp_low: 20, target_temp_high: 23.5 });
    expect([low.value, high.value]).toEqual(["20", "23.5"]);
    expect(low.getAttribute("aria-valuetext")).toContain("19");
    await act(async () => { refuse(new Error("offline")); });
    expect([low.value, high.value]).toEqual(["19", "24"]);
  });
});
