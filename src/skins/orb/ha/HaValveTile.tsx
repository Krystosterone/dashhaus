import { useHaValve } from "@dashhaus/core";
import type { HaValveOptions } from "@dashhaus/core";
import type { ValveHandlers } from "@dashhaus/core";
import { ValveTile } from "../cards/valve/ValveTile";
import type { ValveTileProps } from "../cards/valve/ValveTile";

export interface HaValveTileProps extends HaValveOptions, Omit<ValveTileProps, "entity" | "history" | keyof ValveHandlers> {
  entityId: string;
}

/** A live valve tile: the useHaValve hook above the presentational tile. */
export function HaValveTile({ entityId, name, area, lastSeen, history, loadHistory, onActionError, ...props }: HaValveTileProps) {
  const live = useHaValve(entityId, { name, area, lastSeen, history, loadHistory, onActionError });
  return <ValveTile {...props} entity={live.entity} history={live.history} {...live.actions} />;
}
