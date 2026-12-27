import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HaMediaPlayerModule } from "./HaMediaPlayerModule";
import type { HassEntities } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";
import fixture from "@dashhaus/core/fixtures/mediaPlayer.json";

const raw = fixture as HassEntities;
const ID = "media_player.kitchen";
const renderLive = () => renderConnected(<HaMediaPlayerModule entityId={ID} loadHistory={false} />, raw);

describe("HaMediaPlayerModule", () => {
  it("stops a playing radio that can stop but cannot pause", async () => {
    const radio = { ...raw[ID], attributes: { ...raw[ID].attributes, supported_features: 4096 } };
    const live = renderConnected(<HaMediaPlayerModule entityId={ID} loadHistory={false} />, { [ID]: radio });
    const key = await screen.findByRole("button", { name: "Stop Kitchen speaker" });
    await act(async () => {
      fireEvent.click(key);
      await Promise.resolve();
    });
    expect(live.callService.mock.calls).toEqual([["media_player", "media_stop", { entity_id: ID }]]);
  });

  it("draws its artwork in the screen", async () => {
    const live = renderLive();
    await waitFor(() => expect(live.container.querySelector(".fd-module .fd-pic")).not.toBeNull());
  });
});
