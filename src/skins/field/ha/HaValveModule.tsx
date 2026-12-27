import { useHaValve } from "@dashhaus/core";
import type { HaValveOptions } from "@dashhaus/core";
import { ValveModule } from "../cards/valve/ValveModule";
import type { ValveModuleProps } from "../cards/valve/ValveModule";

export interface HaValveModuleProps extends HaValveOptions, Pick<ValveModuleProps, "footprint" | "defaultOpen"> {
  entityId: string;
}

/** A live valve module: the useHaValve hook above field's module. */
export function HaValveModule({ entityId, footprint, defaultOpen, ...options }: HaValveModuleProps) {
  const { entity, history, actions } = useHaValve(entityId, options);
  return (
    <ValveModule
      entity={entity}
      history={history}
      onCloseValve={actions.onCloseValve} onStopValve={actions.onStopValve} onOpenValve={actions.onOpenValve} onSetPosition={actions.onSetPosition}
      footprint={footprint}
      defaultOpen={defaultOpen}
    />
  );
}
