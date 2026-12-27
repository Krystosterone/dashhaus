import { openness } from "../entities/cover/position";
import { hasSettablePosition, valveAskPosition, valveAskTo, valveAsksFirst } from "../entities/valve/position";
import type { ValveAsk, ValveEntity, ValveResult } from "../entities/valve/types";
import { usePositionDraft } from "./usePositionDraft";

/** One draft per gesture. A gas valve asks before any position but closed, which closes it at once. */
export function useValvePosition(entity: ValveEntity, { onSetPosition, onCloseValve }: { onSetPosition?: (position: number) => ValveResult; onCloseValve: () => ValveResult },
  ask: (action: ValveAsk) => void, pending: ValveAsk | null | undefined) {
  const guarded = valveAsksFirst(entity);
  return usePositionDraft({
    entityId: entity.entityId,
    reported: Math.round(openness(entity)),
    enabled: hasSettablePosition(entity) && onSetPosition != null,
    asksAt: (at) => guarded && at > 0,
    ask: (at) => ask(valveAskTo(at)),
    asked: pending != null ? valveAskPosition(pending) : undefined,
    move: (at) => (guarded ? onCloseValve() : onSetPosition?.(at)),
  });
}
