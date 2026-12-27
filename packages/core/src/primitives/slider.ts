import { useRef } from "react";
import type { ChangeEvent, KeyboardEvent, PointerEvent } from "react";
import { useAsked } from "./asked";

/** A sideways move past this, in px, makes a press a drag. */
const DRAG_SLOP = 4;

/** Pointer x to a 0-1 position along a track whose usable length is the box minus `inset` on each side. */
export const trackPos = (clientX: number, r: DOMRect, inset: number) =>
  Math.min(1, Math.max(0, (clientX - r.left - inset) / Math.max(1, r.width - inset * 2)));

/** The keys that raise a range's value. */
const RAISES = new Set(["ArrowRight", "ArrowUp", "PageUp", "End"]);

/** Keyboard value for a range whose reported endpoints may not align to its step: steps go from the value. */
export function rangeKeyValue(event: KeyboardEvent, value: number, min: number, max: number, step: number) {
  let next: number;
  switch (event.key) {
    case "ArrowLeft":
    case "ArrowDown": next = value - step; break;
    case "ArrowRight":
    case "ArrowUp": next = value + step; break;
    case "PageDown": next = value - step * 10; break;
    case "PageUp": next = value + step * 10; break;
    case "Home": next = min; break;
    case "End": next = max; break;
    default: return undefined;
  }
  event.preventDefault();
  return clamp(Number(next.toFixed(4)), min, max);
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const fixed = (x: number) => Number(x.toFixed(4));

/**
 * The hidden input's own ends: a grid of `step` through the value, reaching at or past both of the range's, so the
 * value always sits on the input's grid. The browser then never rounds it, and an assistive swipe moves it one step
 * from where it is, as a key does; a step past an end is brought back to it.
 */
export function inputRange(value: number, min: number, max: number, step: number) {
  const below = Math.ceil(fixed((value - min) / step));
  const above = Math.ceil(fixed((Math.max(max, min + step) - value) / step));
  return { min: fixed(value - below * step), max: fixed(value + above * step) };
}

/** The thumb's half width in px, fixed or measured from the drawn track. */
type Inset<T> = number | ((root: T) => number);

/**
 * The pointer gesture every track shares.
 *
 * - Mouse: the value jumps on press. Touch and pen: on a tap, or on the first sideways move, so a vertical scroll
 *   that starts on the track never changes anything (the hit layer sets touch-action: pan-y and the browser
 *   cancels the pointer when it takes the scroll).
 * - A jump animates (the root gets `data-anim`, which CSS uses to turn transitions on). Dragging and keyboard
 *   steps do not: the value follows the finger, and keys repeat too often to animate.
 * - One pointer at a time.
 */
function useTrackGesture<T extends HTMLElement>(pick: (clientX: number, root: T, phase: "jump" | "drag", x0: number) => void, onEnd?: () => void) {
  const ref = useRef<T>(null);
  const g = useRef<{ id: number; x0: number; moved: boolean; touch: boolean } | null>(null);

  const anim = (on: boolean) => {
    const el = ref.current;
    if (!el) return;
    if (on) el.setAttribute("data-anim", "");
    else el.removeAttribute("data-anim");
  };

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (g.current || e.button > 0 || !ref.current) return;
      const touch = e.pointerType !== "mouse";
      g.current = { id: e.pointerId, x0: e.clientX, moved: false, touch };
      e.currentTarget.setPointerCapture(e.pointerId);
      if (!touch) { anim(true); pick(e.clientX, ref.current, "jump", e.clientX); }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = g.current;
      if (!s || e.pointerId !== s.id || !ref.current) return;
      if (!s.moved) {
        if (Math.abs(e.clientX - s.x0) < DRAG_SLOP) return;
        s.moved = true;
        anim(false);
      }
      pick(e.clientX, ref.current, "drag", s.x0);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const s = g.current;
      if (!s || e.pointerId !== s.id) return;
      g.current = null;
      if (s.touch && !s.moved && ref.current) { anim(true); pick(e.clientX, ref.current, "jump", e.clientX); }
      onEnd?.();
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (g.current?.id !== e.pointerId) return;
      g.current = null;
      onEnd?.();
    },
  };

  return { ref, handlers, still: () => anim(false) };
}

/** How a slider's keys step and settle: where they step from, and one that commits once (`onCommit`). */
interface Settle {
  /** A key that raises it, at the high end it already sits at, still reports (`reportUnchanged`). */
  wakes?: boolean;
  /** Where the value is now, asked for or run on by itself: keys step from it. Default the value as drawn. */
  current?: () => number;
  /** A key step set this: it is committed on key up, so a held arrow commits once. */
  keyed?: (value: number) => void;
  /** A key was let go. */
  keyUp?: () => void;
  /** A native change no key started (an assistive swipe): committed at once. */
  swiped?: (value: number) => void;
}

/**
 * The native range input that carries keyboard and screen readers under a track's hit layer. Keys step from the
 * current value, so a range whose reported ends don't divide by its step keeps both ends. The input always keeps its
 * native step, on a grid through the value (`inputRange`), so assistive tech steps it by one step from the value too,
 * whether or not the value, or an end, sits on the step's grid counted from `min` (a track's position never does).
 */
function rangeInput(value: number, valueText: string, min: number, max: number, step: number, disabled: boolean | undefined, still: () => void, set: (v: number) => void, settle: Settle = {}) {
  return {
    type: "range" as const,
    ...inputRange(value, min, max, step),
    step,
    value,
    "aria-valuetext": valueText,
    disabled,
    onKeyDown: (event: KeyboardEvent) => {
      still();
      const from = settle.current ? clamp(settle.current(), min, max) : value;
      const next = rangeKeyValue(event, from, min, max, step);
      if (next == null || (next === from && !(settle.wakes && RAISES.has(event.key)))) return;
      set(next);
      settle.keyed?.(next);
    },
    ...(settle.keyUp && { onKeyUp: settle.keyUp }),
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const next = clamp(Number(event.target.value), min, max);
      set(next);
      settle.swiped?.(next);
    },
  };
}

export interface SliderOptions<T extends HTMLElement> {
  /** The value as reported: where the thumb sits until the slider asks for another. */
  value: number;
  /** The low end. */
  min: number;
  /** The high end. */
  max: number;
  /** The step a pointer snaps to, counted from min. */
  step?: number;
  /** The thumb's half width: the track's usable length is its box less this on each side. */
  inset: Inset<T>;
  /** No input at all. */
  disabled?: boolean;
  /** Where a pointer x lies along the track, 0-1. Default: left to right over the box less `inset` each side. */
  along?: (clientX: number, rect: DOMRect, inset: number) => number;
  /** A pointer value onto the grid. Default: the nearest step counted from `min`. The result is kept in range. */
  snap?: (raw: number) => number;
  /** A tap where the thumb already sits, or a key raising it past its high end, still reports, e.g. so a light that's off turns on at its level. */
  reportUnchanged?: boolean;
  /** What the value means, read out for it ("Off. Last set to 40 percent"). */
  valueText: (value: number) => string;
  /**
   * Called with each new value: every pointer move and key step, so a card can draw it as it goes. It may return its
   * answer, as Home Assistant's handlers do: a promise says when the value was taken, and `"failed"`, `false` or a
   * throw that it was refused, now or later, which puts the thumb back where the entity is.
   */
  onChange: (value: number) => unknown;
  /**
   * Called once when a gesture ends, with its last value: pointer up (or cancel) after a jump or a drag, and nothing
   * when it picked nothing; key up after key steps, so a held arrow commits once; at once for a native change no key
   * started (an assistive swipe). For a value set once, on release (a track's position), while `onChange` draws the
   * draft.
   */
  onCommit?: (value: number) => void;
  /**
   * Where the value is now, for one that moves on by itself (a track's position): key steps start from it, not from
   * the value as of the last render.
   */
  current?: () => number;
}

/**
 * A one-value slider's behaviour, for any skin to draw. Spread `rootProps` on the track's box (it gets
 * `data-anim` while a jump animates), `hitProps` on a layer over it that takes the pointer (tap anywhere, or
 * drag; it leaves vertical swipes to the page), and `inputProps` on a visually hidden `<input>`, which carries the
 * keyboard and screen readers: give it its id and label. `fraction(v)` places a value along the track, 0-1.
 *
 * `value` is where the thumb goes, and `reported` what to print. They differ only while a new value is on its way:
 * the thumb and the next key step stay with the last value asked for until it is reported, refused, or nothing came
 * of it (`useAsked`), while the words, `valueText` among them, keep to what the entity says. With `onCommit` the card
 * keeps the draft itself, so both are the value it gives.
 */
export function useSlider<T extends HTMLElement>({ value, min, max, step = 1, inset, disabled, along = trackPos, snap, reportUnchanged, valueText, onChange, onCommit, current }: SliderOptions<T>) {
  const reported = clamp(value, min, max);
  const span = Math.max(step, max - min);
  const asked = useAsked([reported], step, !!disabled);
  const v = clamp(asked.held?.[0] ?? reported, min, max);
  const now = () => asked.now()?.[0];
  const set = (next: number) => {
    if (onCommit) onChange(next);
    else asked.ask([next], () => onChange(next));
  };
  // The last value a pointer gesture or held keys picked, until the gesture ends and it is committed.
  const picked = useRef<number | undefined>(undefined);
  const keyed = useRef<number | undefined>(undefined);
  const settle = (last: { current: number | undefined }) => {
    const at = last.current;
    last.current = undefined;
    if (at != null) onCommit?.(at);
  };
  const gesture = useTrackGesture<T>((clientX, root) => {
    const raw = min + along(clientX, root.getBoundingClientRect(), typeof inset === "function" ? inset(root) : inset) * span;
    const next = clamp(snap ? snap(raw) : Number((min + Math.round((raw - min) / step) * step).toFixed(4)), min, max);
    picked.current = next;
    asked.press();
    if (next !== (now() ?? v) || reportUnchanged) set(next);
  }, () => { asked.release(); settle(picked); });
  const from = () => now() ?? current?.() ?? v;
  const commits: Settle = disabled || !onCommit ? { current: from, wakes: reportUnchanged } : {
    current: from,
    wakes: reportUnchanged,
    keyed: (next) => { keyed.current = next; },
    keyUp: () => settle(keyed),
    swiped: (next) => onCommit(next),
  };

  return {
    value: v,
    reported,
    fraction: (x: number) => clamp((x - min) / span, 0, 1),
    rootProps: { ref: gesture.ref },
    hitProps: { "aria-hidden": true, ...(disabled ? {} : gesture.handlers) },
    inputProps: rangeInput(v, valueText(reported), min, max, step, disabled, gesture.still, (next) => { if (!disabled) set(next); }, commits),
  };
}

type RangeThumb = "low" | "high";

export interface RangeSliderOptions<T extends HTMLElement> {
  low: number;
  high: number;
  min: number;
  max: number;
  step: number;
  inset: Inset<T>;
  disabled?: boolean;
  /** What each thumb's value means, read out for it ("Heat below 20 degrees"). */
  valueText: (value: number, thumb: RangeThumb) => string;
  /** Called with both ends at each pointer move and key step. It may answer, as `useSlider`'s `onChange` does. */
  onChange: (low: number, high: number) => unknown;
}

/**
 * Two ordered values on one track (a heat/cool range), low <= high always, drawn by any skin. A tap moves the
 * nearer thumb; a drag moves the thumb nearer where it began, and when the thumbs overlap the tap's side or the
 * drag's first direction picks one. Spread `rootProps`, `hitProps` as for `useSlider`, and `lowInputProps` and
 * `highInputProps` on two hidden range inputs.
 *
 * `low` and `high` are where the thumbs go, `reportedLow` and `reportedHigh` what to print, as `useSlider`'s `value`
 * and `reported`: both ends are held together, so moving one thumb never sends the other's old value back.
 */
export function useRangeSlider<T extends HTMLElement>({ low, high, min, max, step, inset, disabled, valueText, onChange }: RangeSliderOptions<T>) {
  const reportedLow = clamp(Math.min(low, high), min, max);
  const reportedHigh = clamp(Math.max(low, high), min, max);
  const asked = useAsked([reportedLow, reportedHigh], step, !!disabled);
  const [lo, hi] = (asked.held ?? [reportedLow, reportedHigh]).map((v) => clamp(v, min, max));
  const ends = () => asked.now() ?? [lo, hi];
  const span = Math.max(step, max - min);
  const active = useRef<RangeThumb | null>(null);

  const apply = (thumb: RangeThumb, value: number) => {
    if (disabled) return;
    const [atLow, atHigh] = ends();
    const nextLow = thumb === "low" ? Math.min(value, atHigh) : atLow;
    const nextHigh = thumb === "high" ? Math.max(value, atLow) : atHigh;
    if (nextLow !== atLow || nextHigh !== atHigh) asked.ask([nextLow, nextHigh], () => onChange(nextLow, nextHigh));
  };
  const snapAt = (clientX: number, root: T) => {
    const edge = typeof inset === "function" ? inset(root) : inset;
    const offset = trackPos(clientX, root.getBoundingClientRect(), edge) * span;
    return clamp(Number((min + Math.round(offset / step) * step).toFixed(4)), min, max);
  };
  const nearer = (at: number, tie: (low: number) => boolean): RangeThumb => {
    const [atLow, atHigh] = ends();
    return atLow === atHigh ? (tie(atLow) ? "high" : "low") : Math.abs(at - atLow) <= Math.abs(at - atHigh) ? "low" : "high";
  };

  const gesture = useTrackGesture<T>((clientX, root, phase, x0) => {
    const at = snapAt(clientX, root);
    asked.press();
    if (phase === "jump") {
      active.current = null;
      apply(nearer(at, (atLow) => at > atLow), at);
      return;
    }
    active.current ??= nearer(snapAt(x0, root), () => clientX > x0);
    apply(active.current, at);
  }, () => { active.current = null; asked.release(); });

  return {
    low: lo,
    high: hi,
    reportedLow,
    reportedHigh,
    fraction: (x: number) => clamp((x - min) / span, 0, 1),
    rootProps: { ref: gesture.ref },
    hitProps: { "aria-hidden": true, ...(disabled ? {} : gesture.handlers) },
    lowInputProps: rangeInput(lo, valueText(reportedLow, "low"), min, max, step, disabled, gesture.still, (v) => apply("low", v), { current: () => ends()[0] }),
    highInputProps: rangeInput(hi, valueText(reportedHigh, "high"), min, max, step, disabled, gesture.still, (v) => apply("high", v), { current: () => ends()[1] }),
  };
}
