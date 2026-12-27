import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaSoundModule } from "./HaSoundModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/sound.json";

const raw = fixture as HassEntities;
const ID = "switch.bedroom";

describe("HaSoundModule", () => {
  it("finds the volume beside its switch, and sets it from the panel's fader without switching the sound", async () => {
    const volume = { entity_id: "number.bedroom_volume", state: "62.0", attributes: { min: 0, max: 100, step: 1 }, last_changed: raw[ID].last_changed, last_updated: raw[ID].last_updated };
    const live = renderConnected(<HaSoundModule entityId={ID} loadHistory={false} defaultOpen />, { ...raw, [volume.entity_id]: volume });
    const slider = await screen.findByRole("slider", { name: "Bedroom volume", hidden: true });
    expect(slider.getAttribute("aria-valuetext")).toBe("62 percent");
    await act(async () => {
      fireEvent.change(slider, { target: { value: "40" } });
      await Promise.resolve();
    });
    expect(live.callService).toHaveBeenCalledWith("number", "set_value", { entity_id: "number.bedroom_volume", value: 40 });
    expect(live.callService).not.toHaveBeenCalledWith("switch", expect.anything(), expect.anything());
  });
});
