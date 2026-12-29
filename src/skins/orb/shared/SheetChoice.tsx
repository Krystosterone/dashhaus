import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { usePress } from "@dashhaus/core/primitives";
import { dropdown } from "./dropdown";
import { TogglePill } from "./ui";
import type { ChoiceOption } from "./ui";

export function SheetSwitch({ id, label, value, onChange }: {
  id: string; label: string; value: boolean | null | undefined; onChange: (value: boolean) => void;
}) {
  // An unknown state has no safe inverse. Keep both explicit commands available.
  if (value == null) return (
    <SheetChoice id={id} label={label} value={null} options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]} onChange={(v) => onChange(v === "on")} />
  );
  return (
    <div className="hd-setting">
      <span>{label}</span>
      <TogglePill binary label={label} on={value} onToggle={() => onChange(!value)}>{value ? "On" : "Off"}</TogglePill>
    </div>
  );
}

export function SheetChoice<T extends string | number>({ id, label, options, value, onChange }: {
  id: string; label: string; options: readonly ChoiceOption<T>[]; value: T | null | undefined; onChange: (v: T) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const press = usePress({ onPress: () => setOpen(!open) });
  const current = options.find((option) => option.value === value)?.label ?? value ?? "Unknown";

  useEffect(() => {
    const panel = menu.current;
    if (!open || !panel || !trigger.current) return;
    // UIkit flips the menu, but a short dialog can have too little room on either side.
    const anchor = trigger.current;
    const sheet = anchor.closest("dialog")?.getBoundingClientRect();
    const rect = anchor.getBoundingClientRect();
    const above = rect.top - (sheet?.top ?? 0);
    const below = (sheet?.bottom ?? window.innerHeight) - rect.bottom;
    const offset = 6;
    panel.style.setProperty("--menu-space", `${Math.max(above, below) - 2 * offset}px`);
    const drop = dropdown(panel, { mode: "click", toggle: false, animation: false, offset, pos: "bottom-right" });
    const focus = () => (panel.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? panel.querySelector("button"))?.focus();
    const close = () => setOpen(false);
    panel.addEventListener("shown", focus);
    panel.addEventListener("hide", close);
    drop.show(anchor, false);
    return () => {
      panel.removeEventListener("shown", focus);
      panel.removeEventListener("hide", close);
      drop.$destroy();
    };
  }, [open]);

  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    } else if (key === "ArrowDown" || key === "ArrowUp" || (open && (key === "Home" || key === "End"))) {
      event.preventDefault();
      if (!open) return setOpen(true);
      const buttons = Array.from(menu.current!.querySelectorAll("button"));
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      const next = key === "Home" ? 0 : key === "End" ? buttons.length - 1 : index + (key === "ArrowDown" ? 1 : -1);
      buttons[(next + buttons.length) % buttons.length]?.focus();
    }
  }

  return (
    <div className="hd-setting hd-choice"
      onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      // UIkit listens on document, where the shadow host would look like an outside press.
      onPointerDown={(event) => event.stopPropagation()}>
      <span id={id}>{label}</span>
      <button ref={trigger} onKeyDown={navigate} className="hd-choice-trigger" {...press} aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? id + "-menu" : undefined} aria-label={`${label} ${current}`}>
        <span>{current}</span>
      </button>
      {open && (
        <div ref={menu} id={id + "-menu"} className="hd-choice-menu" role="menu" aria-labelledby={id}>
          {options.map((option) => (
            <button type="button" key={option.value} onKeyDown={navigate} role="menuitemradio" tabIndex={-1} aria-checked={value === option.value}
              onClick={() => { dismiss(); onChange(option.value); }}>
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
