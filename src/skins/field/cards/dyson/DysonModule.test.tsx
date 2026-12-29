import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DysonModule } from "./DysonModule";
import { DYSON_SEEDS } from "@dashhaus/core/seeds/dyson";

/* What every card does is verify/every-card.test.tsx's, the frame shared/ui.test.tsx's; this tests what the dyson itself does. */
describe("DysonModule", () => {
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
    fireEvent.click(getByRole("button", { name: /^Mode / }));
    fireEvent.click(getByRole("menuitemradio", { name: "Manual" }));
    fireEvent.click(getByRole("button", { name: /^Oscillation / }));
    fireEvent.click(getByRole("menuitemradio", { name: "180°" }));
    fireEvent.click(getByRole("button", { name: /^Oscillation / }));
    fireEvent.click(getByRole("menuitemradio", { name: "Off" }));
    fireEvent.click(getByRole("button", { name: /^Airflow / }));
    fireEvent.click(getByRole("menuitemradio", { name: "Back" }));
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

  it("offers both commands for an unknown sweep and latches when the device reports its state", () => {
    const handlers = all();
    const fan = { ...DYSON_SEEDS.on.entity, oscillationModes: undefined, oscillationBy: undefined };
    const { getByRole, rerender } = render(<DysonModule entity={{ ...fan, oscillating: undefined }} defaultOpen {...handlers} />);
    fireEvent.click(getByRole("button", { name: "Oscillation Unknown" }));
    expect(getByRole("menuitemradio", { name: "Off", checked: false })).toBeTruthy();
    fireEvent.click(getByRole("menuitemradio", { name: "On", checked: false }));
    expect(handlers.onOscillateChange).toHaveBeenCalledWith(true);
    rerender(<DysonModule entity={{ ...fan, oscillating: true }} defaultOpen {...handlers} />);
    fireEvent.click(getByRole("button", { name: "Oscillate", pressed: true }));
    expect(handlers.onOscillateChange).toHaveBeenLastCalledWith(false);
  });

  it("aims a Pure Cool on its angles: Still or a width in the menu, where it points on the dial", () => {
    const handlers = { ...all(), onAimChange: vi.fn(), onSpreadChange: vi.fn() };
    const { container, getByRole, queryByRole, rerender } = render(<DysonModule entity={DYSON_SEEDS.pointing.entity} defaultOpen {...handlers} />);
    fireEvent.click(getByRole("button", { name: "Oscillation Still" }));
    expect(getByRole("menuitemradio", { name: "Still", checked: true })).toBeTruthy();
    fireEvent.click(getByRole("menuitemradio", { name: "90°" }));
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
