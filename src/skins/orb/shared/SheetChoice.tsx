import { useDropdown } from "@dashhaus/core/primitives/dropdown";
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
  const current = options.find((option) => option.value === value)?.label ?? value ?? "Unknown";
  const drop = useDropdown({ id, label, current });
  return (
    <div className="hd-setting hd-choice" {...drop.root}>
      <span id={id}>{label}</span>
      <button className="hd-choice-trigger" {...drop.trigger}>
        <span>{current}</span>
      </button>
      {drop.open && (
        <div className="hd-choice-menu" {...drop.menu}>
          {options.map((option) => (
            <button key={option.value} {...drop.item(value === option.value, () => onChange(option.value))}>
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
