import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaToggleTile } from "./HaToggleTile";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const raw: HassEntities = {
  "input_boolean.guest_mode": {
    entity_id: "input_boolean.guest_mode",
    state: "on",
    attributes: { friendly_name: "Guest" },
    last_changed: "2026-10-19T10:00:00Z",
    last_updated: "2026-10-19T10:00:00Z",
  },
};

describe("HaToggleTile", () => {
  it("passes host metadata through to the mapped entity", async () => {
    renderConnected(
      <HaToggleTile entityId="input_boolean.guest_mode" icon="guest" description="Lets visitors on the Wi-Fi." onTurnOnFor={() => {}} defaultOpen />,
      raw,
    );

    expect(await screen.findByText("Lets visitors on the Wi-Fi.")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Keep on" })).toBeTruthy();
  });
});
