import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaHumidifierModule } from "./HaHumidifierModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/humidifier.json";

const raw = fixture as HassEntities;
const ID = "humidifier.bedroom";

describe("HaHumidifierModule", () => {
  it("sends the target fader and the panel's mode menu through native humidifier services", async () => {
    const live = renderConnected(<HaHumidifierModule entityId={ID} loadHistory={false} defaultOpen />, raw);
    await waitFor(() => expect(screen.getAllByRole("slider", { name: "Bedroom target humidity" }).length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: /^Mode /, hidden: true }));
    await act(async () => {
      fireEvent.change(screen.getAllByRole("slider", { name: "Bedroom target humidity" })[0], { target: { value: "50" } });
      fireEvent.click(screen.getByRole("menuitemradio", { name: "Eco", hidden: true }));
      await Promise.resolve();
    });
    expect(live.callService).toHaveBeenCalledWith("humidifier", "set_humidity", { entity_id: ID, humidity: 50 });
    expect(live.callService).toHaveBeenCalledWith("humidifier", "set_mode", { entity_id: ID, mode: "eco" });
  });
});
