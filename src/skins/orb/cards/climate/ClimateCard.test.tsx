import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ClimateEntity } from "@dashhaus/core/entities/climate/types";
import { CLIMATE_SEEDS } from "@dashhaus/core/seeds/climate";
import { ClimateCard } from "./ClimateCard";

const heating: ClimateEntity = CLIMATE_SEEDS.heating.entity;
const status = (entity: ClimateEntity) => render(<ClimateCard entity={entity} onToggle={vi.fn()} onTargetChange={vi.fn()} />).container.querySelector(".hd-area")?.textContent;

describe("ClimateCard", () => {
  it("keeps each setting on the reported value until the device responds", () => {
    const handlers = { onModeChange: vi.fn(), onPresetChange: vi.fn(), onFanChange: vi.fn() };
    render(<ClimateCard entity={heating} variant="sheet" onToggle={vi.fn()} onTargetChange={vi.fn()} {...handlers} />);
    for (const [label, option, change] of [["Mode Heat", "Cool", handlers.onModeChange], ["Preset Home", "Away", handlers.onPresetChange], ["Fan Auto", "High", handlers.onFanChange]] as const) {
      const trigger = screen.getByRole("button", { name: label, expanded: false });
      fireEvent.click(trigger);
      fireEvent.click(screen.getByRole("menuitemradio", { name: option }));
      expect(change).toHaveBeenCalledWith(option.toLowerCase());
      expect(screen.queryByRole("menu")).toBeNull();
      expect(screen.getByRole("button", { name: label, expanded: false })).toBe(document.activeElement);
    }
  });

  it("does not announce an unavailable heater as off", () => {
    const entity = CLIMATE_SEEDS.nurseryOffline.entity;
    render(<ClimateCard entity={entity} footprint="compact" onToggle={vi.fn()} onTargetChange={vi.fn()} />);
    const button = screen.getByRole("button", { name: entity.name + ", unavailable" });
    expect(button.hasAttribute("aria-pressed")).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
  });

  it("says the room's temperature now and what the unit is doing on its status line", () => {
    expect(status(heating)).toBe("20.4° now · Heating · Home");
  });

  it("says No reading yet in the room temperature's place before its first, and nothing where it never reports one", () => {
    expect(status({ ...heating, currentTemperature: undefined })).toBe("No reading yet · Heating · Home");
    expect(status({ ...heating, currentTemperature: undefined, reportsCurrentTemperature: false })).toBe("Heating · Home");
  });

  it("draws a unit no press can switch (a heat-only thermostat) with its mode icon bare, never a press it would refuse", () => {
    const onToggle = vi.fn();
    const { container } = render(<ClimateCard entity={CLIMATE_SEEDS.heatOnly.entity} onToggle={onToggle} onTargetChange={vi.fn()} />);
    expect(container.querySelector("button.hd-orb")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Radiators, / })).toBeNull();
    // Its target is still set.
    expect(screen.getByRole("group", { name: "Radiators target temperature" })).toBeTruthy();
  });

  it("says a featured card's room temperature in its large readout, with the status line's copy for a narrow card", () => {
    const draw = (props: object) => render(<ClimateCard entity={heating} onToggle={vi.fn()} onTargetChange={vi.fn()} {...props} />).container;
    const featured = draw({ footprint: "featured" });
    expect(featured.querySelector(".hd-num")?.getAttribute("aria-label")).toBe("20.4° now");
    expect(featured.querySelector(".hd-area")?.textContent).toBe("20.4° now · Heating");
    expect(featured.querySelector(".cw-now")?.textContent).toBe("20.4° now · ");
    // A standard card and the sheet draw no large readout, so nothing on their status line gives way.
    expect(draw({}).querySelector(".cw-now")).toBeNull();
    expect(draw({ variant: "sheet", footprint: "featured" }).querySelector(".cw-now")).toBeNull();
  });
});
