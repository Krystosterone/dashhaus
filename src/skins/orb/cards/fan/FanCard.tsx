import type { FanDirection, FanEntity, FanHistory } from "@dashhaus/core/entities/fan/types";
import { canSwitchFan } from "@dashhaus/core/entities/fan/power";
import { EITHER_WAY, EITHER_WAY_LEGEND, eitherWay, eitherWayHint } from "@dashhaus/core/entities/assumed";
import { percentOf, speedText } from "@dashhaus/core/entities/fan/speed";
import { DIRECTION_LABEL, fanAbilities, fanDirection, fanMode, fanWord, presetLabel } from "@dashhaus/core/entities/fan/labels";
import { lastChangedFact, lastSeenFact, sinceFact } from "@dashhaus/core/entities/facts";
import { todaySummary } from "@dashhaus/core/entities/today";
import { FanIcon } from "./icons";
import { SpeedBar } from "./parts";
import { CardFrame, ChoiceChips, SheetBlock, Today, TogglePill, detailsSheet, paint, useCard } from "../../shared/ui";
import { SheetChoice, SheetSwitch } from "../../shared/SheetChoice";
import type { CardProps, SheetProps } from "../../shared/ui";
import "./FanCard.css";

export interface FanCardProps extends CardProps {
  entity: FanEntity;
  /** Shown in the featured footprint and in the sheet. */
  history?: FanHistory;
  /** The orb, and the pill of a fan without speeds. */
  onToggle: () => void;
  /** Sheet, while its state is assumed or unknown (`eitherWay`): turn it on, or off, whatever it shows. */
  onTurnOn?: () => void;
  onTurnOff?: () => void;
  /** The speed groove, in percent. Omit, or a fan without speeds, and the slot is the On/Off pill. */
  onPercentageChange?: (percent: number) => void;
  /** Sheet: the preset dropdown. */
  onPresetChange?: (preset: string) => void;
  /** Sheet: oscillation, Off or On. */
  onOscillateChange?: (oscillating: boolean) => void;
  /** Sheet: a ceiling fan's direction. */
  onDirectionChange?: (direction: FanDirection) => void;
}

const DIRECTIONS = (["forward", "reverse"] as const).map((value) => ({ value, label: DIRECTION_LABEL[value] }));

/**
 * One fan (`fan.*`). It uses the same card anatomy and footprint matrix as every other card: the orb switches it;
 * the slot is the light card's groove, counted in the fan's speeds, or an On/Off pill for a fan without speeds;
 * the name, or a press and hold on the orb, opens the sheet with its presets, oscillation, direction and today.
 */
export function FanCard({ entity: e, history, variant, footprint, showControl, onToggle, onTurnOn, onTurnOff, onPercentageChange, onPresetChange, onOscillateChange, onDirectionChange, onOpenDetails, onClose }: FanCardProps) {
  const card = useCard("fn", { variant, footprint, showControl, area: e.area });
  const { uid, sheet, area } = card;
  const unav = e.state === "unavailable";
  const on = e.state === "on";
  // A fan that doesn't declare the way a press would switch it (no TURN_OFF, no TURN_ON) draws its icon bare, and its
  // state in words where the pill would be.
  const switchable = unav || canSwitchFan(e);
  // A state: on tints the orb, with no glow. Moving air is not light, heat or daylight, so a fan never claims the
  // energy bloom (attention-budget skill); the groove's fill and its words say how fast it runs.
  const colors = paint("state", 0);

  const count = e.speedCount ?? 0;
  const groove = !!(e.supportsSpeed && count >= 2 && onPercentageChange);
  const speed = on && e.supportsSpeed && e.percentage != null && count >= 2 ? speedText(e.percentage, count) : null;
  // The state word, once: the groove or the pill carries it, the compact row says it under the name.
  const word = fanWord(e, speed);
  // The pill's second voice: what tapping does, or how long it has run.
  const cue = on ? sinceFact(e.lastChanged) : "Turn on";
  // The status line names what it runs as, after the room: its preset, or that it sweeps.
  const mode = fanMode(e);
  // With no room to name (a titled bundle's lid names it), the status line carries its own detail.
  const since = unav ? e.lastSeen : e.lastChanged;
  const detail = mode ?? sinceFact(since) ?? null;

  const both = eitherWay(e) && !!onTurnOn && !!onTurnOff;
  const presets = e.supportsPreset && e.presetModes?.length ? e.presetModes : undefined;
  const extras = !unav && (
    both || (presets && onPresetChange) || (e.supportsOscillate && onOscillateChange) || (e.supportsDirection && onDirectionChange)
  );

  return (
    <CardFrame
      card={card}
      name={e.name}
      attrs={{ "data-state": e.state, ...colors }}
      orb={switchable ? { label: e.name, pressed: on, intensity: 0.7, onToggle, children: <FanIcon /> } : undefined}
      glyph={switchable ? undefined : <FanIcon />}
      unavailable={unav}
      lastSeen={e.lastSeen}
      onOpen={onOpenDetails}
      status={area ? <>{area}{mode && <span className="fn-mode"> · {mode}</span>}</> : !sheet && detail}
      setting={fanDirection(e)}
      statusTitle={area}
      value={word}
      readout={{ value: unav ? null : speed?.endsWith("%") ? <>{speed.slice(0, -1)}<span>%</span></> : word, duplicate: true, word: !speed?.endsWith("%") }}
      onClose={onClose}
      control={groove
        ? <SpeedBar id={`${uid}-speed`} label={`${e.name} speed`} percent={on && e.percentage != null ? e.percentage : percentOf(1, count)} count={count} on={on} onChange={onPercentageChange!} />
        : !switchable ? <p className="hd-st">{word}</p>
        : <TogglePill binary={!eitherWay(e) && !speed} label={`${e.name}: ${word}${cue ? ` · ${cue}` : ""}`} on={on} onToggle={onToggle} extra={cue}>{word}</TogglePill>}
      facts={{ start: unav ? lastSeenFact(e.lastSeen) : lastChangedFact(e.lastChanged), end: fanAbilities(e) }}
    >
      {extras && (
        <SheetBlock>
          {both && <>
            <p className="hd-note">{eitherWayHint(e)}</p>
            <ChoiceChips id={`${uid}-w`} label={EITHER_WAY_LEGEND} options={[...EITHER_WAY]} value={null} onChange={(v) => (v === "on" ? onTurnOn : onTurnOff)?.()} />
          </>}
          {presets && onPresetChange && (
            <SheetChoice id={`${uid}-p`} label="Preset" options={presets.map((p) => ({ value: p, label: presetLabel(p) }))} value={e.presetMode} onChange={onPresetChange} />
          )}
          {e.supportsOscillate && onOscillateChange && (
            <SheetSwitch id={`${uid}-o`} label="Oscillation" value={e.oscillating} onChange={onOscillateChange} />
          )}
          {e.supportsDirection && onDirectionChange && (
            <SheetChoice id={`${uid}-d`} label="Direction" options={DIRECTIONS} value={e.direction} onChange={onDirectionChange} />
          )}
        </SheetBlock>
      )}
      {history && <Today samples={history.samples} currentHour={history.currentHour} summary={todaySummary("on", history.onMinutes)} />}
    </CardFrame>
  );
}

export type FanSheetProps = SheetProps<FanCardProps>;

/** The fan's detail view in a modal sheet. */
export const FanSheet = detailsSheet(FanCard);
