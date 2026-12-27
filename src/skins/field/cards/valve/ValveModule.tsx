import { useId } from "react";
import type { ReactNode } from "react";
import { useValvePosition } from "@dashhaus/core/hooks";
import type { ValveAsk, ValveEntity, ValveHistory, ValveResult } from "@dashhaus/core/entities/valve/types";
import { QUICK_ENDS, QUICK_POSITIONS, openness, snapEnds } from "@dashhaus/core/entities/cover/position";
import { isOpen, positionText } from "@dashhaus/core/entities/cover/words";
import { closesNow, hasSettablePosition, opensNow, valveAskOpens, valveAskSettled, valveAsksFirst, valvePress } from "@dashhaus/core/entities/valve/position";
import { VALVE_ASK_WAITING, valveAskAction, valveAskDetail, valveAsksHint, valveKind, valveQuestion, valveWord } from "@dashhaus/core/entities/valve/words";
import { eitherWay } from "@dashhaus/core/entities/assumed";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { lastSeenFact, sinceFact } from "@dashhaus/core/entities/facts";
import { useGuardedAction } from "@dashhaus/core/primitives";
import { Blank, Confirm, Fader, Glyph, IconDown, IconStop, IconUp, Key, KeyGroup, ModuleFrame, Percent, Pictogram, Today, TravelKeys, changeTime, controlRow, readingRow, useDetails } from "../../shared/ui";
import type { FieldFootprint } from "../../shared/ui";
import { IconValve, VALVE_PICT } from "./icons";
import "./ValveModule.css";

export interface ValveModuleProps {
  entity: ValveEntity;
  footprint?: FieldFootprint;
  /** Today, for the detail panel. Omit to leave the panel without it. */
  history?: ValveHistory;
  /** A press does it, except on a gas valve, which asks first in the panel. */
  onOpenValve: () => ValveResult;
  /** Always one press: closed is the safe way. */
  onCloseValve: () => ValveResult;
  /** Always one press. */
  onStopValve: () => void;
  /**
   * Set it to a position, 0 closed to 100 open. Omit, or a valve that takes none, and there is no fader. A gas valve's
   * fader asks first in the panel, once it is let go anywhere but closed.
   */
  onSetPosition?: (position: number) => ValveResult;
  /** Open the detail panel on first render (stories). */
  defaultOpen?: boolean;
  /** Open the detail panel on this action's question: a gas valve (stories). */
  defaultAction?: ValveAsk;
}

/**
 * One valve (a water shut-off, irrigation, gas) as a field module. The key says what pressing it does: closes it, opens
 * it, or stops it on its way; its LED says it's open. The screen leads with how open it is where the valve reports it,
 * else OPEN or SHUT, and the fader sets it where it can be set. One with nothing to press is a reading: a glyph and
 * today. Only opening a gas valve asks first (`valveAsksFirst`), on the panel's question.
 */
export function ValveModule({ entity: e, footprint = "standard", history, onOpenValve, onCloseValve, onStopValve, onSetPosition, defaultOpen = false, defaultAction }: ValveModuleProps) {
  const uid = useId();
  const unav = e.state === "unavailable";
  const asks = valveAsksFirst(e) && !unav;
  const details = useDetails(defaultOpen || (asks && defaultAction != null));
  const moving = e.state === "opening" || e.state === "closing";
  const pos = Math.round(openness(e));
  const open = isOpen(e);
  const settable = hasSettablePosition(e) && onSetPosition != null;
  const word = valveWord(e);
  // A position it is set to is the fader's, in its colour; one it only reports sets nothing, so it is neutral.
  const tone = settable ? "a" : "neutral";

  const guard = useGuardedAction<ValveAsk>({
    run: (a) => (a === "open" ? onOpenValve() : onSetPosition?.(a.position)),
    needsCode: () => false,
    settled: (a) => valveAskSettled(a, e),
    initial: defaultAction,
    disabled: !asks,
  });
  const pending = guard.pending;
  const ask = (a: ValveAsk) => { guard.ask(a); details.openDetails(); };
  const openPanel = () => { guard.close(); details.openDetails(); };
  const openIt = asks ? () => ask("open") : onOpenValve;
  // While the question stands the fader shows where it would go and takes no press; on Cancel it is back where the valve is.
  const { shown, draftTo, askTo, setTo } = useValvePosition(e, { onSetPosition, onCloseValve }, ask, pending);

  const pict = <Pictogram level={pos / 100} lit={open} param={tone}>{VALVE_PICT}</Pictogram>;
  // On its way with no position it is neither open nor shut: its figure is blank, and the line says where it's going.
  const read: ReactNode = unav ? <Blank label="Unavailable" />
    : e.state === "unknown" ? <Blank places={4} label="Unknown" />
    : e.position != null ? <Percent value={pos} />
    : moving ? <Blank places={4} label={word} />
    : open ? "OPEN" : "SHUT";
  const meta: [ReactNode, ReactNode?] = unav ? ["Unavailable", e.lastSeen ? lastSeenFact(e.lastSeen) : undefined] : [word, !moving && sinceFact(e.lastChanged)];

  const summary = unav ? "Unavailable" : e.lastChanged ? `${word} since ${e.lastChanged}` : undefined;
  const today = (said?: string) => history && <Today summary={said} label="Open by hour today." tone={tone} samples={history.samples} currentHour={history.currentHour} />;

  const press = valvePress(e);
  const verb = press === "stop" ? "Stop" : press === "close" ? "Close" : "Open";
  const icon = press === "stop" ? <IconStop /> : <IconValve open={open} />;
  const control = controlRow(
    <Key
      label={unav ? `${e.name}, unavailable` : `${verb} ${e.name}${press === "open" && asks ? ": asks first" : ""}`}
      led={open}
      unavailable={unav}
      onPress={press === "stop" ? onStopValve : press === "close" ? onCloseValve : openIt}
      onHold={openPanel}
      caption={unav ? undefined : verb}
    >
      {icon}
    </Key>,
    (where) => settable && (
      <Fader
        id={`${uid}-${where}`}
        label={`${e.name} position${asks ? ": asks first" : ""}`}
        legend={moving ? word : "Position"}
        value={shown}
        min={0}
        max={100}
        lit={open}
        disabled={pending != null}
        valueText={positionText(shown)}
        snap={(raw) => snapEnds(Math.round(raw))}
        onChange={draftTo}
        onCommit={setTo}
      />
    ),
  );
  // Nothing to press now (it is only read, or it only closes and is shut): a reading, its glyph beside today. The
  // screen above already says since when.
  // While the question stands it is the panel's one control: the key and the fader make way for it.
  const row = press == null && !unav ? readingRow(<Glyph>{icon}</Glyph>, today())
    : { lead: control.lead, row: control.controls("m"), controls: pending ? undefined : control.controls };

  return (
    <ModuleFrame
      kind="fd-vl"
      name={e.name}
      area={e.area}
      footprint={footprint}
      state={e.state}
      // Closed is a reading, 0% open, so its figure keeps its places in the dim ink, as OFF does.
      rest={e.state === "closed"}
      details={{ ...details, openDetails: openPanel }}
      panelFocus={pending ? "content" : undefined}
      pict={pict}
      read={read}
      meta={meta}
      {...row}
      facts={pending ? undefined : { start: changeTime(e), end: valveKind(e) }}
    >
      {pending ? (
        <Confirm key={guard.pendingKey}
          question={valveQuestion(pending, e.name)} detail={valveAskDetail(pending, e)}
          action={valveAskAction(pending)} actionLabel={`${valveAskAction(pending)}, ${e.name}`}
          icon={valveAskOpens(pending, e) ? <IconUp /> : <IconDown />}
          busy={guard.busy} waiting={VALVE_ASK_WAITING} error={guard.failed ? ACTION_FAILED : null}
          onConfirm={() => void guard.confirm()} onCancel={guard.close} />
      ) : (
        <>
          {press != null && (
            <div className="fd-block">
              {settable && !asks ? (
                <KeyGroup legend="Quick positions" columns={4} narrow={2}>
                  {QUICK_POSITIONS.map((q) => <Key key={q.value} label={positionText(q.value)} wide caption={q.label} chosen={!moving && !eitherWay(e) && q.value === pos} onPress={() => onSetPosition(q.value)}>{null}</Key>)}
                </KeyGroup>
              ) : settable ? (
                // Gas: its ends alone. Closing it is one press; opening it asks.
                <KeyGroup legend="Quick positions" columns={2}>
                  {QUICK_ENDS.map((q) => (
                    <Key key={q.value} label={`${positionText(q.value)}${q.value > 0 ? ": asks first" : ""}`} wide caption={q.label} chosen={!moving && !eitherWay(e) && q.value === pos}
                      onPress={() => (q.value > 0 ? askTo(q.value) : void onCloseValve())}>{null}</Key>
                  ))}
                </KeyGroup>
              ) : (
                <TravelKeys name={e.name}
                  close={{ onPress: onCloseValve, unavailable: !closesNow(e) }}
                  stop={e.supportsStop ? { onPress: onStopValve, unavailable: !moving && !eitherWay(e) } : undefined}
                  open={{ onPress: openIt, unavailable: !opensNow(e), asks }} />
              )}
              {asks && <p className="fd-hint">{valveAsksHint(e)}</p>}
            </div>
          )}
          {today(summary)}
        </>
      )}
    </ModuleFrame>
  );
}
