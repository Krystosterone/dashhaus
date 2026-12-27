import { describe, expect, it } from "vitest";
import { createDemoMediaPlayerHaTransport } from "./mediaPlayer";
import { ARTWORK_SUNDAY, ARTWORK_TIDES } from "../seeds/pictures";
import type { HassEntities } from "../ha/types";

const subscribe = async () => {
  const transport = createDemoMediaPlayerHaTransport();
  const seen: { latest?: HassEntities } = {};
  transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  return { transport, seen };
};
const KITCHEN = "media_player.kitchen_speaker";
const TV = "media_player.living_room_tv";

describe("createDemoMediaPlayerHaTransport", () => {
  it("pauses and plays, keeping where it was", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("media_player", "media_pause", { entity_id: KITCHEN });
    const paused = seen.latest?.[KITCHEN];
    expect(paused?.state).toBe("paused");
    expect(Number(paused?.attributes.media_position)).toBeGreaterThanOrEqual(83);
    await transport.callService("media_player", "media_play", { entity_id: KITCHEN });
    expect(seen.latest?.[KITCHEN].state).toBe("playing");
  });

  it("skips to the next track, with its own artwork, from the start", async () => {
    const { transport, seen } = await subscribe();
    expect(transport.resolveUrl?.(String(seen.latest?.[KITCHEN].attributes.entity_picture))).toBe(ARTWORK_SUNDAY);
    await transport.callService("media_player", "media_next_track", { entity_id: KITCHEN });
    const next = seen.latest?.[KITCHEN];
    expect(next?.attributes).toMatchObject({ media_title: "Tides", media_position: 0 });
    expect(transport.resolveUrl?.(String(next?.attributes.entity_picture))).toBe(ARTWORK_TIDES);
    await transport.callService("media_player", "media_next_track", { entity_id: KITCHEN });
    expect(seen.latest?.[KITCHEN].attributes.entity_picture).toBeUndefined();
  });

  it("seeks with its clock as of then", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("media_player", "media_seek", { entity_id: KITCHEN, seek_position: 151 });
    const seeked = seen.latest?.[KITCHEN].attributes;
    expect(Date.parse(String(seeked?.media_position_updated_at))).toBeGreaterThan(Date.parse("2026-10-19T11:20:00Z"));
  });

  it("takes a volume step it can't report", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("media_player", "turn_on", { entity_id: TV });
    await transport.callService("media_player", "volume_up", { entity_id: TV });
    expect(seen.latest?.[TV].attributes.volume_level).toBeUndefined();
  });
});
