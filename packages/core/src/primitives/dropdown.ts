import { useEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent } from "react";
import { usePress } from "./press";
import { dropdown } from "./dropdownKit";

/** A single choice in a dialog. The skin draws the trigger, the menu and its radio items. */
export function useDropdown({ id, label, current, disabled }: {
  id: string; label: string; current: string | number; disabled?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const press = usePress({ disabled, onPress: () => setOpen(!open) });
  if (disabled && open) setOpen(false);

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

  return {
    open,
    root: {
      onBlur(event: FocusEvent<HTMLDivElement>) {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      },
      // UIkit listens on document, where the shadow host would look like an outside press.
      onPointerDown: (event: PointerEvent) => event.stopPropagation(),
    },
    trigger: {
      ...press, ref: trigger, onKeyDown: navigate,
      "aria-haspopup": "menu" as const, "aria-expanded": open,
      "aria-controls": open ? id + "-menu" : undefined, "aria-label": `${label} ${current}`,
    },
    menu: { ref: menu, id: id + "-menu", role: "menu", "aria-labelledby": id },
    item: (checked: boolean, choose: () => void) => ({
      type: "button" as const, onKeyDown: navigate, role: "menuitemradio", tabIndex: -1, "aria-checked": checked,
      onClick() { dismiss(); choose(); },
    }),
  };
}
