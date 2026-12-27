import { useValvePosition } from "@dashhaus/core/hooks";
import type { ValveAsk, ValveEntity, ValveHistory, ValveResult } from "@dashhaus/core/entities/valve/types";
import { QUICK_ENDS, QUICK_POSITIONS, openness } from "@dashhaus/core/entities/cover/position";
import { isOpen, positionText } from "@dashhaus/core/entities/cover/words";
import { closesNow, hasSettablePosition, opensNow, valveAskSettled, valveAsksFirst, valvePress } from "@dashhaus/core/entities/valve/position";
import { VALVE_ASK_WAITING, valveAskAction, valveAskDetail, valveAsksHint, valveKind, valveQuestion, valveText, valveWord } from "@dashhaus/core/entities/valve/words";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { lastChangedFact, lastSeenFact, sinceFact } from "@dashhaus/core/entities/facts";
import { useGuardedAction } from "@dashhaus/core/primitives";
import { ValveIcon } from "./icons";
import { CardFrame, ChoiceChips, Confirm, OpenClose, PositionBar, SheetBlock, Today, detailsSheet, paint, useCard } from "../../shared/ui";
import type { ActionCardProps, SheetProps } from "../../shared/ui";
import "./ValveCard.css";

export type { ValveAsk };

export interface ValveCardProps extends ActionCardProps<ValveAsk> {
  entity: ValveEntity;
  /** Shown in the featured footprint and in the sheet. */
  history?: ValveHistory;
  /**
   * Compact only. false removes the inline control, shows the value in its place, and makes the row open
   * the detail sheet. The orb keeps its tap and hold actions. Default true.
   */
  showControl?: boolean;
  /** A tap does it, except on a gas valve, which asks first in the sheet. */
  onOpenValve: () => ValveResult;
  /** Always one tap: closed is the safe way. */
  onCloseValve: () => ValveResult;
  /** Always one tap. */
  onStopValve: () => void;
  /** A drag or a tap sets it, except on a gas valve, which asks first in the sheet once it is let go anywhere but closed. */
  onSetPosition?: (position: number) => ValveResult;
}

/**
 * One valve: a house's water shut-off, a garden's irrigation, a gas supply. 0 is closed, 100 open. It offers what the
 * valve can do: a bar where its position can be set, else close and open, with Stop on its way. One with nothing to
 * press is drawn as a reading. Only opening a gas valve asks first (`valveAsksFirst`).
 */
export function ValveCard({ entity: e, history, variant, footprint, showControl, onOpenValve, onCloseValve, onStopValve, onSetPosition, onOpenDetails, onClose, action }: ValveCardProps) {
  const card = useCard("vl", { variant, footprint, showControl, area: e.area });
  const { uid, sheet, area } = card;
  const unav = e.state === "unavailable";
  const moving = e.state === "opening" || e.state === "closing";
  const pos = Math.round(openness(e));
  const open = isOpen(e);
  const word = valveWord(e);
  const kind = valveKind(e);
  const text = valveText(e);
  // The readout says how far open as a figure where the valve reports it, and the state's word otherwise.
  const figure = e.state !== "unknown" && e.position != null && pos > 0;

  // Opening a gas valve asks first: on the card a tap opens the sheet on the question, which the sheet holds.
  const asks = valveAsksFirst(e) && !unav;
  const guard = useGuardedAction<ValveAsk>({
    run: (a) => (a === "open" ? onOpenValve() : onSetPosition?.(a.position)),
    needsCode: () => false,
    settled: (a) => valveAskSettled(a, e),
    initial: action,
    disabled: !asks,
    askElsewhere: sheet ? undefined : (a) => onOpenDetails?.(a),
  });
  const pending = guard.pending;
  const openIt = asks ? () => guard.ask("open") : onOpenValve;

  // Nothing to press now (it is only read, or it only closes and is closed): a reading, its bare icon and its words.
  const press = valvePress(e);
  const reads = press == null && !unav;
  const orbAction = press === "stop" ? onStopValve : press === "close" ? onCloseValve : openIt;
  const orbLabel = press === "stop" ? `Stop ${e.name}` : press === "open" && asks ? `Open ${e.name}…` : e.name;

  // While the question stands the bar shows where it would go and takes no press; on Cancel it is back where the valve is.
  const settable = hasSettablePosition(e) && onSetPosition != null;
  const { shown, draft, held, draftTo, askTo, setTo } = useValvePosition(e, { onSetPosition, onCloseValve }, guard.ask, pending);
  const shownText = pending ? `Target ${shown}%` : shown === pos ? text : shown === 0 || shown === 100 ? positionText(shown) : `Open · ${shown}%`;
  const control = settable ? (
    <PositionBar id={`${uid}-p`} label={`${e.name} position${asks ? "…" : ""}`} position={shown} moving={moving && draft == null && held == null} text={shownText}
      disabled={pending != null} onChange={draftTo} onCommit={setTo} />
  ) : (
    // A compact row has room for one word between the arrows: which way it goes, else how far open it is.
    <OpenClose name={e.name} text={text} caption={card.compact && figure && pos < 100 ? (moving ? word : `${pos}%`) : text} onStop={press === "stop" ? onStopValve : undefined}
      close={{ onPress: onCloseValve, disabled: pending != null || !closesNow(e) }}
      open={{ onPress: openIt, disabled: pending != null || !opensNow(e), asks }} />
  );

  const icon = <ValveIcon open={open} stop={press === "stop"} />;
  // Its room, and in the sheet what it is; with no room to say, what it is, or since when where its name says that.
  const place = sheet && area && e.name !== kind ? `${area} · ${kind}`
    : area ?? (e.area || e.name === kind ? (sheet ? undefined : sinceFact(unav ? e.lastSeen : e.lastChanged)) : kind);
  // Stop takes the state's place between the arrows, so the status line leads with it.
  const status = press !== "stop" || settable || (card.compact && showControl === false) ? place
    : [text, !card.compact && place].filter(Boolean).join(" · ");
  return (
    <CardFrame
      card={card}
      name={e.name}
      // Open is a state: a tint, never a glow, which is light, heat or daylight coming in.
      attrs={{ "data-state": e.state, ...paint(reads ? "reading" : "state", 0) }}
      orb={!reads && (!pending || press === "stop") ? { label: orbLabel, pressed: open, intensity: pos / 100, onToggle: orbAction, children: icon } : undefined}
      glyph={icon}
      unavailable={unav}
      lastSeen={e.lastSeen}
      onOpen={onOpenDetails && (() => onOpenDetails())}
      status={status}
      value={text}
      readout={{ value: unav ? null : figure ? <>{pos}<span>%</span></> : word, duplicate: !pending, word: !figure }}
      onClose={onClose}
      closeLabel={`Close ${e.name} details`}
      closeFocus={!pending}
      reading={reads ? { label: text, content: <span className="hd-bar"><span className="hd-metric hd-metric-w">{text}</span></span> } : undefined}
      control={control}
      facts={pending ? undefined : { start: unav ? lastSeenFact(e.lastSeen) : lastChangedFact(e.lastChanged) }}
    >
      {sheet && asks && !pending && <p className="hd-sr">{valveAsksHint(e)}</p>}
      {!unav && (
        <SheetBlock>
          {pending && (
            <Confirm key={guard.pendingKey} busy={guard.busy} waiting={VALVE_ASK_WAITING} error={guard.failed ? ACTION_FAILED : null}
              question={valveQuestion(pending, e.name)} detail={valveAskDetail(pending, e)} action={valveAskAction(pending)}
              onConfirm={() => void guard.confirm()} onCancel={guard.close} />
          )}
          {settable && !asks && <ChoiceChips id={`${uid}-q`} label="Quick positions" options={QUICK_POSITIONS} value={moving ? null : pos} onChange={onSetPosition} />}
          {/* A gas valve's quick positions are its ends alone: closing it is one press, opening it asks. */}
          {settable && asks && !pending && (
            <ChoiceChips id={`${uid}-q`} label="Quick positions" options={QUICK_ENDS.map((q) => (q.value > 0 ? { ...q, label: `${q.label}…` } : q))} value={moving ? null : pos}
              onChange={(at) => (at > 0 ? askTo(at) : void onCloseValve())} />
          )}
        </SheetBlock>
      )}
      {history && !pending && <Today samples={history.samples} currentHour={history.currentHour} summary={e.lastChanged ? `${word} since ${e.lastChanged}` : ""} />}
    </CardFrame>
  );
}

export type ValveSheetProps = SheetProps<ValveCardProps>;

export const ValveSheet = detailsSheet(ValveCard);
