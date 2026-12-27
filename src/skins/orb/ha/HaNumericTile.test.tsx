import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaNumericTile } from "./HaNumericTile";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "sensor.living_room_co2": {
    entity_id: "sensor.living_room_co2",
    state: "650",
    attributes: { friendly_name: "Living room CO₂", unit_of_measurement: "ppm", device_class: "carbon_dioxide", state_class: "measurement" },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};

describe("HaNumericTile", () => {
  it.each([[{ warnAbove: 600 }, "High CO₂ · Living room"], [{ warnBelow: 1000 }, "Low CO₂ · Living room"]])("passes the limit it warns past through the hook: %o", async (limit, says) => {
    const { container } = renderConnected(<HaNumericTile entityId="sensor.living_room_co2" area="Living room" {...limit} loadHistory={false} />, raw);
    await waitFor(() => expect(container.querySelector(".hd-area")?.textContent).toBe(says));
  });

  it("lets the host's unit stand in for a missing one", async () => {
    const bare = { "sensor.count": { ...raw["sensor.living_room_co2"], entity_id: "sensor.count", attributes: { friendly_name: "Count" } } };
    renderConnected(<HaNumericTile entityId="sensor.count" unit="pages" loadHistory={false} />, bare);
    await waitFor(() => expect(screen.getByRole("button", { name: "Count: 650 pages. Open details" })).toBeTruthy());
  });
});
