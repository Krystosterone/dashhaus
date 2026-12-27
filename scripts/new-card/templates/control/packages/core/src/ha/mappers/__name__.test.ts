import { expect, it } from "vitest";
import { __name__FromHass } from "./__name__";

const raw = {
  entity_id: "__domain__.bedroom",
  state: "on",
  attributes: { friendly_name: "Bedroom" },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

// Its name, area, times and unavailable states are held for every domain in `fixtures.test.ts`: add its own attributes here.
it("maps what the entity reports", () => {
  expect(__name__FromHass(raw, raw.entity_id)).toMatchObject({ entityId: "__domain__.bedroom", name: "Bedroom", state: "on" });
});
