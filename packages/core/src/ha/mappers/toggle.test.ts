import { describe, expect, it } from "vitest";
import { toggleFromHass } from "./toggle";

const raw = {
  entity_id: "input_boolean.guest_mode",
  state: "on",
  attributes: {
    friendly_name: "Guest",
  },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

describe("toggleFromHass", () => {
  it("says when Home Assistant only assumes its state", () => {
    expect(toggleFromHass({ ...raw, attributes: { assumed_state: true } }, raw.entity_id).assumedState).toBe(true);
    expect(toggleFromHass(raw, raw.entity_id)).not.toHaveProperty("assumedState");
  });

  it("passes host metadata through options instead of reading attributes", () => {
    const mapped = toggleFromHass(raw, raw.entity_id, {
      icon: "guest",
      description: "Lets visitors on the Wi-Fi.",
    });

    expect(mapped.icon).toBe("guest");
    expect(mapped.description).toBe("Lets visitors on the Wi-Fi.");
  });

  it("does not infer icon or description from raw attributes", () => {
    const mapped = toggleFromHass({
      ...raw,
      attributes: { ...raw.attributes, icon: "moon", color: "blue", description: "fake" },
    }, raw.entity_id);

    expect(mapped.icon).toBeUndefined();
    expect(mapped.description).toBeUndefined();
  });
});
