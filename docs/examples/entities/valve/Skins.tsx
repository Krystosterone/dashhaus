import { HaValveTile } from "@dashhaus/orb";
import { HaValveModule } from "@dashhaus/field";

export function OrbValve() {
  return <HaValveTile entityId="valve.water_main" footprint="compact" />;
}

export function FieldValve() {
  return <HaValveModule entityId="valve.water_main" />;
}
