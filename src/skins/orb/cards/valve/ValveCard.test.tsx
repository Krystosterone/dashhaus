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
const names = () => screen.queryAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);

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
  it("is a state: open tints it, with no glow and no warning", () => {
    const { container } = draw(seed("open"));
    const card = container.querySelector("article")!;
    expect(card.getAttribute("data-role")).toBe("state");
    expect(card.getAttribute("data-glow")).toBeNull();
    expect(card.getAttribute("data-level")).toBeNull();
    expect(card.className).toBe("hd vl");
  });

  it("closes an open valve and opens a closed one, from the orb and from the two buttons", () => {
    const open = draw(seed("open"));
    fireEvent.click(button("Water main"));
    fireEvent.click(button("Close Water main"));
    expect(button("Open Water main").disabled).toBe(true);
    expect(open.onCloseValve).toHaveBeenCalledTimes(2);
    open.unmount();

    const closed = draw(seed("closed"));
    fireEvent.click(button("Front lawn"));
    fireEvent.click(button("Open Front lawn"));
    expect(button("Close Front lawn").disabled).toBe(true);
    expect(closed.onOpenValve).toHaveBeenCalledTimes(2);
  });

  it("stops on its way where it stops, and says which way it goes in a compact row", () => {
    const { container, onStopValve } = draw(seed("closing"), { footprint: "compact" });
    expect(container.querySelector(".hd-area")?.textContent).toBe("Closing");
    fireEvent.click(button("Stop"));
    fireEvent.click(button("Stop Pool fill"));
    expect(onStopValve).toHaveBeenCalledTimes(2);
  });

  it("sets its position on the bar", async () => {
    const { container, onSetPosition } = draw(seed("position"));
    await slideTo(container, 30);
    expect(onSetPosition).toHaveBeenCalledExactlyOnceWith(30);
  });

  it("shows a position it can't set as a figure, with no bar", () => {
    draw(seed("reported"));
    expect(screen.getByText("Open · 40%")).toBeTruthy();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("keeps the end it can't do flat", () => {
    draw(seed("closeOnly"));
    expect(button("Open Washer shut-off").disabled).toBe(true);
    expect(button("Close Washer shut-off").disabled).toBe(false);
  });

  it("is a reading with nothing to press but its details, where it can't be acted on", () => {
    for (const entity of [seed("readOnly"), { ...seed("closeOnly"), state: "closed" as const }]) {
      const { container, unmount } = draw(entity);
      expect(container.querySelector("article")?.getAttribute("data-role")).toBe("reading");
      expect(container.querySelector("button.hd-orb")).toBeNull();
      expect(names().some((name) => /^(Open|Close|Stop) /.test(name ?? ""))).toBe(false);
      unmount();
    }
  });

  it("lets both ends act while where it is isn't sure", () => {
    for (const name of ["unknown", "assumed"] as const) {
      const { unmount } = draw(seed(name));
      expect(button(`Open ${seed(name).name}`).disabled).toBe(false);
      expect(button(`Close ${seed(name).name}`).disabled).toBe(false);
      unmount();
    }
  });

  it("asks before it opens gas, and closes it at once", () => {
    const closed = draw(seed("gas"));
    // The orb and the end of its groove.
    for (const open of screen.getAllByRole("button", { name: "Open Gas main…" })) fireEvent.click(open);
    expect(closed.onOpenDetails.mock.calls).toEqual([["open"], ["open"]]);
    expect(closed.onOpenValve).not.toHaveBeenCalled();
    closed.unmount();

    const opening = draw(seed("gasOpening"));
    fireEvent.click(button("Close Hob gas"));
    expect(opening.onCloseValve).toHaveBeenCalledOnce();
    expect(opening.onOpenDetails).not.toHaveBeenCalled();
  });

  it("asks before it sets a gas valve's position, except to closed", async () => {
    const { container, onSetPosition, onCloseValve, onOpenDetails } = draw(seed("gasPosition"));
    await slideTo(container, 70);
    expect(onOpenDetails).toHaveBeenCalledExactlyOnceWith({ position: 70 });
    await slideTo(container, 0);
    expect(onCloseValve).toHaveBeenCalledOnce();
    expect(onSetPosition).not.toHaveBeenCalled();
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

  it("unavailable disables its controls and says when it was last seen", () => {
    const { container, onOpenValve } = draw(seed("unavailable"));
    fireEvent.click(button("Garage tap"));
    expect(onOpenValve).not.toHaveBeenCalled();
    expect(container.querySelector(".hd-pos")).toBeNull();
    expect(screen.getByText("Last seen 08:20")).toBeTruthy();
  });

  it("keeps one state cue in the compact row", () => {
    const { container } = draw(seed("closed"), { footprint: "compact" });
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Closed");
  });
});
