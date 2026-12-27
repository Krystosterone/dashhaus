import { ValveTile } from "../ValveTile";
import { VALVE_SEEDS, useDemoValve } from "@dashhaus/core/seeds/valve";
import type { ValveSeedName, ValveSeed } from "@dashhaus/core/seeds/valve";
import type { ValveAsk } from "@dashhaus/core/entities/valve/types";
import type { CardFootprint } from "../../../shared/ui";

export interface DemoValveTileProps {
  /** Which example to show. */
  seed: ValveSeedName | ValveSeed;
  /** Container width in px. Width changes anatomy; the selected footprint keeps its height. */
  width?: number;
  footprint?: CardFootprint;
  /** Compact only: false hides the control; the row opens the detail sheet. */
  showControl?: boolean;
  defaultOpen?: boolean;
  /** With defaultOpen: the sheet opens on this action's question (a gas valve). */
  defaultAction?: ValveAsk;
}

/** A ValveTile wired to local demo state, travel included. */
export function DemoValveTile({ seed, width, footprint, showControl, defaultOpen, defaultAction }: DemoValveTileProps) {
  const demo = useDemoValve(typeof seed === "string" ? VALVE_SEEDS[seed] : seed);
  return (
    <div style={{ width, maxWidth: "100%" }}>
      <ValveTile {...demo} footprint={footprint} showControl={showControl} defaultOpen={defaultOpen} defaultAction={defaultAction} />
    </div>
  );
}
