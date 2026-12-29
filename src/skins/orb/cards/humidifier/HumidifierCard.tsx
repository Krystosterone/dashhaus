import type { HumidifierEntity, HumidifierHistory } from "@dashhaus/core/entities/humidifier/types";
import { ACTION_LABEL, fmtHumidity, humidifierFacts, modeLabel, targetVerb } from "@dashhaus/core/entities/humidifier/labels";
import { lastChangedFact, lastSeenFact, nowText } from "@dashhaus/core/entities/facts";
import { todaySummary } from "@dashhaus/core/entities/today";
import { HumidifierIcon } from "./icons";
import { CardFrame, SheetBlock, Stepper, Today, TogglePill, detailsSheet, paint, useCard } from "../../shared/ui";
import { SheetChoice } from "../../shared/SheetChoice";
import type { CardProps, SheetProps } from "../../shared/ui";
import "./HumidifierCard.css";

export interface HumidifierCardProps extends CardProps {
  entity: HumidifierEntity;
  /** Shown in the featured footprint and in the sheet. */
  history?: HumidifierHistory;
  /** Orb, and the Turn on pill: switch it off, or back on. */
  onToggle: () => void;
  onTargetChange?: (humidity: number) => void;
  onModeChange?: (mode: string) => void;
}

/** HA sets humidity in whole percent. */
const STEP = 1;

/**
 * One humidifier or dehumidifier (`humidifier.*`). It uses the same card anatomy and footprint matrix
 * as every other card: the orb switches it; the slot sets the target humidity; the name, or a press and
 * hold on the orb, opens the sheet with its modes and today's history.
 */
export function HumidifierCard({ entity: e, history, variant, footprint, showControl, onToggle, onTargetChange, onModeChange, onOpenDetails, onClose }: HumidifierCardProps) {
  const card = useCard("hu", { variant, footprint, showControl, area: e.area });
  const { uid, sheet, compact, featured, area } = card;
  const unav = e.state === "unavailable";
  const on = e.state === "on";
  // A state: on tints the orb, with no glow. Humidifying is not light or heat, so it never claims the
  // energy bloom (attention-budget skill); the action words say whether it is working.
  const colors = paint("state", 0);

  const cur = unav ? undefined : e.currentHumidity;
  const target = on ? e.targetHumidity : undefined;
  const action = on ? e.action : undefined;
  const statusParts = unav ? [] : [cur != null ? (compact ? `${fmtHumidity(cur)}%` : nowText(`${fmtHumidity(cur)}%`)) : null, action ? ACTION_LABEL[action] : !on ? ACTION_LABEL.off : null].filter(Boolean);
  // With nothing measured or reported, the status line names the room, as a toggle's does; so does an unavailable
  // unit, a control keeping its room while the slot says Unavailable (spec/orb.md → One state vocabulary).
  const status = statusParts.length ? statusParts.join(" · ") : unav ? area ?? "Unavailable" : area;
  // A featured card's large readout says the humidity; the status line's copy shows where the card is too narrow for it.
  // What the unit is doing follows it, else its room. With neither, the large figure stands alone.
  const large = featured && !sheet && cur != null;
  const after = large ? (action ? ACTION_LABEL[action] : !on ? ACTION_LABEL.off : area) : undefined;
  const setText = unav ? "Unavailable" : !on ? "Off" : target != null ? `${targetVerb(e.kind)} ${fmtHumidity(target)}%` : e.mode ? modeLabel(e.mode) : "On";

  let slot;
  if (!on) slot = <TogglePill label={`${e.name}: Off, turn on`} on={false} onToggle={onToggle} turnOn>Turn on</TogglePill>;
  else if (target != null && onTargetChange) {
    slot = <Stepper label={`${e.name} target humidity`} kicker={compact ? undefined : targetVerb(e.kind)} value={target} unit="%" format={fmtHumidity} min={e.minHumidity} max={e.maxHumidity} step={STEP} onChange={onTargetChange} />;
  } else {
    const word = target != null ? `${fmtHumidity(target)}%` : "On";
    const cue = e.mode ? modeLabel(e.mode) : undefined;
    slot = <TogglePill label={`${e.name}: ${word}${cue ? ` · ${cue}` : ""}`} on onToggle={onToggle} extra={cue}>{word}</TogglePill>;
  }

  // The compact value appears under the name, or in place of a hidden control.
  const subText = cur != null ? `${fmtHumidity(cur)}% · ${setText}` : setText;

  return (
    <CardFrame
      card={card}
      name={e.name}
      attrs={{ "data-state": e.state, "data-action": action ?? (on ? "on" : "off"), ...colors }}
      orb={{ label: e.name, pressed: on, intensity: 0.7, onToggle, children: <HumidifierIcon kind={e.kind} /> }}
      unavailable={unav}
      lastSeen={e.lastSeen}
      onOpen={onOpenDetails}
      status={large ? <><span className="hu-now">{nowText(`${fmtHumidity(cur)}%`)}{after && " · "}</span>{after}</> : sheet && area && status !== area && !unav ? `${area} · ${status}` : status}
      value={subText}
      bareValue={setText}
      readout={{ duplicate: sheet, label: large ? nowText(`${fmtHumidity(cur)}%`) : undefined, value: cur == null ? null : <>{fmtHumidity(cur)}<span>%</span></> }}
      onClose={onClose}
      control={slot}
      facts={{ start: unav ? lastSeenFact(e.lastSeen) : lastChangedFact(e.lastChanged), end: humidifierFacts(e, unav) }}
    >
      {!unav && onModeChange && e.modes && e.modes.length > 1 && (
        <SheetBlock>
          <SheetChoice id={`${uid}-m`} label="Mode" options={e.modes.map((m) => ({ value: m, label: modeLabel(m) }))} value={e.mode} onChange={onModeChange} />
        </SheetBlock>
      )}
      {history && <Today samples={history.samples} currentHour={history.currentHour} summary={todaySummary("on", history.onMinutes)} />}
    </CardFrame>
  );
}

export type HumidifierSheetProps = SheetProps<HumidifierCardProps>;

export const HumidifierSheet = detailsSheet(HumidifierCard);
