import { useEffect, useState } from "react";
import type { CoverResult } from "../entities/cover/types";

const ECHO_WINDOW_MS = 3000;

interface Target {
  at: number;
  since: number;
}

interface Release extends Target {
  scope: string;
  from: string | number;
  earlier: Target[];
}

/**
 * A cover or player sends its position once per gesture. Follow the next report, except when it
 * echoes a previous gesture in a quick sequence. Give the latest gesture up to ECHO_WINDOW_MS to catch
 * up in that case. A change of track duration, playback state or cover always wins.
 */
export function useReleasedPosition(scope: string | undefined, key: string | number, reported: number, tolerance = 0) {
  const [pending, setPending] = useState<Release>();
  const same = pending && pending.scope === scope ? pending : undefined;
  const matches = ({ at }: Target) => Math.abs(at - reported) <= tolerance;
  const echo = same && !matches(same) && same.earlier.some(matches);
  const live = same && (same.from === key || echo) ? same : undefined;

  useEffect(() => {
    if (!live) {
      if (pending) setPending(undefined);
      return;
    }
    if (!echo) return;
    const timer = setTimeout(() => setPending((p) => p === live ? undefined : p), Math.max(0, live.since + ECHO_WINDOW_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [live, pending, echo]);

  const release = async (at: number, send: () => CoverResult | Promise<boolean>) => {
    if (scope == null) return;
    const since = Date.now();
    const earlier = live ? [...live.earlier, { at: live.at, since: live.since }].filter((t) => since - t.since < ECHO_WINDOW_MS) : [];
    const next = { at, since, scope, from: key, earlier };
    setPending(next);
    try {
      const answer = await send();
      if (answer !== false && answer !== "failed") return;
    } catch {
      // A transport failure refuses the command.
    }
    setPending((p) => p === next ? undefined : p);
  };
  return { live, release };
}
