import { asksFirst, waitingFor } from "../guard";
import { CLASS_LABEL, coverAskOpens, openness, slatsBy } from "./position";
import type { CoverAction, CoverAsk, CoverEntity } from "./types";

/** Whether it lets anything through: a position above closed, or open by its state. Never while unavailable. */
export const isOpen = (e: Pick<CoverEntity, "state" | "position">) => e.state !== "unavailable" && (openness(e as CoverEntity) > 0 || e.state === "open");

/**
 * Its state in words, the same on every card and in every skin: the verb while it travels (Opening, Closing), Unknown
 * while Home Assistant can drive it but hasn't said where it is, else Open or Closed; Unavailable while it is.
 */
export function coverWord(e: Pick<CoverEntity, "state" | "position">): string {
  if (e.state === "unavailable") return "Unavailable";
  if (e.state === "opening") return "Opening";
  if (e.state === "closing") return "Closing";
  if (e.state === "unknown") return "Unknown";
  return isOpen(e) ? "Open" : "Closed";
}

/** A position in words, for screen readers and a position's value: "Closed", "Half open", "40% open", "Open". */
export const positionText = (v: number) => (v === 0 ? "Closed" : v === 100 ? "Open" : v === 50 ? "Half open" : `${v}% open`);

/** Label the slats separately from the blind's height. Travel takes precedence. */
export const slatSetting = (e: CoverEntity) =>
  (e.state === "open" || e.state === "closed") && slatsBy(e) && e.tilt != null ? `Slats ${Math.round(e.tilt)}%` : undefined;

/** A blind's slats, closed to open, as the sheet's choices name them. */
export const SLAT_POSITIONS = [
  { value: 0, label: "Closed" },
  { value: 50, label: "Angled" },
  { value: 100, label: "Open" },
];

/** Slats that only open and close (`slatsBy` is `ends`): the two choices `onSetTilt` takes. */
export const SLAT_ENDS = [
  { value: 0, label: "Closed" },
  { value: 100, label: "Open" },
];

/** The warning's word for a door left open: 13 characters at most, so a row keeps it whole. */
export const LEFT_OPEN_WORD = "Open";

/**
 * A door left open as a card prints it, with since when: "Open since 18:30", or "Open". The same words for a garage
 * door's `cover` and its `binary_sensor` (spec/cards.md → the same physical thing gets the same warning).
 */
export const leftOpenText = (lastChanged?: string) => `${LEFT_OPEN_WORD}${lastChanged ? ` since ${lastChanged}` : ""}`;

const VERB: Record<CoverAction, string> = { open: "Open", close: "Close" };

/**
 * The question a garage door, door or gate asks before it moves (`coverAsksFirst`), naming it: "Close Garage door?",
 * and for a position between its ends, "Move Front gate to 40%?".
 */
export const coverQuestion = (action: CoverAsk, name: string) => (typeof action === "string" ? `${VERB[action]} ${name}?` : `Move ${name} to ${action.position}%?`);

/**
 * What answering yes means, under the question: it moves now, who that lets in or what it could close on (a position
 * says which by where it is going); where it is isn't known (`unknown`), and it can't be stopped from here when it
 * can't stop.
 */
export function coverAskDetail(action: CoverAsk, e: Pick<CoverEntity, "state" | "supportsStop" | "position">): string {
  return [
    coverAskOpens(action, e) ? "It opens now, and anyone outside can come in." : "It closes now. Check nothing is in its way.",
    e.state === "unknown" ? "Where it is isn't known." : null,
    e.supportsStop ? null : "It can't be stopped from here.",
  ].filter(Boolean).join(" ");
}

/**
 * The yes, saying what happens: naming the thing it moves, never a bare Close beside the details' own close ("Close
 * garage door", "Open gate"), or where it goes ("Move to 40%").
 */
export const coverAskAction = (action: CoverAsk, e: Pick<CoverEntity, "deviceClass">) =>
  typeof action === "string" ? `${VERB[action]} ${CLASS_LABEL[e.deviceClass].toLowerCase()}` : `Move to ${action.position}%`;

/** What the details say while the yes is on its way, naming the thing: "Waiting for the garage door". A skin adds its end punctuation. */
export const coverAskWaiting = (e: Pick<CoverEntity, "deviceClass">) => waitingFor(CLASS_LABEL[e.deviceClass].toLowerCase());

/** The details' line for a cover that asks first, so the rule can be learnt there. */
export const COVER_ASKS_HINT = asksFirst(["Opening", "closing"])!;
