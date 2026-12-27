import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaValveModule } from "./HaValveModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/valve.json";

const raw = fixture as HassEntities;
const ID = "valve.water_main";
const renderLive = () => renderConnected(<HaValveModule entityId={ID} loadHistory={false} />, raw);

describe("HaValveModule", () => {
  it("sends its key's press to Home Assistant", async () => {
    const live = renderLive();
    const key = await waitFor(() => screen.getByRole("button", { name: "Close Water main" }));
    const before = live.callService.mock.calls.length;
    await act(async () => {
      fireEvent.click(key);
      await Promise.resolve();
    });
    expect(live.callService.mock.calls.slice(before)).toEqual([["valve", "close_valve", { entity_id: ID }]]);
  });

  it("follows the store when the entity stops responding", async () => {
    const live = renderLive();
    await waitFor(() => expect(live.container.querySelector(".fd-module")).not.toBeNull());
    act(() => live.emit({ ...raw, [ID]: { ...raw[ID], state: "unavailable" } }));
    await waitFor(() => expect(live.container.querySelector(".fd-module")?.getAttribute("data-state")).toBe("unavailable"));
  });
});
