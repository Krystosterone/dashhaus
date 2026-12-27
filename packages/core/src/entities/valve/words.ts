import { coverWord } from "../cover/words";
import { asksFirst, waitingFor } from "../guard";
import { hasSettablePosition, valveAskOpens } from "./position";
import type { ValveAsk, ValveClass, ValveEntity } from "./types";

/** Each device class in words; `VALVE_LABEL` where Home Assistant gives none. */
export const VALVE_CLASS_LABEL: Record<ValveClass, string> = { water: "Water valve", gas: "Gas valve" };
export const VALVE_LABEL = "Valve";
export const valveKind = (e: Pick<ValveEntity, "deviceClass">) => (e.deviceClass ? VALVE_CLASS_LABEL[e.deviceClass] : VALVE_LABEL);

/** Its state in words, a cover's own: Open, Closed, the verb while it travels, Unknown, or Unavailable. */
export const valveWord = (e: Pick<ValveEntity, "state" | "position">): string => coverWord(e);

/** The state with how far open it is where it says, as a control's words: "Open · 40%", "Closing · 35%", "Closed". */
export function valveText(e: Pick<ValveEntity, "state" | "position">): string {
  const at = e.position == null ? undefined : Math.round(e.position);
  const moving = e.state === "opening" || e.state === "closing";
  const partly = at != null && at > 0 && at < 100;
  return at != null && (moving || (e.state === "open" && partly)) ? `${valveWord(e)} · ${at}%` : valveWord(e);
}

/** The question a gas valve asks before it opens: "Open Hob gas?", "Set Hob gas to 40%?". */
export const valveQuestion = (ask: ValveAsk, name: string) => (ask === "open" ? `Open ${name}?` : `Set ${name} to ${ask.position}%?`);

/** What answering yes means: whether more gas flows, whether where it is is known, and whether it can be stopped. */
export function valveAskDetail(ask: ValveAsk, e: Pick<ValveEntity, "state" | "position" | "supportsStop">): string {
  return [
    valveAskOpens(ask, e) ? "Gas flows as soon as it opens. Check nothing is left on." : "It lets less gas through.",
    e.state === "unknown" ? "Where it is isn't known." : null,
    e.supportsStop ? null : "It can't be stopped from here.",
  ].filter(Boolean).join(" ");
}

/** The yes, saying what happens: "Open valve", "Set to 40%". */
export const valveAskAction = (ask: ValveAsk) => (ask === "open" ? "Open valve" : `Set to ${ask.position}%`);

/** What the details say while the yes is on its way. A skin adds its end punctuation. */
export const VALVE_ASK_WAITING = waitingFor("valve");

/** The details' line for a gas valve: "Opening asks first.", with its position where that is set too. */
export const valveAsksHint = (e: ValveEntity) => asksFirst(["Opening", hasSettablePosition(e) && "setting its position"])!;
