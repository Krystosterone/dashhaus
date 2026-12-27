import { useEffect, useRef, useState } from "react";

/**
 * How long, in ms, a slider shows what was asked for while nothing comes of it: no answer, or an answer and then no
 * report of that value (a device that rounds it, or never took it). The reported value is shown again after it.
 */
export const ASKED_FOR = 3000;

/** The values of one ask: a slider's one, or a range's low and high. */
type Values = readonly number[];

interface Ask {
  values: Values;
  /** `silent`: its handler gives no answer. `waiting`: it answers later. */
  state: "silent" | "waiting" | "taken" | "refused";
}

const refused = (answer: unknown) => answer === false || answer === "failed" || answer === "wrong_code";
const isPromise = (answer: unknown): answer is PromiseLike<unknown> => typeof (answer as PromiseLike<unknown> | null)?.then === "function";

/**
 * What a slider has asked for and Home Assistant hasn't reported yet: its thumb stays there, and the next key or move
 * counts from there, so quick steps add up however slowly they are answered.
 *
 * - Only the last ask counts: an answer to an earlier one, and the reports that come of them, change nothing.
 * - Taken, it holds until the value is reported (to half a step, which a device rounds away). Refused, the reported
 *   value is back at once. Neither within `ASKED_FOR`, the reported value is back too.
 * - While a pointer is down the thumb is the finger's: whatever came meanwhile is settled when it lets go.
 *
 * `now()` is what is asked for, if anything; `held` the same as of this render.
 */
export function useAsked(reported: Values, step: number, disabled: boolean) {
  const [held, setHeld] = useState<Values | undefined>(undefined);
  const ask = useRef<Ask | undefined>(undefined);
  const pointer = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(reported);

  const drop = () => {
    clearTimeout(timer.current);
    ask.current = undefined;
    setHeld(undefined);
  };
  const wait = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (!pointer.current) drop(); }, ASKED_FOR);
  };
  const settle = () => {
    const now = ask.current;
    if (!now || pointer.current || now.state === "waiting") return;
    if (now.state === "refused" || now.values.every((v, i) => Math.abs(v - latest.current[i]) <= step / 2)) drop();
  };
  const answered = (to: Ask, taken: boolean) => {
    if (ask.current !== to) return;
    to.state = taken ? "taken" : "refused";
    wait();
    settle();
  };

  const key = reported.join();
  useEffect(() => {
    latest.current = reported;
    settle();
    // A new array each render: its values say when a report came.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!disabled) return;
    pointer.current = false;
    drop();
  }, [disabled]);
  useEffect(() => () => { clearTimeout(timer.current); ask.current = undefined; }, []);

  return {
    held: disabled ? undefined : held,
    now: () => ask.current?.values,
    /** Ask for `values` with `send`, whose answer settles it; a throw refuses it, and is still thrown. */
    ask: (values: Values, send: () => unknown) => {
      const next: Ask = { values, state: "waiting" };
      ask.current = next;
      setHeld(values);
      wait();
      let answer: unknown;
      try {
        answer = send();
      } catch (error) {
        answered(next, false);
        throw error;
      }
      if (isPromise(answer)) answer.then((a) => answered(next, !refused(a)), () => answered(next, false));
      else if (refused(answer)) answered(next, false);
      // No answer to go by, and what is reported now may be from before it: only a new report settles it, or the wait.
      else next.state = "silent";
    },
    /** A pointer is setting it. */
    press: () => { pointer.current = true; },
    /** The pointer let go: whatever came meanwhile settles now. */
    release: () => {
      if (!pointer.current) return;
      pointer.current = false;
      if (ask.current) wait();
      settle();
    },
  };
}
