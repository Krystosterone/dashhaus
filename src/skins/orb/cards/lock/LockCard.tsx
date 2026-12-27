import type { LockAction, LockEntity, LockOutcome, LockResult } from "@dashhaus/core/entities/lock/types";
import { BATTERY_ADVICE, batteryAdvice, batteryText, isLowBattery } from "@dashhaus/core/entities/battery";
import { lockSeverity } from "@dashhaus/core/entities/lock/severity";
import { JAMMED_MEANING, LOCK_WAITING, LOCK_WORD, lockAskAction, lockAskDetail, lockAsksHint, lockCodeFor, lockQuestion } from "@dashhaus/core/entities/lock/words";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { useGuardedAction } from "@dashhaus/core/primitives";
import { lastChangedFact, lastSeenFact, sinceFact } from "@dashhaus/core/entities/facts";
import { LockIcon } from "./icons";
import { AlertStatus, CardFrame, Confirm, Keypad, Said, SheetBlock, TogglePill, detailsSheet, paint, useCard } from "../../shared/ui";
import type { ActionCardProps, SheetProps } from "../../shared/ui";
import "./LockCard.css";

export type { LockAction, LockOutcome, LockResult };

export interface LockCardProps extends ActionCardProps<LockAction> {
  entity: LockEntity;
  /**
   * Lock it, with the code when the lock asks for one. A tap does this. Answer `wrong_code` when the lock wants a
   * code to lock too, and the sheet asks for it. With Home Assistant, `createLockHandlers` does all of this.
   */
  onLock?: (code?: string) => LockResult;
  /** Unlock it: only ever from the sheet's confirmation or its keypad, never from a tap on the card. */
  onUnlock?: (code?: string) => LockResult;
  /** Unlatch the door (`lock.open`), where the lock supports it; from the sheet, behind the same confirmation. */
  onOpenDoor?: (code?: string) => LockResult;
  /** View only: the lock's state and last change with nothing to press. Default: on when neither onLock nor onUnlock is given. */
  readOnly?: boolean;
}

/**
 * A door lock (one `lock.*`, with its device's battery). Locking is one tap on the orb or the pill. Unlocking never
 * is: a tap on a locked lock opens the sheet on its confirmation, or on the keypad when the lock asks for a code, and
 * a press and hold opens the sheet as on every card. Locked takes the security tint, as armed does; unlocked is the plain
 * surface. A jam or a low battery is a warn marker on the status line, never glow; a lock is a state, so it never
 * glows at all. It shows its last change, not a day's history.
 */
export function LockCard({ entity: e, variant, footprint, showControl, onLock, onUnlock, onOpenDoor, readOnly, onOpenDetails, onClose, action }: LockCardProps) {
  const card = useCard("lk", { variant, footprint, showControl, area: e.area });
  const { sheet, compact, area } = card;
  const unav = e.state === "unavailable";
  const locked = e.state === "locked";
  const moving = e.state === "locking" || e.state === "unlocking" || e.state === "opening";
  const jammed = e.state === "jammed";
  const ro = readOnly ?? (!onLock && !onUnlock);
  const colors = paint("state", 0);
  // Core's word; on its way it trails off, as every orb transition does ("Locking…").
  const word = `${LOCK_WORD[e.state]}${moving ? "…" : ""}`;
  // Core ranks it: a jam is urgent, a low battery advisory; the card draws the level it is given.
  const level = lockSeverity(e);

  // The question or keypad (sheet only), for the action waiting on it. A lock is only asked for in the sheet when it
  // turned out to want a code: a tap locks everywhere else.
  const handler = (a: LockAction) => (a === "lock" ? onLock : a === "unlock" ? onUnlock : onOpenDoor);
  const guard = useGuardedAction<LockAction>({
    run: (a, code) => handler(a)?.(code),
    needsCode: () => !!e.codeFormat,
    settled: (a) => unav || (a === "unlock" && e.state === "unlocked") || (a === "open" && e.state === "open") || (a === "lock" && e.state === "locked"),
    initial: action,
    disabled: ro,
    askElsewhere: sheet ? undefined : (a) => onOpenDetails?.(a),
  });
  const pending = guard.pending;
  const needsCode = guard.code || pending === "lock";

  /** The tap: lock an unlocked (or jammed, or open) lock at once; ask before unlocking a locked one. */
  const tap = () => {
    if (ro || unav || moving || pending) return;
    if (locked) guard.ask("unlock");
    else void guard.attempt("lock");
  };

  const lowBattery = !unav && isLowBattery(e.battery);
  const warning = level === "urgent" ? LOCK_WORD.jammed : level === "advisory" ? batteryText(e.battery!) : null;
  const alertLabel = level === "urgent" ? `Warning: ${e.name}: jammed, it ${JAMMED_MEANING.toLowerCase()}`
    : level === "advisory" ? `Warning: ${e.name}: ${batteryAdvice(e.battery!)}`
    : null;
  const since = sinceFact(e.lastChanged);
  // A jam is urgent and a low battery advisory: both are a warn marker, so the jam says what it means (attention-budget: words, not brightness); a compact row has room only for the word.
  const status = alertLabel ? <AlertStatus label={alertLabel}>{level === "urgent" && !compact ? `${warning} · ${JAMMED_MEANING.toLowerCase()}` : warning}</AlertStatus> : area ?? (unav ? "Unavailable" : since);
  // What a tap does, in the pill's second voice; while it waits, nothing.
  const cue = locked ? "Unlock…" : jammed ? undefined : "Lock";
  const orbLabel = unav ? `${e.name}: Unavailable` : moving ? `${e.name}: ${word}` : locked ? `Unlock ${e.name}…` : `Lock ${e.name}`;

  let slot;
  if (ro || moving) slot = <p className="hd-st lk-st" data-moving={moving || undefined}>{word}{ro && e.changedBy && !moving ? <span className="lk-st-x"> by {e.changedBy}</span> : null}</p>;
  else slot = (
    <TogglePill label={locked ? `${e.name}: Locked · Unlock…` : jammed ? `${e.name}: Jammed · Lock again` : `${e.name}: ${word} · Lock`} on={locked} onToggle={tap} action={cue}>
      {jammed ? "Lock again" : word}
    </TogglePill>
  );

  const icon = <LockIcon open={!unav && !locked && e.state !== "locking"} alert={jammed} />;
  const canOpen = e.supportsOpen && !!onOpenDoor && !ro && !unav && !moving && e.state !== "open";
  const sheetStatus = jammed ? status : alertLabel ? <>{status} · {word}</> : [word, area].filter(Boolean).join(" · ");
  const verb = cue ?? "Lock again";
  const battery = e.battery != null && !unav && (!lowBattery || jammed) ? batteryText(e.battery) : null;
  const hint = sheet && lockAsksHint(locked, canOpen);
  const details = (
    <div className="hd-acts">
      {hint && <p className="hd-sr">{hint}</p>}
      <TogglePill label={verb} onToggle={tap}>{verb}</TogglePill>
      {canOpen && <TogglePill label="Open door…" onToggle={() => guard.ask("open")}>Open door…</TogglePill>}
    </div>
  );

  return (
    <CardFrame
      card={card}
      name={e.name}
      attrs={{ "data-state": e.state, ...colors }}
      level={level}
      orb={ro || sheet ? undefined : { label: orbLabel, pressed: locked, intensity: 0, onToggle: tap, children: icon }}
      glyph={icon}
      unavailable={unav}
      lastSeen={e.lastSeen}
      onOpen={onOpenDetails && (() => onOpenDetails())}
      status={sheet ? (unav ? area : sheetStatus) : !ro && !moving && !unav && cue
        ? alertLabel ? <>{status}<Said word={word} behind /></> : <><Said word={word} rest={!!status} />{status}</>
        : status}
      value={alertLabel ? warning : word}
      alert={alertLabel}
      bareValue={jammed ? warning : word}
      readout={{ value: unav ? null : word, duplicate: true, word: true }}
      onClose={onClose}
      closeFocus={!pending}
      slot={!sheet || unav || (!ro && !moving && !pending)}
      control={sheet ? details : slot}
      facts={pending ? undefined : {
        start: unav ? lastSeenFact(e.lastSeen) : lastChangedFact(e.lastChanged, e.changedBy),
        end: [ro && "View only", battery, lowBattery && BATTERY_ADVICE].filter(Boolean).join(" · "),
      }}
    >
      {!unav && (
        <SheetBlock>
          {pending && (needsCode
            ? <Keypad key={pending} prompt={`Enter the code to ${lockCodeFor(pending)}`} text={e.codeFormat === "text"} onSubmit={guard.submit} onCancel={guard.close} />
            : <Confirm key={pending} busy={guard.busy} waiting={LOCK_WAITING} error={guard.failed ? ACTION_FAILED : null}
                question={lockQuestion(pending, e.name)} detail={lockAskDetail(pending, e.name)} action={lockAskAction(pending)}
                onConfirm={() => void guard.confirm()} onCancel={guard.close} />)}
        </SheetBlock>
      )}

      {card.featured && !sheet && !unav && e.battery != null && (
        <dl className="lk-last">
          {/* The figure keeps its own ink: the status line's marker already says a low battery (spec/orb.md). */}
          {e.battery != null && <div><dt>Battery</dt><dd>{lowBattery ? `${e.battery}% · ${BATTERY_ADVICE}` : `${e.battery}%`}</dd></div>}
        </dl>
      )}
    </CardFrame>
  );
}

export type LockSheetProps = SheetProps<LockCardProps>;

export const LockSheet = detailsSheet(LockCard);
