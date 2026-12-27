import { eitherWay } from "../assumed";
import { openness } from "../cover/position";
import type { ValveAsk, ValveEntity } from "./types";

type Can = Pick<ValveEntity, "supportsOpen" | "supportsClose" | "supportsPosition">;

/** Whether it can be opened: by `open_valve`, else by its position. */
export const canOpen = (e: Can) => e.supportsOpen || e.supportsPosition;

/** Whether it can be closed: by `close_valve`, else by its position. */
export const canClose = (e: Can) => e.supportsClose || e.supportsPosition;

/**
 * Whether opening it asks first: a gas valve that can be opened from here, since gas let out by a stray press is a
 * danger. Setting its position asks too, except to closed. Closing any valve, the safe direction, is one press, and so
 * is all a water valve does: Home Assistant's class can't tell a house's shut-off from a garden's irrigation
 * (spec/cards.md → Using the valve card).
 */
export const valveAsksFirst = (e: Pick<ValveEntity, "deviceClass"> & Can) => e.deviceClass === "gas" && canOpen(e);

/** Whether its position is a level to set: one it takes, and reports. */
export const hasSettablePosition = (e: ValveEntity) => e.state !== "unavailable" && e.supportsPosition && e.position != null;

/** Whether opening it does something now: it isn't fully open or on its way there, or where it is isn't sure. */
export const opensNow = (e: ValveEntity) => e.state !== "unavailable" && canOpen(e)
  && (eitherWay(e) || e.state === "closed" || e.state === "closing" || (e.state === "open" && e.position != null && e.position < 100));

/** Whether closing it does something now: it isn't closed or on its way there, or where it is isn't sure. */
export const closesNow = (e: ValveEntity) => e.state !== "unavailable" && canClose(e)
  && (eitherWay(e) || e.state === "open" || e.state === "opening");

/**
 * What its one press does now, as Home Assistant's own toggle does: stops it on its way where it stops; else closes it
 * while it is open or opening, and opens it otherwise; else the one end that acts. Nothing where neither does (one that
 * only closes, closed; one that is only read), and then a skin draws it as a reading.
 */
export function valvePress(e: ValveEntity): "stop" | "open" | "close" | undefined {
  if ((e.state === "opening" || e.state === "closing") && e.supportsStop) return "stop";
  const opens = opensNow(e) && "open";
  const closes = closesNow(e) && "close";
  return (e.state === "open" || e.state === "opening" ? closes || opens : opens || closes) || undefined;
}

/** What setting a gas valve's position asks: at the top, to open it; between its ends, to set it there. */
export const valveAskTo = (position: number): ValveAsk => (position >= 100 ? "open" : { position });

/** Where a position that asks first is drawn while it is asked. */
export const valveAskPosition = (ask: ValveAsk) => (ask === "open" ? 100 : ask.position);

/** Whether the question no longer stands: it went unavailable, or it got there by itself (done elsewhere counts). */
export function valveAskSettled(ask: ValveAsk, e: Pick<ValveEntity, "state" | "position">): boolean {
  if (e.state === "unavailable") return true;
  if (ask === "open") return e.state === "opening" || (e.state === "open" && (e.position ?? 100) >= 100);
  return e.position === ask.position;
}

/** Whether answering yes lets more through than now. */
export const valveAskOpens = (ask: ValveAsk, e: Pick<ValveEntity, "state" | "position">) => ask === "open" || ask.position > openness(e);
