import { expect, it } from "vitest";
import { createDemoBinarySensorHaTransport } from "./binarySensor";

it("draws a sensor's morning on and off, ending as the sensor is now", async () => {
  const history = await createDemoBinarySensorHaTransport().sendMessage?.("history/history_during_period", { entity_ids: ["binary_sensor.bedroom_window"] });
  const states = (history as Record<string, Array<{ s: string }>>)["binary_sensor.bedroom_window"].map((row) => row.s);
  expect(new Set(states)).toEqual(new Set(["on", "off"]));
  expect(states.at(-1)).toBe("on");
});
