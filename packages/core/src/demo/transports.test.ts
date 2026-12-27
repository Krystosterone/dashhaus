/**
 * What every domain's demo transport does alike, held once for all of them: it publishes its seed, answers history and
 * the registries, makes the change of each service it answers, and refuses the rest. The transports are the ones the
 * demo barrel exports, so a new domain joins by itself, its `toggle`, `turn_on` and `turn_off` included; any other
 * service it answers needs a row in `CHANGES`. What only one domain does is in that domain's own test.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as demo from "./index";
import { createDemoTransport } from "./transport";
import type { DemoTransportOptions } from "./transport";
import type { HaTransport, HassEntities, HassEntity } from "../ha/types";
import { areaNamesFromRegistries } from "../ha/registry";

// Each transport's own options, as it hands them over: its seed, its services and how it refuses.
vi.mock("./transport", async (original) => {
  const real = await original<typeof import("./transport")>();
  return { ...real, createDemoTransport: vi.fn(real.createDemoTransport) };
});

type Data = Record<string, unknown>;
/** A service, the seeded entity it is sent to, its data, what it leaves of that entity, and whether it moves others. */
type Change = [service: string, entity: string, data: Data, leaves: { state?: unknown; attributes?: Data }, movesOthers?: "moves others"];

const HOUSE = "alarm_control_panel.house";
const LAMP = "light.living_room";
const HEAT = "climate.living_room";
const BLIND = "cover.living_room";
const CEILING = "fan.living_room_ceiling";
const TOWER = "fan.bedroom";
const PURIFIER = "fan.bedroom_purifier";
const HOT_COOL = "climate.living_room_hot_cool";
const SPEAKER = "media_player.kitchen_speaker";
const TV = "media_player.living_room_tv";
const ROBOT = "vacuum.robot_vacuum";
const BEDS = "valve.garden_beds";
const pressed = { state: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) as unknown };

/** What each service leaves of an entity as it is seeded. An on/off entity's toggle, turn_on and turn_off need no row. */
const CHANGES: Change[] = [
  ...["home", "away", "night", "vacation", "custom_bypass"].map((mode): Change => [`alarm_control_panel.alarm_arm_${mode}`, HOUSE, { code: "1234" }, { state: `armed_${mode}` }]),
  ["alarm_control_panel.alarm_disarm", HOUSE, { code: "1234" }, { state: "disarmed" }],
  ["light.turn_on", LAMP, { brightness_pct: 40 }, { state: "on", attributes: { brightness: 102, color_temp_kelvin: 3000 } }],
  ["light.turn_on", LAMP, { hs_color: [220, 100] }, { attributes: { color_mode: "hs", hs_color: [220, 100] } }],
  ["light.turn_on", LAMP, { color_temp_kelvin: 4000 }, { attributes: { color_mode: "color_temp", color_temp_kelvin: 4000 } }],
  ["climate.turn_on", HEAT, {}, { state: "heat" }],
  ["climate.turn_off", HEAT, {}, { state: "off", attributes: { hvac_action: "off" } }],
  ["climate.set_hvac_mode", HEAT, { hvac_mode: "off" }, { state: "off", attributes: { hvac_action: "off" } }],
  ["climate.set_hvac_mode", HEAT, { hvac_mode: "cool" }, { state: "cool", attributes: { hvac_action: "idle" } }],
  ["climate.set_temperature", HEAT, { temperature: 19 }, { state: "heat", attributes: { temperature: 19 } }],
  ["climate.set_temperature", HEAT, { target_temp_low: 18, target_temp_high: 24 }, { attributes: { target_temp_low: 18, target_temp_high: 24 } }],
  ["climate.set_preset_mode", HEAT, { preset_mode: "away" }, { attributes: { preset_mode: "away" } }],
  ["climate.set_fan_mode", HEAT, { fan_mode: "low" }, { attributes: { fan_mode: "low" } }],
  ["weather.get_forecasts", "weather.home", { type: "hourly" }, {}],
  ["calendar.get_events", "calendar.family", {}, {}],
  ["cover.open_cover", BLIND, {}, { state: "open", attributes: { current_position: 100 } }],
  ["cover.close_cover", BLIND, {}, { state: "closed", attributes: { current_position: 0 } }],
  ["cover.stop_cover", BLIND, {}, { state: "open", attributes: { current_position: 100 } }],
  ["cover.set_cover_position", BLIND, { position: 40 }, { state: "open", attributes: { current_position: 40 } }],
  ["cover.set_cover_position", BLIND, { position: 0 }, { state: "closed", attributes: { current_position: 0 } }],
  ["cover.set_cover_tilt_position", BLIND, { tilt_position: 70 }, { state: "open", attributes: { current_tilt_position: 70 } }],
  ["cover.open_cover_tilt", BLIND, {}, { state: "open", attributes: { current_tilt_position: 100 } }],
  ["cover.close_cover_tilt", BLIND, {}, { state: "closed", attributes: { current_tilt_position: 0 } }],
  ["cover.stop_cover_tilt", BLIND, {}, { state: "open", attributes: { current_tilt_position: 50 } }],
  ["fan.set_percentage", TOWER, { percentage: 66 }, { state: "on", attributes: { percentage: 66 } }],
  ["fan.set_percentage", CEILING, { percentage: 0 }, { state: "off" }],
  ["fan.set_preset_mode", TOWER, { preset_mode: "sleep" }, { state: "on", attributes: { preset_mode: "sleep" } }],
  ["fan.oscillate", TOWER, { oscillating: true }, { attributes: { oscillating: true } }],
  ["fan.set_direction", CEILING, { direction: "reverse" }, { attributes: { direction: "reverse" } }],
  // Auto clears a Dyson's speed, and a speed leaves Auto.
  ["fan.set_preset_mode", PURIFIER, { preset_mode: "Auto" }, { state: "on", attributes: { preset_mode: "Auto", percentage: null } }],
  ["fan.set_percentage", "fan.living_room_hot_cool", { percentage: 70 }, { attributes: { preset_mode: "Normal", percentage: 70 } }],
  ["fan.oscillate", PURIFIER, { oscillating: false }, { attributes: { oscillating: false } }],
  ["fan.set_direction", PURIFIER, { direction: "reverse" }, { attributes: { direction: "reverse" } }],
  ["dyson_local.set_angle", PURIFIER, { angle_low: 158, angle_high: 203 }, { attributes: { angle_low: 158, angle_high: 203, oscillating: true } }],
  ["number.set_value", "number.living_room_hot_cool_oscillation_center_angle", { value: 120 }, { state: "120" }, "moves others"],
  ["climate.set_hvac_mode", HOT_COOL, { hvac_mode: "fan_only" }, { state: "fan_only", attributes: { hvac_action: "fan" } }, "moves others"],
  ["climate.set_temperature", HOT_COOL, { temperature: 25 }, { attributes: { temperature: 25 } }],
  ["select.select_option", "select.living_room_hot_cool_oscillation", { option: "90°" }, { state: "90°" }],
  ["button.press", "button.guest_wifi_create", {}, pressed, "moves others"],
  ["button.press", "button.guest_wifi_update", {}, pressed, "moves others"],
  ["script.turn_on", demo.GUEST_WIFI_DEMO_PASSWORD.newCode, {}, { state: "off" }, "moves others"],
  // It works out what it is doing from its reading and its target.
  ["humidifier.set_humidity", "humidifier.bedroom", { humidity: 35 }, { state: "on", attributes: { humidity: 35, action: "idle" } }],
  ["humidifier.set_humidity", "humidifier.bedroom", { humidity: 50 }, { attributes: { humidity: 50, action: "humidifying" } }],
  ["humidifier.set_mode", "humidifier.bedroom", { mode: "eco" }, { attributes: { mode: "eco" } }],
  ["humidifier.turn_on", "humidifier.office", {}, { state: "on", attributes: { action: "drying" } }],
  ["lock.lock", "lock.back_door", {}, { state: "locking" }],
  ["lock.unlock", "lock.front_door", { code: "1234" }, { state: "unlocking" }],
  ["lock.open", "lock.front_door", { code: "1234" }, { state: "opening" }],
  ["media_player.media_play", SPEAKER, {}, { state: "playing" }],
  ["media_player.media_pause", SPEAKER, {}, { state: "paused" }],
  ["media_player.media_next_track", SPEAKER, {}, { state: "playing", attributes: { media_title: "Tides", media_position: 0 } }],
  ["media_player.media_previous_track", SPEAKER, {}, { state: "playing", attributes: { media_title: "Holocene", media_position: 0 } }],
  ["media_player.media_seek", SPEAKER, { seek_position: 151 }, { attributes: { media_position: 151 } }],
  ["media_player.turn_on", TV, {}, { state: "idle" }],
  ["media_player.turn_off", SPEAKER, {}, { state: "off" }],
  ["media_player.turn_off", TV, {}, { state: "off" }],
  ["media_player.volume_set", SPEAKER, { volume_level: 0.6 }, { attributes: { volume_level: 0.6 } }],
  ["media_player.volume_up", SPEAKER, {}, { attributes: { volume_level: 0.55 } }],
  ["media_player.volume_down", SPEAKER, {}, { attributes: { volume_level: 0.35 } }],
  ["media_player.volume_mute", SPEAKER, { is_volume_muted: true }, { attributes: { is_volume_muted: true } }],
  ["media_player.select_source", SPEAKER, { source: "Radio" }, { attributes: { source: "Radio" } }],
  ["number.set_value", "number.nursery_volume", { value: 40 }, { state: "40" }],
  ["vacuum.start", ROBOT, {}, { state: "cleaning" }],
  ["vacuum.pause", "vacuum.upstairs_vacuum", {}, { state: "paused" }],
  ["vacuum.return_to_base", "vacuum.upstairs_vacuum", {}, { state: "returning" }],
  ["vacuum.locate", ROBOT, {}, { state: "docked" }],
  ["vacuum.set_fan_speed", ROBOT, { fan_speed: "turbo" }, { state: "docked", attributes: { fan_speed: "turbo" } }],
  ["valve.open_valve", BEDS, {}, { state: "open", attributes: { current_position: 100 } }],
  ["valve.close_valve", BEDS, {}, { state: "closed", attributes: { current_position: 0 } }],
  ["valve.close_valve", "valve.water_main", {}, { state: "closed" }],
  ["valve.stop_valve", BEDS, {}, { state: "open", attributes: { current_position: 60 } }],
  ["valve.set_valve_position", BEDS, { position: 25 }, { state: "open", attributes: { current_position: 25 } }],
  ["valve.set_valve_position", BEDS, { position: 0 }, { state: "closed", attributes: { current_position: 0 } }],
];

/** What a service refuses, as Home Assistant would: data out of range, or an entity that can't do it. */
const REFUSED: Array<[service: string, entity: string, data: Data]> = [
  ["fan.set_percentage", TOWER, { percentage: 140 }],
  ["fan.set_preset_mode", TOWER, { preset_mode: "turbo" }],
  ["fan.oscillate", TOWER, { oscillating: "yes" }],
  ["fan.set_direction", TOWER, { direction: "up" }],
  ["dyson_local.set_angle", PURIFIER, { angle_low: 0, angle_high: 400 }],
  ["number.set_value", "number.living_room_hot_cool_oscillation_angle", { value: 10 }],
  ["climate.set_temperature", HOT_COOL, { temperature: 60 }],
  ["button.press", demo.GUEST_WIFI_DEMO_ID, {}],
  ["media_player.media_stop", SPEAKER, {}],
  ["media_player.media_play", TV, {}],
  ["media_player.media_seek", SPEAKER, { seek_position: 999 }],
  ["media_player.media_seek", TV, { seek_position: 10 }],
  ["media_player.select_source", SPEAKER, { source: "Vinyl" }],
  ["number.set_value", "number.nursery_volume", { value: "loud" }],
  ["input_boolean.turn_on", "input_boolean.guest_mode", {}],
  ["vacuum.locate", "vacuum.upstairs_vacuum", {}],
  ["vacuum.set_fan_speed", ROBOT, { fan_speed: "max" }],
];

/** Entities no service row names, which the connected cards and their companions read, with their seeded state. */
const READ: Record<string, string> = {
  "sensor.living_room_temperature": "21.4", "sensor.living_room_humidity": "44", "sensor.living_room_battery": "82",
  "binary_sensor.patio_door": "off", "binary_sensor.bedroom_window": "on", "sensor.patio_door_battery": "64", "sensor.front_door_battery": "12",
  "sensor.living_room_co2": "650", "sensor.house_energy": "1523.3", "sensor.grid_power": "-1240",
  "calendar.school": "off", "camera.front_door": "idle", "camera.nursery": "recording",
  "sensor.bedroom_purifier_pm_2_5": "8", "switch.bedroom_purifier_night_mode": "off", "fan.bathroom_extractor": "off",
  "sensor.owlet_sock_ac000w0123_sleep_state": "deep_sleep", "sensor.owlet_sock_ac000w0123_heart_rate": "121", "sensor.owlet_sock_ac000w0123_o2_saturation": "98",
};

const domainOf = (id: string) => id.slice(0, id.indexOf("."));
const call = (transport: HaTransport, service: string, entity_id: string, data: Data = {}) =>
  transport.callService(domainOf(service), service.slice(service.indexOf(".") + 1), { entity_id, ...data });

/** A transport, listened to, with what it was built from. */
async function open(create: () => HaTransport) {
  vi.mocked(createDemoTransport).mockClear();
  const transport = create();
  const options = vi.mocked(createDemoTransport).mock.lastCall![0];
  const seen: { latest: HassEntities } = { latest: {} };
  const stop = transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  return { transport, seen, stop, ...options };
}

/** Every change to try on a transport: its rows, and each on/off entity's three services where it answers them. */
function changesOf({ seed, services }: Pick<DemoTransportOptions, "seed" | "services">): Change[] {
  const rows = CHANGES.filter(([service, id]) => id in seed && service in services);
  const onOff = Object.values(seed).filter(({ state }) => state === "on" || state === "off").flatMap(({ entity_id: id, state }): Change[] => [
    [`${domainOf(id)}.toggle`, id, {}, { state: state === "on" ? "off" : "on" }],
    [`${domainOf(id)}.turn_on`, id, {}, { state: "on" }],
    [`${domainOf(id)}.turn_off`, id, {}, { state: "off" }],
  ]);
  return [...rows, ...onOff.filter(([service, id]) => service in services && !rows.some((row) => row[0] === service && row[1] === id))];
}

/** Send one change and hold what it leaves, Home Assistant's stamps, and that nothing else moved. */
async function makes(create: () => HaTransport, [service, id, data, leaves, movesOthers]: Change) {
  const { transport, seen, seed, stop } = await open(create);
  const answer = await call(transport, service, id, data);
  const { [id]: after, ...others } = seen.latest;
  const { [id]: before, ...othersBefore } = seed;
  const said = `${service} on ${id}`;
  if (answer && typeof answer === "object" && "response" in answer) expect(seen.latest, said).toEqual(seed);
  else {
    expect(after, said).toMatchObject(leaves);
    expect(after.last_updated, `${said} stamps the update`).not.toBe(before.last_updated);
    expect(after.last_changed !== before.last_changed, `${said} stamps a change only of the state`).toBe(after.state !== before.state);
    if (!movesOthers) expect(others, `${said} moves nothing else`).toEqual(othersBefore);
  }
  stop();
}

/** Every domain's transport, as the barrel exports it (`house.test.ts` holds the house to the same list). */
const transports = Object.entries(demo)
  .filter(([name]) => /^createDemo\w*HaTransport$/.test(name))
  .map(([name, create]) => [name, create as () => HaTransport] as const);

describe.each(transports)("%s", (name, create) => {
  let opened: Awaited<ReturnType<typeof open>>;
  let ids: string[];
  beforeAll(async () => {
    opened = await open(create);
    ids = Object.keys(opened.seed);
    opened.stop();
  });

  it("publishes its seed", () => {
    expect(ids.length).toBeGreaterThan(0);
    expect(opened.seen.latest).toEqual(opened.seed);
    for (const [id, entity] of Object.entries(opened.seen.latest)) expect(entity).toMatchObject({ entity_id: id, state: expect.stringMatching(/./), attributes: { friendly_name: expect.stringMatching(/./) } });
  });

  it("answers today's history, leaving out an entity it doesn't hold", async () => {
    const read = (payload: Data) => opened.transport.sendMessage!("history/history_during_period", payload);
    const history = await read({ entity_ids: [...ids, "sensor.nowhere"] }) as Record<string, Array<{ s: string; a: Data; lu: number }>>;
    // The recorder keeps a sock's vitals; its alerts have no history of their own here.
    expect(Object.keys(history)).toEqual(name === "createDemoOwletHaTransport" ? ids.filter((id) => /^sensor\./.test(id)) : ids);
    const midnight = new Date().setHours(0, 0, 0, 0) / 1000;
    for (const [id, rows] of Object.entries(history)) {
      expect(rows.length, id).toBeGreaterThan(1);
      for (const row of rows) expect(row, id).toEqual({ s: expect.any(String), a: expect.objectContaining({ friendly_name: expect.any(String) }), lu: expect.any(Number) });
      const times = rows.map((row) => row.lu);
      expect(times, `${id} in order`).toEqual([...times].sort((a, b) => a - b));
      expect(times[0], `${id} from today`).toBeGreaterThanOrEqual(midnight);
    }
    await expect(read({})).rejects.toThrow("entity_ids missing");
  });

  it("answers the registries, which name every entity's area, and no other command", async () => {
    const send = (type: string) => opened.transport.sendMessage!(type);
    const areas = areaNamesFromRegistries(await send("config/entity_registry/list_for_display"), await send("config/device_registry/list"), await send("config/area_registry/list"));
    expect(ids.map((id) => areas.get(id))).toEqual(ids.map(() => "Living room"));
    await expect(send("config/something_else/list")).rejects.toThrow("Unsupported demo command");
  });

  it("makes the change of every service it answers", async () => {
    const changes = changesOf(opened);
    for (const change of changes) await makes(create, change);
    const held = new Set([...changes, ...REFUSED.filter(([, id]) => id in opened.seed)].map(([service]) => service));
    const answered = Object.keys(opened.services).filter((service) => ids.some((id) => domainOf(id) === domainOf(service)));
    expect(answered.filter((service) => !held.has(service)), "add a row to CHANGES for each").toEqual([]);
  });

  it("refuses other domains, services, entities and data, and changes nothing", async () => {
    const { transport, seen, seed, services, refuse, stop } = await open(create);
    const said = refuse ? /read-only/ : /Unsupported demo service/;
    await expect(call(transport, "other_domain.toggle", ids[0])).rejects.toThrow(said);
    await expect(call(transport, `${domainOf(ids[0])}.explode`, ids[0])).rejects.toThrow(said);
    for (const service of Object.keys(services)) await expect(call(transport, service, `${domainOf(service)}.missing`), service).rejects.toThrow("Demo entity not found");
    for (const [service, id, data] of REFUSED.filter(([, id]) => id in seed)) await expect(call(transport, service, id, data), `${service} on ${id}`).rejects.toThrow();
    expect(seen.latest).toEqual(seed);
    stop();
  });
});

describe("the demo transports together", () => {
  it("hold every entity the rows and the cards' companions name", async () => {
    const house: HassEntities = {};
    for (const [, create] of transports) Object.assign(house, (await open(create)).seed);
    expect(Object.fromEntries(Object.keys(READ).map((id) => [id, (house[id] as HassEntity | undefined)?.state]))).toEqual(READ);
    expect([...CHANGES, ...REFUSED].map(([, id]) => id).filter((id) => !(id in house))).toEqual([]);
  });

  it("share one that answers any domain's services alike on the entities it is seeded with", async () => {
    const every = await open(demo.createDemoHaTransport);
    const domains = [];
    for (const [name, create] of transports) {
      const own = await open(create);
      const services = Object.keys(own.services);
      if (!services.length || services.some((service) => !(service in every.services))) continue;
      domains.push(name);
      for (const change of changesOf(own)) await makes(() => demo.createDemoHaTransport(own.seed), change);
    }
    expect(domains).toEqual(expect.arrayContaining(["createDemoAlarmHaTransport", "createDemoCoverHaTransport", "createDemoFanHaTransport", "createDemoHumidifierHaTransport", "createDemoSoundHaTransport", "createDemoToggleHaTransport"]));
  });
});
