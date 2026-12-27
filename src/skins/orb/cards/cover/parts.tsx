import { AnnounceChange, LevelTrack } from "../../shared/ui";
import { snapEnds } from "@dashhaus/core/entities/cover/position";
import { positionText } from "@dashhaus/core/entities/cover/words";

/**
 * The window, on one bar: the groove is the fabric, the accent is the daylight let through.
 * Curtains: two panels close in from both ends, and dragging away from the middle pulls them apart.
 * Blinds and shades: one panel covers from the right; drag right to open.
 * Tap jumps (animated); drags follow the finger; the ends are magnetic; while the cover moves, the fabric glides linearly.
 * A garage door, door or gate's bar draws where it is dragged and asks once it is let go (`onCommit`).
 */
export function PositionBar({ id, label, kind, position, moving, disabled, text, onChange, onCommit }: {
  id: string; label: string; kind: "curtain" | "shade"; position: number; moving: boolean; disabled?: boolean; text: string; onChange: (v: number) => void;
  /** Called once a tap or a drag lets go, with where it ended: the position is set then, or asked then on a cover that asks first. */
  onCommit?: (v: number) => void;
}) {
  return (
    <LevelTrack
      id={id}
      label={label}
      slider={{
        value: Math.round(position),
        min: 0,
        max: 100,
        snap: (raw) => snapEnds(Math.round(raw)),
        valueText: positionText,
        disabled,
        onChange,
        onCommit,
      }}
      className="cv-bar"
      origin={kind === "curtain" ? "center" : "start"}
      text={() => text}
      data-moving={moving || undefined}
    />
  );
}

const IconUp = () => <svg className="hd-step-i" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 8.5 7 5l3.5 3.5" /></svg>;
const IconDown = () => <svg className="hd-step-i" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 5.5 7 9l3.5-3.5" /></svg>;

/**
 * For covers without a position (most garage doors, and every cover whose position isn't set here): close at one end, open at the other, state or Stop in the middle. The end that can't act lies flat; `either`, where the cover
 * is isn't known, so both ends act. `asks`: its ends ask first, which their names say with an ellipsis ("Close Garage
 * door…"), as every orb action that asks does. `flat`: both ends lie flat, while a question already stands or while it
 * moves where it can't be stopped.
 */
export function OpenCloseControl({ name, open, moving, either = false, asks = false, flat = false, text, caption = text, canStop, onOpen, onClose, onStop }: {
  name: string; open: boolean; moving: boolean; either?: boolean; asks?: boolean; flat?: boolean; text: string; caption?: string; canStop: boolean; onOpen: () => void; onClose: () => void; onStop: () => void;
}) {
  const more = asks ? "…" : "";
  return (
    <div className="hd-step" data-open={open || undefined} role="group" aria-label={name}>
      <button type="button" className="hd-btn hd-step-b cv-oc-b" aria-label={`Close ${name}${more}`} disabled={flat || (!open && !moving && !either)} onClick={onClose}><span><IconDown /></span></button>
      <AnnounceChange label={name} value={text} />
      {moving && canStop
        ? <button type="button" className="cv-oc-stop hd-step-label hd-inset-hit" onClick={onStop}><i aria-hidden="true" />Stop</button>
        : caption && <span className="cv-oc-v hd-step-label">{caption}</span>}
      <button type="button" className="hd-btn hd-step-b cv-oc-b" aria-label={`Open ${name}${more}`} disabled={flat || (open && !moving && !either)} onClick={onOpen}><span><IconUp /></span></button>
    </div>
  );
}
