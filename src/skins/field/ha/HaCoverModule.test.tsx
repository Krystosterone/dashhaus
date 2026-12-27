import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaCoverModule } from "./HaCoverModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/cover.json";

const raw = fixture as HassEntities;
const ID = "cover.living_room";

describe("HaCoverModule", () => {
  it("sends the position fader and the panel's quick positions and slats through native cover services", async () => {
    const live = renderConnected(<HaCoverModule entityId={ID} loadHistory={false} defaultOpen />, raw);
    await waitFor(() => expect(screen.getAllByRole("slider", { name: "Living room blinds position", hidden: true }).length).toBeGreaterThan(0));
    await act(async () => {
      fireEvent.change(screen.getAllByRole("slider", { name: "Living room blinds position", hidden: true })[0], { target: { value: "40" } });
      fireEvent.click(screen.getByRole("button", { name: "Half open", hidden: true }));
      fireEvent.change(screen.getByRole("slider", { name: "Living room blinds slats", hidden: true }), { target: { value: "80" } });
      await Promise.resolve();
    });
    expect(live.callService).toHaveBeenCalledWith("cover", "set_cover_position", { entity_id: ID, position: 40 });
    expect(live.callService).toHaveBeenCalledWith("cover", "set_cover_position", { entity_id: ID, position: 50 });
    expect(live.callService).toHaveBeenCalledWith("cover", "set_cover_tilt_position", { entity_id: ID, tilt_position: 80 });
  });
});
