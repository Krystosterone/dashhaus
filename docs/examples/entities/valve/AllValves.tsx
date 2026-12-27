import { HaValve, useHaSelector } from "@dashhaus/core";
import type { HaSnapshot } from "@dashhaus/core";
import { closesNow } from "@dashhaus/core/entities/valve/position";
import { valveText } from "@dashhaus/core/entities/valve/words";

const valveIds = (snapshot: HaSnapshot) =>
  Object.keys(snapshot.entities).filter((id) => id.startsWith("valve.")).sort().join(" ");

/** Every valve, and a button that closes whichever can close. Closing never asks, gas included. */
export function AllValves() {
  const ids = useHaSelector(valveIds).split(" ").filter(Boolean);
  return (
    <ul>
      {ids.map((id) => (
        <li key={id}>
          <HaValve entityId={id} loadHistory={false}>
            {({ entity, actions }) => (
              <>
                {entity.name}: {valveText(entity)}
                {closesNow(entity) && (
                  <button type="button" onClick={() => void actions.onCloseValve()}>
                    Close
                  </button>
                )}
              </>
            )}
          </HaValve>
        </li>
      ))}
    </ul>
  );
}
