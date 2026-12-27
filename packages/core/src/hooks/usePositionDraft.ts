import { useRef, useState } from "react";
import type { CoverResult } from "../entities/cover/types";
import { useReleasedPosition } from "./useReleasedPosition";

interface PositionDraftOptions {
  entityId: string;
  /** Where the entity is, as a whole percent. */
  reported: number;
  /** Whether its position can be set now. */
  enabled: boolean;
  /** Whether going to this position asks first (`ask`), rather than being sent at once (`move`). */
  asksAt: (position: number) => boolean;
  ask: (position: number) => void;
  /** Where the standing question would put it; none while no question stands. */
  asked?: number;
  move: (position: number) => CoverResult;
}

/**
 * A position's draft, one per gesture, behind a cover's and a valve's bar or fader: sliding draws it (`draftTo`), and
 * letting go sends it once, or asks where it asks first (`setTo`). `askTo` asks for a position picked in one press.
 */
export function usePositionDraft({ entityId, reported, enabled, asksAt, ask, asked, move }: PositionDraftOptions) {
  const { live, release } = useReleasedPosition(enabled ? entityId : undefined, reported, reported);
  const [draft, setDraft] = useState<number | null>(null);
  // A tap on the thumb commits without a change. An assistive swipe changes and commits in one event.
  const picked = useRef(false);
  const draftTo = (at: number) => { picked.current = true; setDraft(at); };
  const askTo = (at: number) => {
    picked.current = false;
    setDraft(null);
    if (enabled && asksAt(at) && asked == null && at !== reported) ask(at);
  };
  const setTo = (at: number) => {
    if (asksAt(at)) return askTo(at);
    if (!picked.current) return;
    picked.current = false;
    setDraft(null);
    if (enabled && at !== (live?.at ?? reported)) void release(at, () => move(at));
  };
  const shown = draft ?? asked ?? live?.at ?? reported;
  return { shown, draft, held: live?.at, draftTo, askTo, setTo };
}
