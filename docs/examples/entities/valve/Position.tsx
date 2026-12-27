import { useHaValve } from "@dashhaus/core";
import { useValvePosition } from "@dashhaus/core/hooks";
import { hasSettablePosition, valveAsksFirst } from "@dashhaus/core/entities/valve/position";
import { valveText } from "@dashhaus/core/entities/valve/words";

/** A position slider for a water valve that takes one: 0 is closed, 100 open. It sends once, when it is let go. */
export function Position({ entityId }: { entityId: string }) {
  const { entity, actions } = useHaValve(entityId, { loadHistory: false });
  const { shown, draftTo, setTo } = useValvePosition(entity, actions, () => {}, null);
  if (!hasSettablePosition(entity) || valveAsksFirst(entity)) return <p>{entity.name}: {valveText(entity)}</p>;
  return (
    <label>
      {entity.name}
      <input
        type="range"
        min={0}
        max={100}
        value={shown}
        onChange={(event) => draftTo(event.currentTarget.valueAsNumber)}
        onPointerUp={(event) => setTo(event.currentTarget.valueAsNumber)}
        onKeyUp={(event) => setTo(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}
