import { useRef, useState } from "react";
import { coverAskPosition, coverAskTo, coverAsksFirst, hasPosition, openness } from "../entities/cover/position";
import type { CoverAsk, CoverEntity, CoverResult } from "../entities/cover/types";
import { useReleasedPosition } from "./useReleasedPosition";

/** One draft per gesture. Access covers only open the question, including at either end. */
export function useCoverPosition(entity: CoverEntity, move: ((position: number) => CoverResult) | undefined,
  ask: (action: CoverAsk) => void, pending: CoverAsk | null | undefined) {
  const pos = Math.round(openness(entity));
  const enabled = hasPosition(entity) && entity.state !== "unavailable" && move != null;
  const guarded = coverAsksFirst(entity);
  const { live, release } = useReleasedPosition(enabled && !guarded ? entity.entityId : undefined, pos, pos);
  const [draft, setDraft] = useState<number | null>(null);
  // A tap on the thumb commits without a change. An assistive swipe changes and commits in one event.
  const picked = useRef(false);
  const draftTo = (at: number) => { picked.current = true; setDraft(at); };
  const askTo = (at: number) => {
    picked.current = false;
    setDraft(null);
    if (enabled && guarded && pending == null && at !== pos) ask(coverAskTo(at));
  };
  const setTo = (at: number) => {
    if (guarded) return askTo(at);
    if (!picked.current) return;
    picked.current = false;
    setDraft(null);
    if (enabled && at !== (live?.at ?? pos)) void release(at, () => move(at));
  };
  const shown = draft ?? (pending != null ? coverAskPosition(pending) : live?.at ?? pos);
  return { shown, draft, held: live?.at, draftTo, askTo, setTo };
}
