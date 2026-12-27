import type { ValveEntity, ValveOutcome } from "../../entities/valve/types";
import type { HaActionError, HaStore } from "../types";
import { valveAsksFirst } from "../../entities/valve/position";
import { serviceRunner } from "./run";
import type { ActionKinds } from "./kinds";

export interface ValveHandlers {
  /**
   * Opens it: `valve.open_valve` (`OPEN`), else its position to 100 (`valve.set_valve_position`). A valve with neither
   * reports `unsupported`. Answers once Home Assistant has, as closing it and setting its position do.
   */
  onOpenValve: () => Promise<ValveOutcome>;
  /** Closes it as `onOpenValve` opens it: `valve.close_valve`, else its position to 0. */
  onCloseValve: () => Promise<ValveOutcome>;
  /** Calls `valve.stop_valve`. A valve that can't stop reports `unsupported`. */
  onStopValve: () => void;
  /** Only for a valve that takes a position. Calls `valve.set_valve_position`, held between 0 (closed) and 100 (open). */
  onSetPosition?: (position: number) => Promise<ValveOutcome>;
}

/**
 * What each handler is, for a card drawing a valve without knowing it (`ActionKind`). A gas valve (`valveAsksFirst`)
 * never opens on one press: opening it asks first, and so does setting its position. Closing and stopping never ask.
 */
export const VALVE_ACTIONS = {
  onOpenValve: { takes: "nothing", asks: true, when: { deviceClass: ["gas"] } },
  onCloseValve: { takes: "nothing" },
  onStopValve: { takes: "nothing" },
  onSetPosition: { takes: "level", field: "position", asks: true, when: { deviceClass: ["gas"] } },
} as const satisfies ActionKinds<ValveHandlers, ValveEntity>;

export interface ValveHandlerOptions {
  onError?: (error: HaActionError) => void;
}

/** Create safe callback handlers for the ValveTile contract. */
export function createValveHandlers(caller: Pick<HaStore, "callService">, entity: ValveEntity, options: ValveHandlerOptions = {}): ValveHandlers {
  const { run, attempt, report, unsupported, invalidInput, actionable } = serviceRunner(caller, "valve", entity, options.onError);

  // What lets gas out asks first, so the page's Retry never repeats it.
  const move = async (service: string, data: Record<string, unknown> | undefined, opens: boolean): Promise<ValveOutcome> => {
    const error = await attempt(service, data, opens && valveAsksFirst(entity) ? { retry: false } : undefined);
    if (!error) return "done";
    report(error);
    return "failed";
  };
  const setPosition = (position: number) => move("set_valve_position", { position }, position > 0);

  const toEnd = async (end: "open" | "close"): Promise<ValveOutcome> => {
    if (!actionable()) return "failed";
    const opens = end === "open";
    if (opens ? entity.supportsOpen : entity.supportsClose) return move(`${end}_valve`, undefined, opens);
    if (entity.supportsPosition) return setPosition(opens ? 100 : 0);
    unsupported(`${entity.entityId} does not support ${opens ? "opening" : "closing"}`);
    return "failed";
  };

  return {
    onOpenValve: () => toEnd("open"),
    onCloseValve: () => toEnd("close"),
    onStopValve: () => {
      if (!actionable()) return;
      if (!entity.supportsStop) {
        unsupported(`${entity.entityId} does not support stopping`);
        return;
      }
      void run("stop_valve");
    },
    onSetPosition: entity.supportsPosition
      ? async (position) => {
        if (!actionable()) return "failed";
        if (!Number.isFinite(position)) {
          invalidInput(`${entity.entityId} position must be finite`);
          return "failed";
        }
        return setPosition(Math.min(100, Math.max(0, position)));
      }
      : undefined,
  };
}
