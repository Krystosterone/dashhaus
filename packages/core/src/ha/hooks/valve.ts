import { useMemo } from "react";
import { useHaEntity, useHaStore } from "../provider";
import { createValveHandlers } from "../actions/valve";
import type { ValveHandlers } from "../actions/valve";
import { valveFromHass } from "../mappers/valve";
import { valveHistoryFromHass } from "../history";
import { useHaArea } from "../registry";
import { useHaHistory } from "../useHaHistory";
import { checkEntityId } from "../dev";
import { useNow } from "../../hooks/useNow";
import { useHourCycle } from "../../hooks/hourCycle";
import type { ValveEntity, ValveHistory } from "../../entities/valve/types";
import type { HaActionError } from "../types";

export interface HaValveOptions {
  /** Overrides Home Assistant's friendly name. */
  name?: string;
  /** Overrides the area Home Assistant's registries resolve for the entity. */
  area?: string;
  /** Overrides when the entity was last reachable, shown while it is unavailable. */
  lastSeen?: string;
  /** Host-owned history override; when omitted, today's history is read from Home Assistant. */
  history?: ValveHistory;
  /** Set false to skip the Home Assistant history read. */
  loadHistory?: boolean;
  /** Called with an HaActionError when an action is refused or fails. */
  onActionError?: (error: HaActionError) => void;
}

export interface HaValveResult {
  entity: ValveEntity;
  history: ValveHistory;
  actions: ValveHandlers;
}

/** One live valve for any UI: the mapped entity, today's history and its service actions. */
export function useHaValve(entityId: string, { name, area, lastSeen, history, loadHistory = true, onActionError }: HaValveOptions = {}): HaValveResult {
  checkEntityId(entityId, ["valve"], "useHaValve");
  const store = useHaStore();
  const raw = useHaEntity(entityId);
  const registryArea = useHaArea(entityId);
  const now = useNow();
  const hourCycle = useHourCycle();
  const records = useHaHistory([entityId], loadHistory && history === undefined, now);
  const parsedHistory = useMemo(() => valveHistoryFromHass(records, entityId, now), [records, entityId, now]);
  const entity = useMemo(() => valveFromHass(raw, entityId, { name, area: area ?? registryArea, lastSeen, now, hourCycle }), [raw, entityId, area, registryArea, name, lastSeen, now, hourCycle]);
  const actions = useMemo(() => createValveHandlers(store, entity, { onError: onActionError }), [store, entity, onActionError]);
  return { entity, history: history ?? parsedHistory, actions };
}
