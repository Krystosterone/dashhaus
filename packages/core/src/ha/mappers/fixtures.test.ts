import { describe, expect, it } from "vitest";
import type { HassEntities, HassEntity } from "../types";
import { formatHaTime } from "../time";
import lock from "../fixtures/lock.json";
import fan from "../fixtures/fan.json";
import guestWifi from "../fixtures/guestWifi.json";
import binarySensor from "../fixtures/binarySensor.json";
import camera from "../fixtures/camera.json";
import mediaPlayer from "../fixtures/mediaPlayer.json";
import numeric from "../fixtures/numeric.json";
import vacuum from "../fixtures/vacuum.json";
import calendar from "../fixtures/calendar.json";
import sun from "../fixtures/sun.json";
import dyson from "../fixtures/dyson.json";
import valve from "../fixtures/valve.json";
// new-card: fixture imports
import alarm from "../fixtures/alarm.json";
import climate from "../fixtures/climate.json";
import cover from "../fixtures/cover.json";
import light from "../fixtures/light.json";
import sensor from "../fixtures/sensor.json";
import toggle from "../fixtures/toggle.json";
import weather from "../fixtures/weather.json";
import owlet from "../fixtures/owlet.json";
import humidifier from "../fixtures/humidifier.json";
import sound from "../fixtures/sound.json";
import { lockFromHass } from "./lock";
import { fanFromHass } from "./fan";
import { guestWifiFromHass } from "./guestWifi";
import { binarySensorFromHass } from "./binarySensor";
import { cameraFromHass } from "./camera";
import { mediaPlayerFromHass } from "./mediaPlayer";
import { numericFromHass } from "./numeric";
import { vacuumFromHass } from "./vacuum";
import { calendarFromHass } from "./calendar";
import { sunFromHass } from "./sun";
import { dysonFromHass } from "./dyson";
import { valveFromHass } from "./valve";
// new-card: mapper imports
import { alarmFromHass } from "./alarm";
import { climateFromHass } from "./climate";
import { coverFromHass } from "./cover";
import { lightFromHass } from "./light";
import { sensorFromHass } from "./sensor";
import { toggleFromHass } from "./toggle";
import { weatherFromHass } from "./weather";
import { owletFromHass } from "./owlet";
import { humidifierFromHass } from "./humidifier";
import { soundFromHass } from "./sound";

type Options = { name?: string; area?: string; lastSeen?: string; now?: Date; hourCycle?: "h23" };
type Mapped = { entityId: string; name: string; state: string; area?: string; lastChanged?: string; lastUpdated?: string; lastSeen?: string };
type Mapper = (raw: HassEntity | undefined, entityId: string, options?: Options) => Mapped;

/**
 * Raw-state fixtures per domain, run through the real mapper, and what every mapper does alike.
 *
 * - `keepsState`: the model reuses HA's state string.
 * - `keepsUnknown`: `unknown` stays its own state, one the card can still drive; elsewhere it is unavailable.
 * - `named`: the name it draws without the host's, where it isn't the friendly name or, with none, the entity id.
 * - `seenByHost`: only the host says when it was last seen; elsewhere a `last_seen` attribute does too.
 * - `noArea`: its model has no area.
 */
const domains: Array<{
  domain: string; fixture: HassEntities; map: Mapper; keepsState: boolean; keepsUnknown?: boolean;
  named?: (friendly: string, entityId: string) => string; seenByHost?: true; noArea?: true;
}> = [
  { domain: "light", fixture: light, map: lightFromHass, keepsState: true, keepsUnknown: true },
  { domain: "climate", fixture: climate, map: climateFromHass, keepsState: true },
  { domain: "sensor", fixture: sensor, map: sensorFromHass, keepsState: false },
  { domain: "weather", fixture: weather, map: weatherFromHass, keepsState: true, noArea: true },
  { domain: "cover", fixture: cover, map: coverFromHass, keepsState: true, keepsUnknown: true },
  { domain: "toggle", fixture: toggle, map: toggleFromHass, keepsState: true, keepsUnknown: true },
  { domain: "alarm_control_panel", fixture: alarm, map: alarmFromHass, keepsState: true },
  { domain: "owlet sleep state", fixture: owlet, map: owletFromHass, keepsState: true, named: (friendly, id) => friendly.replace(/ Sleep state$/, "") || id, seenByHost: true },
  { domain: "humidifier", fixture: humidifier, map: humidifierFromHass, keepsState: true },
  { domain: "sound", fixture: sound, map: soundFromHass, keepsState: true },
  { domain: "lock", fixture: lock, map: lockFromHass, keepsState: true },
  { domain: "fan", fixture: fan, map: fanFromHass, keepsState: true, keepsUnknown: true },
  { domain: "guest wifi", fixture: guestWifi, map: guestWifiFromHass, keepsState: false, named: () => "Guest Wi-Fi", seenByHost: true },
  { domain: "binary sensor", fixture: binarySensor, map: binarySensorFromHass, keepsState: true },
  { domain: "camera", fixture: camera, map: cameraFromHass, keepsState: true, seenByHost: true },
  { domain: "media player", fixture: mediaPlayer, map: mediaPlayerFromHass, keepsState: true },
  { domain: "numeric", fixture: numeric, map: numericFromHass, keepsState: false },
  { domain: "vacuum", fixture: vacuum, map: vacuumFromHass, keepsState: true },
  { domain: "calendar", fixture: calendar, map: calendarFromHass, keepsState: false, seenByHost: true },
  { domain: "sun", fixture: sun, map: sunFromHass, keepsState: false, seenByHost: true },
  { domain: "dyson", fixture: dyson, map: dysonFromHass, keepsState: true },
  { domain: "valve", fixture: valve, map: valveFromHass, keepsState: true, keepsUnknown: true },
  // new-card: fixtures
];

const now = new Date("2026-10-19T12:00:00Z");
const stamp = "2026-10-19T10:00:00Z";

describe.each(domains)("$domain", ({ fixture, map, keepsState, keepsUnknown, named = (friendly, id) => friendly || id, seenByHost, noArea }) => {
  const entries = Object.entries(fixture);

  it("covers the unknown and unavailable states", () => {
    const states = entries.map(([, raw]) => raw.state);
    expect(states).toContain("unknown");
    expect(states).toContain("unavailable");
  });

  it.each(entries)("maps %s", (entityId, raw) => {
    expect(raw.entity_id).toBe(entityId);
    const mapped = map(raw, entityId);
    expect(mapped.entityId).toBe(entityId);
    expect(mapped.name.length).toBeGreaterThan(0);
    if (raw.state === "unknown" && keepsUnknown) {
      expect(mapped.state).toBe("unknown");
    } else if (raw.state === "unknown" || raw.state === "unavailable") {
      expect(mapped.state).toBe("unavailable");
    } else if (keepsState) {
      expect(mapped.state).toBe(raw.state);
    } else {
      expect(mapped.state).not.toBe("unavailable");
    }
  });

  // Its first entity that says something, stamped alike, its own pull time (guest Wi-Fi's) left out.
  const raw = { ...entries.find(([, e]) => e.state !== "unknown" && e.state !== "unavailable")![1], last_changed: stamp, last_updated: stamp };
  const id = raw.entity_id;
  const as = (change: Partial<HassEntity>, options?: Options) =>
    map({ ...raw, ...change, attributes: { ...raw.attributes, last_pull: undefined, ...change.attributes } }, id, { now, hourCycle: "h23", ...options });

  it("is named by its host, else by Home Assistant, and passes the area on", () => {
    const friendly = String(raw.attributes.friendly_name);
    expect(as({}, { area: "Upstairs" })).toMatchObject({ entityId: id, name: named(friendly, id), ...(noArea ? {} : { area: "Upstairs" }) });
    expect(as({}, { name: "Ours" }).name).toBe("Ours");
    expect(as({ attributes: { friendly_name: "" } }).name).toBe(named("", id));
  });

  it("keeps a missing entity unavailable under its id", () => {
    const missing = map(undefined, "x.missing");
    expect(missing).toMatchObject({ entityId: "x.missing", name: named("", "x.missing"), state: "unavailable" });
    expect(missing.lastSeen).toBeUndefined();
    expect(map(undefined, "x.missing", { name: "Ours" }).name).toBe("Ours");
  });

  it("says when it changed or reported, never from an impossible date", () => {
    const when = ({ lastChanged, lastUpdated }: Mapped) => [lastChanged, lastUpdated].filter((time) => time !== undefined);
    expect(new Set(when(as({})))).toEqual(new Set([formatHaTime(stamp, now, "h23")]));
    const impossible = "2026-02-31T10:00:00Z";
    expect(when(as({ last_changed: impossible, last_updated: impossible }))).toEqual([]);
  });

  it("says when it was last seen only while unavailable, the host's word first", () => {
    const attributes = { last_seen: "2026-10-19T08:20:00Z" };
    for (const state of [raw.state, ...(keepsUnknown ? ["unknown"] : [])]) expect(as({ state, attributes }, { lastSeen: "07:00" }).lastSeen).toBeUndefined();
    expect(as({ state: "unavailable", attributes }, { lastSeen: "07:00" }).lastSeen).toBe("07:00");
    expect(as({ state: "unavailable", attributes }).lastSeen).toBe(seenByHost ? undefined : formatHaTime(attributes.last_seen, now, "h23"));
    expect(as({ state: "unavailable" }).lastSeen).toBeUndefined();
  });
});
