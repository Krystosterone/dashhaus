import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VacuumModule } from "./VacuumModule";
import { VACUUM_SEEDS } from "@dashhaus/core/seeds/vacuum";
import type { VacuumEntity } from "@dashhaus/core/entities/vacuum/types";

/* What every card does is verify/every-card.test.tsx's, the frame shared/ui.test.tsx's; this tests what the vacuum itself does. */
const handlers = () => ({ onStart: vi.fn(), onPause: vi.fn(), onReturnToBase: vi.fn(), onLocate: vi.fn(), onFanSpeedChange: vi.fn() });
const draw = (entity: VacuumEntity | keyof typeof VACUUM_SEEDS, footprint?: "compact" | "standard") => {
  const h = handlers();
  const { container } = render(<VacuumModule entity={typeof entity === "string" ? VACUUM_SEEDS[entity].entity : entity} footprint={footprint} {...h} />);
  return { container, handlers: h, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-module .fd-key")] };
};

describe("VacuumModule", () => {
  it("pauses a vacuum that cleans, its LED lit, and sends it home from Return", () => {
    const { container, keys, handlers: h } = draw("cleaning");
    expect(container.querySelector(".fd-read")?.textContent).toContain("RUN");
    expect(keys.map((k) => k.textContent)).toEqual(["Pause", "Return"]);
    expect(keys[1].getAttribute("aria-label")).toContain("Return");
    expect(keys[0].querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    for (const key of keys) fireEvent.click(key);
    expect(h.onPause).toHaveBeenCalledOnce();
    expect(h.onReturnToBase).toHaveBeenCalledOnce();
    expect(h.onStart).not.toHaveBeenCalled();
  });

  it("starts one that stands, and resumes a paused one; Return lies flat on the dock", () => {
    const docked = draw("docked");
    expect(docked.keys.map((k) => k.textContent)).toEqual(["Start", "Return"]);
    expect(docked.container.querySelector(".fd-meta")?.textContent).toBe("DockedCharging");
    for (const key of docked.keys) fireEvent.click(key);
    expect(docked.handlers.onStart).toHaveBeenCalledOnce();
    expect(docked.handlers.onReturnToBase).not.toHaveBeenCalled();
    expect(draw("paused").keys[0].textContent).toBe("Resume");
  });

  it("puts an error in an inverted block with what went wrong, and starts it again", () => {
    const { container, keys } = draw("error");
    expect(container.querySelector(".fd-meta .fd-warn[data-block]")?.textContent).toContain("Error");
    expect(container.querySelector(".fd-meta")?.textContent).toContain("Main brush jammed");
    expect(keys[0].textContent).toBe("Start again");
  });

  it("warns of a low battery on the plate while it stands away from the dock, never on it or on its way", () => {
    expect(draw("lowBattery").container.querySelector(".fd-module")?.textContent).toContain("Battery 9%");
    for (const state of ["docked", "cleaning", "returning"] as const)
      expect(draw({ ...VACUUM_SEEDS.lowBattery.entity, state }).container.querySelector(".fd-module")?.textContent).not.toContain("Battery 9%");
  });

  it("says an integration's own state in its words, with blank segments", () => {
    const { container } = draw("other");
    expect(container.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("----");
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^Emptying the bin/);
  });

  it("offers Locate and the fan speeds in the panel, and marks a low battery there", () => {
    const h = handlers();
    const { container, rerender } = render(<VacuumModule entity={VACUUM_SEEDS.cleaning.entity} {...h} defaultOpen />);
    fireEvent.click(screen.getByRole("button", { name: "Locate Robot vacuum: it plays a sound" }));
    fireEvent.click(screen.getByRole("button", { name: /^Fan speed / }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Turbo" }));
    expect(h.onLocate).toHaveBeenCalledOnce();
    expect(h.onFanSpeedChange).toHaveBeenCalledWith("turbo");
    expect(container.querySelector(".fd-hint .fd-warn")).toBeNull();
    rerender(<VacuumModule entity={VACUUM_SEEDS.lowBattery.entity} {...h} defaultOpen />);
    expect(container.querySelector(".fd-hint .fd-warn")?.textContent).toContain("Battery 9%");
  });

  it("rests while it stands in a state it names, through the module's rest, and lights while it moves", () => {
    for (const seed of ["docked", "paused"] as const) expect(draw(seed).container.querySelector(".fd-module")?.hasAttribute("data-rest")).toBe(true);
    const cleaning = draw("cleaning").container;
    expect(cleaning.querySelector(".fd-module")?.hasAttribute("data-rest")).toBe(false);
    const returning = draw({ ...VACUUM_SEEDS.cleaning.entity, state: "returning" });
    expect(returning.container.querySelector(".fd-module")?.hasAttribute("data-rest")).toBe(false);
    expect(returning.keys[0].querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    expect(returning.container.querySelector(".fd-meta")?.textContent).toContain("To the dock");
  });

  it("explains in its panel the press its first key offers", () => {
    for (const [seed, hint] of [["cleaning", "Pause stops it where it is."], ["basic", "Return sends it to its dock."], ["paused", "Resume carries on where it stopped."]] as const) {
      const { container, unmount } = render(<VacuumModule {...VACUUM_SEEDS[seed]} onStart={() => {}} onPause={() => {}} onReturnToBase={() => {}} defaultOpen />);
      expect(container.querySelector("dialog .fd-hint")?.textContent, seed).toBe(hint);
      unmount();
    }
  });
});
