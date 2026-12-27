import { Fragment } from "react";
import type { ReactNode } from "react";
import type { FieldFootprint } from "../shared/ui";

/** Studio compares only these explicit pairs. Neighbouring dashboard modules may control different devices. */
export function FootprintPair({ width, children }: { width?: number; children: (footprint: FieldFootprint) => ReactNode }) {
  return (
    <div data-field-pair="" style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {(["compact", "standard"] as const).map((size) => <Fragment key={size}>{children(size)}</Fragment>)}
    </div>
  );
}
