import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaBinarySensorModule } from "./HaBinarySensorModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/binarySensor.json";

const raw = fixture as HassEntities;
const ID = "binary_sensor.front_door";
const renderLive = () => renderConnected(<HaBinarySensorModule entityId={ID} loadHistory={false} />, raw);

describe("HaBinarySensorModule", () => {
  it("raises a leak to urgent from the store", async () => {
    const live = renderLive();
    await waitFor(() => expect(live.container.querySelector(".fd-module")).not.toBeNull());
    act(() => live.emit({ ...raw, [ID]: { ...raw[ID], state: "on", attributes: { friendly_name: "Under the sink", device_class: "moisture" } } }));
    await waitFor(() => expect(live.container.querySelector(".fd-module")?.getAttribute("data-level")).toBe("urgent"));
  });
});
