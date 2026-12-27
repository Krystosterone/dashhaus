import { useState } from "react";
import { useHaValve } from "@dashhaus/core";
import { closesNow, opensNow, valveAsksFirst } from "@dashhaus/core/entities/valve/position";
import { valveAskAction, valveAskDetail, valveQuestion, valveText } from "@dashhaus/core/entities/valve/words";

/** Open, stop and close, each where the valve can, asking before it opens gas. */
export function ValveButtons({ entityId }: { entityId: string }) {
  const { entity, actions } = useHaValve(entityId);
  const [asking, setAsking] = useState(false);

  if (asking) {
    return (
      <div role="group" aria-label={valveQuestion("open", entity.name)}>
        <p>{valveQuestion("open", entity.name)} {valveAskDetail("open", entity)}</p>
        <button type="button" onClick={() => setAsking(false)}>Cancel</button>
        <button type="button" onClick={() => { void actions.onOpenValve(); setAsking(false); }}>{valveAskAction("open")}</button>
      </div>
    );
  }
  return (
    <div role="group" aria-label={entity.name}>
      <button type="button" disabled={!opensNow(entity)} onClick={() => (valveAsksFirst(entity) ? setAsking(true) : void actions.onOpenValve())}>
        Open
      </button>
      {entity.supportsStop && (
        <button type="button" onClick={actions.onStopValve}>
          Stop
        </button>
      )}
      <button type="button" disabled={!closesNow(entity)} onClick={() => void actions.onCloseValve()}>
        Close
      </button>
      <span>{valveText(entity)}</span>
    </div>
  );
}
