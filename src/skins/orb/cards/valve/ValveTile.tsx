import { detailsTile } from "../../shared/ui";
import type { TileProps } from "../../shared/ui";
import { ValveCard, ValveSheet } from "./ValveCard";
import type { ValveCardProps } from "./ValveCard";

export type ValveTileProps = TileProps<ValveCardProps>;

/** A dashboard-ready valve: the card in its size container, plus its detail sheet. */
export const ValveTile = detailsTile(ValveCard, ValveSheet);
