import { act, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaDysonModule } from "./HaDysonModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/dyson.json";

const raw = fixture as HassEntities;
const ID = "fan.bedroom_purifier";

describe("HaDysonModule", () => {
  it("switches night mode on its own switch, from the panel", async () => {
    const at = "2026-10-19T10:00:00Z";
    const live = renderConnected(<HaDysonModule entityId={ID} defaultOpen />, {
      ...raw,
      "switch.bedroom_purifier_night_mode": { entity_id: "switch.bedroom_purifier_night_mode", state: "off", attributes: {}, last_changed: at, last_updated: at },
    });
    const key = await waitFor(() => {
      const found = [...document.querySelectorAll<HTMLButtonElement>(".fd-key")].find((k) => k.getAttribute("aria-label") === "Night mode");
      expect(found).toBeTruthy();
      return found!;
    });
    await act(async () => {
      fireEvent.click(key);
      await Promise.resolve();
    });
    expect(live.callService).toHaveBeenCalledWith("switch", "turn_on", { entity_id: "switch.bedroom_purifier_night_mode" });
  });
});
