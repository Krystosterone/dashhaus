import { coverAskPosition, coverAskTo, coverAsksFirst, hasPosition, openness } from "../entities/cover/position";
import type { CoverAsk, CoverEntity, CoverResult } from "../entities/cover/types";
import { usePositionDraft } from "./usePositionDraft";

/** One draft per gesture. Access covers only open the question, including at either end. */
export function useCoverPosition(entity: CoverEntity, move: ((position: number) => CoverResult) | undefined,
  ask: (action: CoverAsk) => void, pending: CoverAsk | null | undefined) {
  return usePositionDraft({
    entityId: entity.entityId,
    reported: Math.round(openness(entity)),
    enabled: hasPosition(entity) && entity.state !== "unavailable" && move != null,
    asksAt: () => coverAsksFirst(entity),
    ask: (at) => ask(coverAskTo(at)),
    asked: pending != null ? coverAskPosition(pending) : undefined,
    move: (at) => move?.(at),
  });
}
