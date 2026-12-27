import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HumidifierModule } from "./HumidifierModule";
import type { HumidifierModuleProps } from "./HumidifierModule";
import { HUMIDIFIER_SEEDS } from "@dashhaus/core/seeds/humidifier";

/*
 * What every field module does, whatever it is: its keys (a control's; a reading has none) press, a lit LED says on,
 * and unavailable blanks the screen and lays every key flat. The frame (footprints, details) is ModuleFrame's, tested
 * in shared/ui.test.tsx; test what this humidifier itself does here.
 */
const draw = (seed: keyof typeof HUMIDIFIER_SEEDS, footprint?: "compact" | "standard", props: Partial<HumidifierModuleProps> = {}) => {
  const onToggle = vi.fn();
  const onTargetChange = vi.fn();
  const onModeChange = vi.fn();
  const { container } = render(
    <HumidifierModule
      entity={HUMIDIFIER_SEEDS[seed].entity}
      footprint={footprint}
      onToggle={onToggle}
      onTargetChange={onTargetChange}
      onModeChange={onModeChange}
      {...props}
    />,
  );
  return { container, onToggle, onTargetChange, onModeChange, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-key")] };
};

describe("HumidifierModule", () => {
  it("presses each of its keys once, says what a press does, and lights their LEDs while it's on", () => {
    const { keys, onToggle } = draw("on");
    for (const key of keys) {
      expect(key.getAttribute("aria-label")).toMatch(/, turn off$/);
      expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
      fireEvent.click(key);
    }
    expect(onToggle).toHaveBeenCalledTimes(keys.length);
  });

  it("blanks the screen while unavailable, says when it was last seen, and lays every key flat with no state word", () => {
    const { container, keys } = draw("unavailable");
    expect(container.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("---");
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^Unavailable/);
    // Flat but still focusable, so a hold opens the details.
    expect(keys.every((key) => key.getAttribute("aria-disabled") === "true" && !key.disabled)).toBe(true);
    expect(container.querySelector(".fd-key-cap")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("leads a compact row with its key, or a reading's glyph", () => {
    expect(draw("on", "compact").container.querySelector(".fd-module > .fd-key, .fd-module > .fd-glyph")).not.toBeNull();
  });

  it("leads with the room's humidity, then what the target does and what the unit is doing", () => {
    const { container } = draw("on");
    expect(container.querySelector(".fd-read")?.textContent).toBe("38%");
    expect(container.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("0");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Humidifying");
    expect(container.querySelector(".fd-legend-n")?.textContent).toBe("Humidify to 45%");
  });

  it("sets the target on its fader, in whole percent between the unit's bounds", () => {
    const { onTargetChange } = draw("on");
    const fader = screen.getByRole("slider", { name: "Bedroom humidifier target humidity" }) as HTMLInputElement;
    expect([fader.min, fader.max, fader.value]).toEqual(["30", "80", "45"]);
    expect(fader.getAttribute("aria-valuetext")).toBe("45 percent");
    fireEvent.change(fader, { target: { value: "52" } });
    expect(onTargetChange).toHaveBeenCalledWith(52);
  });

  it("says a dehumidifier dries to its target", () => {
    const { container } = draw("dehumidifier");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Idle");
    expect(container.querySelector(".fd-legend-n")?.textContent).toBe("Dry to 50%");
  });

  it("is off with the room on its meta line and one wide key to turn it on, and no fader", () => {
    const { container } = draw("off");
    expect(container.querySelector(".fd-read")?.textContent).toBe("OFF");
    // spec/cards.md → its words live in core: the room's humidity as it is now, in the word every skin says it in.
    expect(container.querySelector(".fd-meta")?.textContent).toBe("47% now");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(container.querySelector(".fd-key-cap")?.textContent).toBe("Turn on");
  });

  it("says ON with its mode on the screen when it has no target or room reading, never a made-up number", () => {
    const { container } = draw("modeOnly");
    expect(container.querySelector(".fd-read")?.textContent).toBe("ON");
    expect(container.querySelector(".fd-meta")?.textContent).toContain("Sleep");
    expect(container.querySelector(".fd-key-cap")?.textContent).toBe("Turn off");
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("has no fader without onTargetChange, and keeps the target on its screen", () => {
    const { container } = draw("on", "standard", { onTargetChange: undefined });
    expect(screen.queryByRole("slider")).toBeNull();
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Humidify to 45%Humidifying");
  });

  it("steps the target one percent in the panel, and stops at the unit's bound", () => {
    const { onTargetChange } = draw("long", "standard", { defaultOpen: true });
    fireEvent.click(screen.getByRole("button", { name: "Lower target to 99%", hidden: true }));
    expect(onTargetChange).toHaveBeenCalledWith(99);
    expect(screen.getByRole("button", { name: "Raise target to 100%", hidden: true }).getAttribute("aria-disabled")).toBe("true");
  });

  it("chooses a mode in the panel, the current one announced as pressed", () => {
    const { onModeChange } = draw("on", "standard", { defaultOpen: true });
    expect(screen.getByRole("button", { name: "Set mode to Normal", hidden: true }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Set mode to Boost", hidden: true }));
    expect(onModeChange).toHaveBeenCalledWith("boost");
  });

  it("draws no mode keys for a unit without modes, with only one, or out of reach", () => {
    const { on, dehumidifier } = HUMIDIFIER_SEEDS;
    for (const entity of [dehumidifier.entity, { ...on.entity, modes: ["normal"] }, { ...on.entity, state: "unavailable" as const }]) {
      draw("on", "standard", { entity, defaultOpen: true });
      expect(screen.queryByRole("button", { name: /^Set mode to/, hidden: true })).toBeNull();
      cleanup();
    }
  });

  it("draws no Room channel in the panel while off for a unit that reports no room humidity, and no words of its own", () => {
    const off = HUMIDIFIER_SEEDS.off.entity;
    const { unmount } = render(<HumidifierModule entity={off} defaultOpen onToggle={vi.fn()} />);
    expect(screen.getByRole("dialog").textContent).toContain("Room");
    unmount();
    render(<HumidifierModule entity={{ ...off, currentHumidity: undefined }} defaultOpen onToggle={vi.fn()} />);
    expect(screen.getByRole("dialog").textContent).not.toContain("Room");
  });
});
