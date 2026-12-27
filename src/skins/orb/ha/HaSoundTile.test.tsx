import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaSoundTile } from "./HaSoundTile";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "switch.bedroom": {
    entity_id: "switch.bedroom",
    state: "on",
    attributes: { friendly_name: "Bedroom" },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
  "switch.nursery_music": {
    entity_id: "switch.nursery_music",
    state: "on",
    attributes: { friendly_name: "Nursery Music", icon: "mdi:music" },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
  "number.nursery_volume": {
    entity_id: "number.nursery_volume",
    state: "62.0",
    attributes: { friendly_name: "Nursery Volume", min: 0, max: 100, step: 1, mode: "auto" },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};

describe("HaSoundTile", () => {
  it("finds the volume beside its device and sets it from the sheet", async () => {
    const fake = renderConnected(<HaSoundTile entityId="switch.nursery_music" name="White noise" defaultOpen loadHistory={false} />, raw);

    const slider = await screen.findByRole("slider", { name: "Volume" });
    expect(slider.getAttribute("aria-valuetext")).toBe("62 percent");
    await act(async () => {
      fireEvent.change(slider, { target: { value: "40" } });
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("number", "set_value", { entity_id: "number.nursery_volume", value: 40 });
  });
});
