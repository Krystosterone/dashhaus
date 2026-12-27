import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToggleModule } from "./ToggleModule";
import { TOGGLE_SEEDS, TOGGLE_WORST_CASE } from "@dashhaus/core/seeds/toggle";
import type { ToggleSeed } from "@dashhaus/core/seeds/toggle";

const draw = ({ entity }: ToggleSeed, footprint?: "compact" | "standard") => {
  const onToggle = vi.fn();
  const { container } = render(<ToggleModule entity={entity} footprint={footprint} onToggle={onToggle} />);
  return { container, onToggle, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-key")] };
};

describe("ToggleModule", () => {
  it("says ON with until when on the screen, and since when beside it", () => {
    const { container } = draw(TOGGLE_SEEDS.dnd);
    expect(container.querySelector(".fd-read")?.textContent).toBe("ON");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Until 12:54Since 11:02");
    expect(screen.getByRole("button", { name: "Do Not Disturb" }).textContent).toBe("On");
  });

  it("says OFF and since when while off, its pictogram unlit", () => {
    const { container } = draw(TOGGLE_SEEDS.quiet);
    expect(container.querySelector(".fd-read")?.textContent).toBe("OFF");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Since 07:15");
    expect(container.querySelector<HTMLElement>(".fd-pict")?.dataset.lit).toBe("false");
  });

  it("lights its pictogram in the figure's ink, never a parameter's colour", () => {
    const pict = draw(TOGGLE_SEEDS.guest).container.querySelector<HTMLElement>(".fd-pict");
    expect(pict?.dataset.param).toBe("neutral");
    expect(pict?.dataset.lit).toBe("true");
  });

  it("keeps its key square and its screen in a compact row", () => {
    const { container } = draw(TOGGLE_SEEDS.dnd, "compact");
    expect(container.querySelector(".fd-module > .fd-key")?.hasAttribute("data-wide")).toBe(false);
    expect(container.querySelector(".fd-read")?.textContent).toBe("ON");
  });

  it("draws a mode with no icon or area", () => {
    const { container } = draw(TOGGLE_WORST_CASE[2]);
    expect(container.querySelector(".fd-area")).toBeNull();
    expect(container.querySelector(".fd-pict svg path")).not.toBeNull();
  });

  it("opens the panel from the name: what it does, when it turns off, and the duration it was turned on with", () => {
    const onTurnOnFor = vi.fn();
    render(<ToggleModule entity={TOGGLE_SEEDS.dnd.entity} onToggle={vi.fn()} onTurnOnFor={onTurnOnFor} />);
    fireEvent.click(screen.getByRole("button", { name: "Do Not Disturb details" }));
    const panel = screen.getByRole("dialog", { name: "Do Not Disturb details", hidden: true });
    expect(within(panel).getByText(/Silences phone notifications/)).toBeTruthy();
    expect(panel.querySelector(".fd-chan")?.textContent).toBe("12:54Turns off");
    const group = within(panel).getByRole("group", { name: "Keep on", hidden: true });
    expect(within(group).getByRole("button", { name: "1 hour", hidden: true }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(group).getByRole("button", { name: "Morning, 07:00", hidden: true }));
    expect(onTurnOnFor).toHaveBeenCalledWith("morning");
  });

  it("offers ways to turn it on while off, none chosen, and none without onTurnOnFor", () => {
    const { unmount } = render(<ToggleModule entity={TOGGLE_SEEDS.quiet.entity} defaultOpen onToggle={vi.fn()} onTurnOnFor={vi.fn()} />);
    const group = screen.getByRole("group", { name: "Turn on for", hidden: true });
    expect(within(group).getAllByRole("button", { hidden: true }).map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false"]);
    unmount();
    render(<ToggleModule entity={TOGGLE_SEEDS.quiet.entity} defaultOpen onToggle={vi.fn()} />);
    expect(screen.queryByRole("group", { hidden: true })).toBeNull();
  });

  it("lays the panel's keys flat while unavailable", () => {
    render(<ToggleModule entity={TOGGLE_SEEDS.unavailable.entity} defaultOpen onToggle={vi.fn()} onTurnOnFor={vi.fn()} />);
    const panel = screen.getByRole("dialog", { hidden: true });
    expect(within(panel).getAllByRole("button", { hidden: true }).filter((b) => !b.getAttribute("aria-label")?.startsWith("Close")).every((b) => (b as HTMLButtonElement).disabled || b.getAttribute("aria-disabled") === "true")).toBe(true);
  });

  it("says Unknown rather than OFF, and offers on and off apart in the panel while its state is unsure", () => {
    const onTurnOn = vi.fn();
    const onTurnOff = vi.fn();
    const { container } = render(<ToggleModule entity={TOGGLE_SEEDS.unknown.entity} onToggle={vi.fn()} onTurnOn={onTurnOn} onTurnOff={onTurnOff} defaultOpen />);
    expect(container.querySelector(".fd-read")?.textContent).not.toContain("OFF");
    fireEvent.click(screen.getByRole("button", { name: "Porch heater, turn off" }));
    expect(onTurnOff).toHaveBeenCalledOnce();
    expect(screen.getByText("Its state isn't known yet, so both are here.")).toBeTruthy();
  });
});
