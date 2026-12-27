import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DysonModule } from "./DysonModule";
import { DYSON_SEEDS } from "@dashhaus/core/seeds/dyson";

/*
 * What every field module does, whatever it is: its keys (a control's; a reading has none) press, a lit LED says on,
 * what asks first never acts on one press, and unavailable blanks the screen and lays every key flat, still focusable
 * so a hold opens the details (spec/field.md → Unavailable). The frame (footprints, details) is ModuleFrame's, tested
 * in shared/ui.test.tsx; test what this dyson itself does here.
 */
const draw = (seed: keyof typeof DYSON_SEEDS, footprint?: "compact" | "standard") => {
  const handlers = { onToggle: vi.fn() };
  const { container } = render(<DysonModule entity={DYSON_SEEDS[seed].entity} footprint={footprint} {...handlers} />);
  return { container, handlers, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-module .fd-key")] };
};

describe("DysonModule", () => {
  it("presses each of its keys once, lights a latching key's LED while it's on, and never acts on what asks first", () => {
    const { container, keys, handlers } = draw("on");
    const on = container.querySelector(".fd-module")?.getAttribute("data-state") === "on";
    expect(keys.length).toBe(Object.keys(handlers).length);
    for (const key of keys) {
      if (key.hasAttribute("aria-pressed")) expect(key.getAttribute("aria-pressed")).toBe(String(on));
      fireEvent.click(key);
    }
    expect(handlers.onToggle).toHaveBeenCalledTimes(1);
  });

  it("blanks the screen while unavailable, says when it was last seen, and lays every key flat with no state word", () => {
    const { container, keys, handlers } = draw("unavailable");
    expect(container.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("---");
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^Unavailable/);
    // Flat, not disabled: it keeps its focus and its hold, so the details still open; a press does nothing.
    for (const key of keys) {
      expect(key.disabled).toBe(false);
      expect(key.getAttribute("aria-disabled")).toBe("true");
      fireEvent.click(key);
    }
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled();
    expect(container.querySelector(".fd-key-cap")).toBeNull();
  });

  it("leads a compact row with its key, or a reading's glyph", () => {
    expect(draw("on", "compact").container.querySelector(".fd-module > .fd-key, .fd-module > .fd-glyph")).not.toBeNull();
  });
});

describe("DysonModule, the Dyson's own", () => {
  const all = () => ({
    onToggle: vi.fn(), onPercentageChange: vi.fn(), onAutoChange: vi.fn(), onOscillateChange: vi.fn(), onOscillationModeChange: vi.fn(),
    onDirectionChange: vi.fn(), onNightModeChange: vi.fn(), onHeatChange: vi.fn(), onHeatTargetChange: vi.fn(),
  });

  it("says its step out of ten, AUTO or OFF on the screen, then the air or what it runs as", () => {
    const { container, rerender } = render(<DysonModule entity={{ ...DYSON_SEEDS.on.entity, oscillating: false }} {...all()} />);
    expect(container.querySelector(".fd-read")?.textContent).toContain("of 10");
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^Air good/);
    rerender(<DysonModule entity={DYSON_SEEDS.heating.entity} {...all()} />);
    expect(container.querySelector(".fd-read")?.textContent).toBe("AUTO");
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^Heat 23°/);
    expect(container.querySelector("input[type=range]")?.getAttribute("aria-valuetext")).toBe("Auto, choosing its own speed");
    rerender(<DysonModule entity={DYSON_SEEDS.off.entity} {...all()} />);
    expect(container.querySelector(".fd-read")?.textContent).toBe("OFF");
  });

  it("leads with poor air, then a worn filter, behind the warning marker", () => {
    const { container, rerender } = render(<DysonModule entity={DYSON_SEEDS.poorAir.entity} {...all()} />);
    expect(container.querySelector(".fd-meta")?.textContent).toContain("Poor air");
    rerender(<DysonModule entity={DYSON_SEEDS.filter.entity} footprint="compact" {...all()} />);
    expect(container.textContent).toContain("Change filter");
  });

  it("sets Auto, the sweep, the airflow, night mode and heat from its panel", () => {
    const handlers = all();
    const { getByRole, queryByRole, rerender } = render(<DysonModule entity={{ ...DYSON_SEEDS.heating.entity, oscillating: true, oscillationMode: "90°" }} defaultOpen {...handlers} />);
    fireEvent.click(getByRole("button", { name: "Set mode to Manual" }));
    fireEvent.click(getByRole("button", { name: "Oscillate 180°" }));
    fireEvent.click(getByRole("button", { name: "Stop oscillating" }));
    fireEvent.click(getByRole("button", { name: "Airflow back" }));
    fireEvent.click(getByRole("button", { name: "Night mode" }));
    fireEvent.click(getByRole("button", { name: "Heat" }));
    expect(handlers.onAutoChange).toHaveBeenCalledWith(false);
    expect(handlers.onOscillationModeChange).toHaveBeenCalledWith("180°");
    expect(handlers.onOscillateChange).toHaveBeenCalledWith(false);
    expect(handlers.onDirectionChange).toHaveBeenCalledWith("reverse");
    expect(handlers.onNightModeChange).toHaveBeenCalledWith(true);
    expect(handlers.onHeatChange).toHaveBeenCalledWith(false);
    expect(getByRole("group", { name: "Hot+Cool, heat to" })).toBeTruthy();
    // The heat's target shows only while heat is on.
    rerender(<DysonModule entity={{ ...DYSON_SEEDS.heating.entity, heatOn: false }} defaultOpen {...handlers} />);
    expect(queryByRole("group", { name: "Hot+Cool, heat to" })).toBeNull();
  });

  it("aims a Pure Cool on its angles: Still or a width on the keys, where it points on the dial", () => {
    const handlers = { ...all(), onAimChange: vi.fn(), onSpreadChange: vi.fn() };
    const { container, getByRole, queryByRole, rerender } = render(<DysonModule entity={DYSON_SEEDS.pointing.entity} defaultOpen {...handlers} />);
    expect(getByRole("button", { name: "Hold still" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(getByRole("button", { name: "Oscillate 90°" }));
    expect(handlers.onSpreadChange).toHaveBeenCalledWith(90);
    const dial = getByRole("slider", { name: "Purifier aims" });
    expect(dial.getAttribute("aria-valuetext")).toBe("Points 58° right");
    fireEvent.change(dial, { target: { value: "175" } });
    expect(handlers.onAimChange).toHaveBeenCalledWith(175);
    // Ahead is at its top, and it shows only while the fan oscillates.
    rerender(<DysonModule entity={{ ...DYSON_SEEDS.pointing.entity, oscillationLow: 175, oscillationHigh: 175 }} defaultOpen {...handlers} />);
    expect(container.querySelector<SVGElement>(".fd-dial-cap")?.style.transform).toBe("rotate(0deg)");
    rerender(<DysonModule entity={{ ...DYSON_SEEDS.pointing.entity, oscillating: false }} defaultOpen {...handlers} />);
    expect(queryByRole("slider", { name: "Purifier aims" })).toBeNull();
  });

  it("prints every reading in Dyson's bands, and its filters, in its panel, marking a poor one and a worn one", () => {
    const { container, getByText, rerender } = render(<DysonModule entity={DYSON_SEEDS.heating.entity} defaultOpen {...all()} />);
    expect(getByText("PM2.5").parentElement?.textContent).toBe("PM2.541 µg/m³Fair");
    expect(getByText("Filter").parentElement?.textContent).toBe("Filter38%");
    const warned = () => [...container.querySelectorAll(".fd-dy-item")].filter((item) => item.querySelector(".fd-warn")).map((item) => item.querySelector("dt")?.textContent);
    expect(warned()).toEqual([]);
    expect(container.querySelector(".fd-chan")?.textContent).toBe("FairAir");
    rerender(<DysonModule entity={{ ...DYSON_SEEDS.poorAir.entity, filters: DYSON_SEEDS.filter.entity.filters }} defaultOpen {...all()} />);
    expect(warned()).toEqual(["PM2.5", "HEPA filter", "Carbon filter"]);
  });
});
