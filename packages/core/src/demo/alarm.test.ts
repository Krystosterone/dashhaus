import { expect, it } from "vitest";
import { createDemoAlarmHaTransport } from "./alarm";
import type { HassEntities } from "../ha/types";

const id = "alarm_control_panel.house";

it("refuses a wrong code as Home Assistant does, with translation_key invalid_code", async () => {
  await expect(createDemoAlarmHaTransport().callService("alarm_control_panel", "alarm_disarm", { entity_id: id, code: "9999" })).rejects.toEqual({ translation_key: "invalid_code" });
});

it("arms with no code where the panel asks for one only to disarm", async () => {
  const stamp = "2026-10-19T11:20:00Z";
  const transport = createDemoAlarmHaTransport({ [id]: { entity_id: id, state: "disarmed", attributes: { code_format: "number", code_arm_required: false }, last_changed: stamp, last_updated: stamp } });
  let latest: HassEntities = {};
  transport.subscribeEntities((entities) => { latest = entities; });
  await transport.callService("alarm_control_panel", "alarm_arm_away", { entity_id: id });
  expect(latest[id].state).toBe("armed_away");
  await expect(transport.callService("alarm_control_panel", "alarm_disarm", { entity_id: id })).rejects.toEqual({ translation_key: "invalid_code" });
});
