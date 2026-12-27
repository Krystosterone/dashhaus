import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import { ValveCard } from "./ValveCard";
import type { ValveCardProps } from "./ValveCard";
import { VALVE_SEEDS } from "@dashhaus/core/seeds/valve";
import type { ValveEntity } from "@dashhaus/core/entities/valve/types";

/*
 * A valve offers what it can do, and only opening a gas valve asks first (spec/cards.md → Using the valve card).
 */
const seed = (name: keyof typeof VALVE_SEEDS): ValveEntity => VALVE_SEEDS[name].entity;

const draw = (entity: ValveEntity, props: Partial<ValveCardProps> = {}) => {
  const handlers = { onOpenValve: vi.fn(), onCloseValve: vi.fn(), onStopValve: vi.fn(), onSetPosition: vi.fn(), onOpenDetails: vi.fn() };
  const view = render(<ValveCard entity={entity} {...handlers} {...props} />);
  return { ...view, ...handlers };
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

/** Slides the bar to `x`: a 100 px rail between two 12 px handle insets, so x is the position. */
const slideTo = async (container: HTMLElement, x: number) => {
  const bar = container.querySelector<HTMLElement>(".hd-pos")!;
  Object.defineProperty(bar, "getBoundingClientRect", { value: () => ({ left: -12, width: 124 }), configurable: true });
  Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
  const hit = bar.querySelector(".hd-track-hit")!;
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, button: 0 });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: "mouse" } });
    await act(async () => { fireEvent(hit, event); });
  }
};

afterEach(() => { vi.useRealTimers(); });

describe("ValveCard", () => {
  it("opens a closed valve from the orb and from its own button", () => {
    const { onOpenValve } = draw(seed("closed"));
    fireEvent.click(button("Front lawn"));
    fireEvent.click(button("Open Front lawn"));
    expect(button("Close Front lawn").disabled).toBe(true);
    expect(onOpenValve).toHaveBeenCalledTimes(2);
  });

  it("leads its status line with the state Stop takes the place of", () => {
    const status = (props: Partial<ValveCardProps>, entity = seed("closing")) => {
      const { container, unmount } = draw(entity, props);
      const said = container.querySelector(".hd-area")?.textContent;
      unmount();
      return said;
    };
    expect(status({ footprint: "compact" })).toBe("Closing");
    expect(status({})).toBe("Closing · Patio");
    expect(status({ variant: "sheet" })).toBe("Closing · Patio · Water valve");
    // Its value is in the control's place, or on the bar.
    expect(status({ footprint: "compact", showControl: false })).toBe("Patio");
    expect(status({}, seed("opening"))).toBe("Garden");
  });

  it("says its room, else what it is, else since when", () => {
    const status = (over: Partial<ValveEntity>) => {
      const { container, unmount } = draw({ ...seed("open"), ...over });
      const said = container.querySelector(".hd-area")?.textContent;
      unmount();
      return said;
    };
    expect(status({})).toBe("Utility room");
    expect(status({ area: undefined })).toBe("Water valve");
    expect(status({ area: undefined, name: "Water valve" })).toBe("Since Mon 09:12");
  });

  it("sets its position on the bar", async () => {
    const { container, onSetPosition } = draw(seed("position"));
    await slideTo(container, 30);
    expect(onSetPosition).toHaveBeenCalledExactlyOnceWith(30);
  });

  it("shows a position it can't set as a figure, with no bar", () => {
    const caption = (entity: ValveEntity, footprint?: "compact") => {
      const { container, unmount } = draw(entity, { footprint });
      expect(screen.queryByRole("slider")).toBeNull();
      const said = container.querySelector(".hd-oc-v")?.textContent;
      unmount();
      return said;
    };
    expect(caption(seed("reported"))).toBe("Open · 40%");
    // One word fits between a compact row's arrows.
    expect(caption(seed("reported"), "compact")).toBe("40%");
    expect(caption({ ...seed("reported"), state: "closing" }, "compact")).toBe("Closing");
  });

  it("keeps the end it can't do flat", () => {
    draw(seed("closeOnly"));
    expect(button("Open Washer shut-off").disabled).toBe(true);
    expect(button("Close Washer shut-off").disabled).toBe(false);
  });

  it("lets both ends act while where it is isn't sure", () => {
    for (const name of ["unknown", "assumed"] as const) {
      const { unmount } = draw(seed(name));
      expect(button(`Open ${seed(name).name}`).disabled).toBe(false);
      expect(button(`Close ${seed(name).name}`).disabled).toBe(false);
      unmount();
    }
  });

  it("closes gas at once, on its way open too", () => {
    const { onCloseValve, onOpenDetails } = draw(seed("gasOpening"));
    fireEvent.click(button("Close Hob gas"));
    expect(onCloseValve).toHaveBeenCalledOnce();
    expect(onOpenDetails).not.toHaveBeenCalled();
  });

  it("asks before it sets a gas valve's position, except to closed", async () => {
    const { container, onSetPosition, onCloseValve, onOpenDetails } = draw(seed("gasPosition"));
    await slideTo(container, 70);
    expect(onOpenDetails).toHaveBeenCalledExactlyOnceWith({ position: 70 });
    await slideTo(container, 0);
    expect(onCloseValve).toHaveBeenCalledOnce();
    expect(onSetPosition).not.toHaveBeenCalled();
  });

  it("doesn't say opening asks on a gas valve that can't be opened from here", () => {
    draw({ ...seed("closeOnly"), deviceClass: "gas" }, { variant: "sheet" });
    expect(screen.queryByText(/asks first/)).toBeNull();
  });

  it("answers the question in the sheet, once", async () => {
    vi.useFakeTimers();
    const { onOpenValve } = draw(seed("gas"), { variant: "sheet", action: "open" });
    expect(screen.getByText("Open Gas main?")).toBeTruthy();
    expect(screen.queryByText("Opening asks first.")).toBeNull();
    act(() => { vi.advanceTimersByTime(SETTLE_MS); });
    await act(async () => { fireEvent.click(button("Open valve")); });
    expect(onOpenValve).toHaveBeenCalledOnce();
  });

  it("offers a gas valve's ends as quick positions, only Open asking", () => {
    const { onCloseValve, onSetPosition } = draw(seed("gasPosition"), { variant: "sheet" });
    expect(screen.getByText("Opening and setting its position ask first.")).toBeTruthy();
    fireEvent.click(button("Closed"));
    expect(onCloseValve).toHaveBeenCalledOnce();
    fireEvent.click(button("Open…"));
    expect(screen.getByText("Open Fireplace gas?")).toBeTruthy();
    expect(onSetPosition).not.toHaveBeenCalled();
  });
});
