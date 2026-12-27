import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaValveTile } from "./HaValveTile";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "valve.water_main": {
    entity_id: "valve.water_main",
    state: "open",
    attributes: { friendly_name: "Water main", device_class: "water", supported_features: 3 },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};

describe("HaValveTile", () => {
  it("maps the raw entity into the tile and routes the orb through the store", async () => {
    const fake = renderConnected(<HaValveTile entityId="valve.water_main" />, raw);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Water main" })).toBeTruthy());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Water main" }));
      await Promise.resolve();
    });
    expect(fake.callService).toHaveBeenCalledWith("valve", "close_valve", { entity_id: "valve.water_main" });
  });

  it("shows a missing entity as unavailable", async () => {
    renderConnected(<HaValveTile entityId="valve.missing" name="Missing" />, raw);
    await waitFor(() => expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0));
  });
});
