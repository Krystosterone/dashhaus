import { describe, expect, it } from "vitest";
import { createDemoCoverHaTransport } from "../demo/cover";
import { createDemoHaTransport, createDemoWeatherHaTransport } from "../demo";

// What every demo transport does alike is held in `demo/transports.test.ts`.

describe("createDemoWeatherHaTransport", () => {
  it("returns forecast responses through the same service boundary", async () => {
    const transport = createDemoWeatherHaTransport();

    const response = await transport.callService("weather", "get_forecasts", { type: "daily" }, {
      target: { entity_id: "weather.home" },
      returnResponse: true,
    });

    expect(response).toMatchObject({
      response: {
        "weather.home": { forecast: expect.arrayContaining([expect.objectContaining({ condition: "sunny" })]) },
      },
    });
  });
});

describe("demo history and registry commands", () => {
  it("synthesizes domain attributes the history parsers need", async () => {
    const attributes = async (transport: ReturnType<typeof createDemoHaTransport>, id: string) => {
      const history = await transport.sendMessage?.("history/history_during_period", { entity_ids: [id] });
      return (history as Record<string, Array<{ a: Record<string, unknown> }>>)[id].map((row) => row.a);
    };
    expect((await attributes(createDemoHaTransport(), "light.living_room")).some((a) => typeof a.brightness === "number")).toBe(true);
    expect((await attributes(createDemoCoverHaTransport(), "cover.living_room")).map((a) => a.current_position)).toEqual([0, 45, 100]);
  });

  it("puts the area on the home's one floor", async () => {
    await expect(createDemoHaTransport().sendMessage?.("config/floor_registry/list")).resolves.toEqual([{ floor_id: "ground", name: "Ground floor", level: 0 }]);
  });
});
