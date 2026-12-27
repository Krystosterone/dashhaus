import { fireEvent, render, within } from "@testing-library/react";
import type { KeyboardEvent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { inputRange, rangeKeyValue, trackPos, useRangeSlider, useSlider } from "./slider";
import type { SliderOptions } from "./slider";

type Opts = Omit<SliderOptions<HTMLDivElement>, "inset" | "valueText" | "onChange"> & { onChange: (v: number) => void };

function Probe(opts: Opts) {
  const s = useSlider<HTMLDivElement>({ inset: 0, valueText: (v) => `${v} percent`, ...opts });
  return (
    <div data-testid="root" {...s.rootProps}>
      <div data-testid="hit" {...s.hitProps} />
      <input aria-label="Level" {...s.inputProps} />
    </div>
  );
}

function RangeProbe({ onChange }: { onChange: (low: number, high: number) => void }) {
  const r = useRangeSlider<HTMLDivElement>({ low: 50, high: 70, min: 44.6, max: 95, step: 0.5, inset: 0, valueText: (v, thumb) => `${thumb} ${v}`, onChange });
  return (
    <div data-testid="root" {...r.rootProps}>
      <div data-testid="hit" {...r.hitProps} />
      <input aria-label="Heat below" {...r.lowInputProps} />
      <input aria-label="Cool above" {...r.highInputProps} />
    </div>
  );
}

const ptr = (eventType: string, x: number, pointerType: "mouse" | "touch", pointerId = 1) => {
  const e = new MouseEvent(eventType, { bubbles: true, clientX: x, button: 0 });
  Object.defineProperties(e, { pointerId: { value: pointerId }, pointerType: { value: pointerType } });
  return e;
};
/** A 100 px track from x = 0. */
const sized = (el: HTMLElement) => Object.defineProperty(el, "getBoundingClientRect", { value: () => ({ left: 0, width: 100 }) });
const mount = (opts: Partial<Opts> = {}) => {
  const onChange = vi.fn();
  const view = within(render(<Probe value={50} min={0} max={100} onChange={onChange} {...opts} />).container);
  sized(view.getByTestId("root"));
  return { onChange, root: view.getByTestId("root"), hit: view.getByTestId("hit"), input: view.getByRole("slider") as HTMLInputElement };
};

beforeEach(() => {
  Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
});

describe("trackPos", () => {
  const r = { left: 0, width: 100 } as DOMRect;
  it("maps the middle", () => {
    expect(trackPos(50, r, 0)).toBe(0.5);
  });
  it("clamps outside clicks to 0 and 1", () => {
    expect(trackPos(-10, r, 0)).toBe(0);
    expect(trackPos(500, r, 0)).toBe(1);
  });
  it("excludes the inset from the usable length", () => {
    expect(trackPos(60, { left: 10, width: 100 } as DOMRect, 10)).toBe(0.5);
  });
});

describe("rangeKeyValue", () => {
  const event = (key: string) => ({ key, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

  it("steps from the current value and preserves irregular endpoints", () => {
    expect(rangeKeyValue(event("ArrowUp"), 70, 44.6, 95, 0.5)).toBe(70.5);
    expect(rangeKeyValue(event("ArrowDown"), 95, 44.6, 95, 0.5)).toBe(94.5);
    expect(rangeKeyValue(event("End"), 70, 44.6, 95, 0.5)).toBe(95);
  });
});

describe("useSlider", () => {
  it("jumps on mouse press with the animation on, then drags past the 4px threshold with it off", () => {
    const { onChange, root, hit } = mount();
    fireEvent(hit, ptr("pointerdown", 80, "mouse"));
    expect(onChange).toHaveBeenLastCalledWith(80);
    expect(root.getAttribute("data-anim")).toBe("");

    fireEvent(hit, ptr("pointermove", 82, "mouse"));
    expect(onChange).toHaveBeenCalledTimes(1); // under the threshold

    fireEvent(hit, ptr("pointermove", 30, "mouse"));
    expect(onChange).toHaveBeenLastCalledWith(30);
    expect(root.hasAttribute("data-anim")).toBe(false);

    fireEvent(hit, ptr("pointerup", 30, "mouse"));
    expect(onChange).toHaveBeenCalledTimes(2); // a drag end does not jump
  });

  it("sets nothing on a touch press, so a scroll that starts on the track changes nothing; a tap jumps on release", () => {
    const { onChange, root, hit } = mount();
    fireEvent(hit, ptr("pointerdown", 80, "touch"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent(hit, ptr("pointercancel", 80, "touch"));
    expect(onChange).not.toHaveBeenCalled();

    fireEvent(hit, ptr("pointerdown", 80, "touch"));
    fireEvent(hit, ptr("pointerup", 80, "touch"));
    expect(onChange).toHaveBeenCalledWith(80);
    expect(root.getAttribute("data-anim")).toBe("");
  });

  it("ignores a second pointer while one is captured", () => {
    const { onChange, hit } = mount();
    fireEvent(hit, ptr("pointerdown", 80, "mouse"));
    fireEvent(hit, ptr("pointerdown", 20, "mouse", 2));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("reports a tap on the current value only when asked to", () => {
    const quiet = mount();
    fireEvent(quiet.hit, ptr("pointerdown", 50, "mouse"));
    expect(quiet.onChange).not.toHaveBeenCalled();
    fireEvent(quiet.hit, ptr("pointerup", 50, "mouse"));

    const loud = mount({ reportUnchanged: true });
    fireEvent(loud.hit, ptr("pointerdown", 50, "mouse"));
    expect(loud.onChange).toHaveBeenCalledWith(50);
  });

  it("wakes at its high end on a key that raises it, never on one that lowers it", () => {
    const atTop = mount({ value: 100, max: 100, reportUnchanged: true });
    for (const key of ["ArrowRight", "ArrowUp", "PageUp", "End"]) fireEvent.keyDown(atTop.input, { key });
    expect(atTop.onChange.mock.calls).toEqual([[100], [100], [100], [100]]);
    const atBottom = mount({ value: 0, min: 0, reportUnchanged: true });
    for (const key of ["ArrowLeft", "Home"]) fireEvent.keyDown(atBottom.input, { key });
    expect(atBottom.onChange).not.toHaveBeenCalled();
  });

  it("maps and snaps through the skin's own functions, then keeps the result in range", () => {
    const { onChange, hit } = mount({ along: (x, r) => Math.abs(x - (r.left + r.width / 2)) / (r.width / 2), snap: (raw) => (raw >= 97 ? 120 : Math.round(raw)) });
    fireEvent(hit, ptr("pointerdown", 10, "mouse"));
    expect(onChange).toHaveBeenLastCalledWith(80);
    fireEvent(hit, ptr("pointerup", 10, "mouse"));
    fireEvent(hit, ptr("pointerdown", 99, "mouse"));
    expect(onChange).toHaveBeenLastCalledWith(100);
  });

  it("steps the keyboard from the value with the animation off", () => {
    const { onChange, root, hit, input } = mount({ value: 50, min: 1, max: 100 });
    fireEvent(hit, ptr("pointerdown", 80, "mouse"));
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith(81);
    expect(root.hasAttribute("data-anim")).toBe(false);
    fireEvent.keyDown(input, { key: "PageDown" });
    expect(onChange).toHaveBeenLastCalledWith(71);
  });

  it("reads the value out through the skin's words", () => {
    expect(mount({ value: 42 }).input.getAttribute("aria-valuetext")).toBe("42 percent");
  });

  it("keeps the native step, on a grid through the value, so an assistive swipe steps from it as a key does", () => {
    const ends = ({ input }: ReturnType<typeof mount>) => ["min", "max", "step", "value"].map((a) => a === "value" ? input.value : input.getAttribute(a));
    expect(ends(mount({ value: 50, min: 1, max: 100 }))).toEqual(["1", "100", "1", "50"]);
    // A colour temperature whose ends don't divide by its step: the grid runs through the value, past both ends.
    expect(ends(mount({ value: 2700, min: 2202, max: 6535, step: 100 }))).toEqual(["2200", "6600", "100", "2700"]);
    // A track's position, off every grid: one swipe moves it 5 s, and a swipe past an end comes back to it.
    const seek = mount({ value: 63.4, min: 0, max: 213.7, step: 5 });
    expect(ends(seek)).toEqual(["-1.6", "218.4", "5", "63.4"]);
    fireEvent.change(seek.input, { target: { value: "68.4" } });
    expect(seek.onChange).toHaveBeenLastCalledWith(68.4);
    fireEvent.change(seek.input, { target: { value: "-1.6" } });
    expect(seek.onChange).toHaveBeenLastCalledWith(0);
  });

  it("lays its input's grid through the value, at or past both ends", () => {
    expect(inputRange(50, 0, 100, 1)).toEqual({ min: 0, max: 100 });
    expect(inputRange(0.3, 0.1, 1, 0.1)).toEqual({ min: 0.1, max: 1 });
    expect(inputRange(213.7, 0, 213.7, 5)).toEqual({ min: -1.3, max: 213.7 });
    // A range of no length still gives the input one step.
    expect(inputRange(4, 4, 4, 1)).toEqual({ min: 4, max: 5 });
  });

  it("takes no pointer and no input while disabled", () => {
    const { onChange, hit, input } = mount({ disabled: true });
    fireEvent(hit, ptr("pointerdown", 80, "mouse"));
    expect(onChange).not.toHaveBeenCalled();
    expect(input.disabled).toBe(true);
    expect(hit.getAttribute("aria-hidden")).toBe("true");
  });

  it("commits once when a pointer gesture ends, with its last value, while every move still draws", () => {
    const onCommit = vi.fn();
    const { onChange, hit } = mount({ onCommit });
    fireEvent(hit, ptr("pointerdown", 80, "mouse"));
    fireEvent(hit, ptr("pointermove", 70, "mouse"));
    fireEvent(hit, ptr("pointermove", 60, "mouse"));
    expect(onChange.mock.calls.map(([v]) => v)).toEqual([80, 70, 60]);
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent(hit, ptr("pointerup", 60, "mouse"));
    expect(onCommit.mock.calls).toEqual([[60]]);

    // A touch tap commits where it lands; a press that becomes a scroll picks nothing and commits nothing.
    fireEvent(hit, ptr("pointerdown", 30, "touch"));
    fireEvent(hit, ptr("pointerup", 30, "touch"));
    expect(onCommit).toHaveBeenLastCalledWith(30);
    fireEvent(hit, ptr("pointerdown", 30, "touch"));
    fireEvent(hit, ptr("pointercancel", 30, "touch"));
    expect(onCommit).toHaveBeenCalledTimes(2);
  });

  it("commits a pointer gesture that lands where the value already is", () => {
    const onCommit = vi.fn();
    const { onChange, hit } = mount({ onCommit });
    fireEvent(hit, ptr("pointerdown", 50, "mouse"));
    fireEvent(hit, ptr("pointerup", 50, "mouse"));
    expect(onChange).not.toHaveBeenCalled();
    expect(onCommit.mock.calls).toEqual([[50]]);
  });

  it("commits held key steps once, on key up, and an assistive swipe at once", () => {
    const onCommit = vi.fn();
    const { onChange, input } = mount({ onCommit });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyUp(input, { key: "ArrowRight" });
    expect(onCommit.mock.calls).toEqual([[51]]);
    fireEvent.keyUp(input, { key: "Tab" });
    expect(onCommit).toHaveBeenCalledTimes(1);

    fireEvent.change(input, { target: { value: "20" } });
    expect(onChange).toHaveBeenLastCalledWith(20);
    expect(onCommit).toHaveBeenLastCalledWith(20);
  });

  it("steps keys from where a moving value is now, not from the last render", () => {
    const onCommit = vi.fn();
    const { onChange, input } = mount({ value: 50, min: 0, max: 100, step: 5, onCommit, current: () => 62.4 });
    fireEvent.keyDown(input, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith(57.4);
    fireEvent.keyDown(input, { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith(0);
  });
});

describe("useRangeSlider", () => {
  it("anchors pointer steps to the minimum", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(<RangeProbe onChange={onChange} />);
    sized(getByTestId("root"));
    fireEvent(getByTestId("hit"), ptr("pointerdown", 1, "mouse"));
    expect(onChange).toHaveBeenCalledWith(45.1, 70);
  });

  it("keeps low <= high from the keyboard", () => {
    const onChange = vi.fn();
    const { getByRole } = render(<RangeProbe onChange={onChange} />);
    fireEvent.keyDown(getByRole("slider", { name: "Heat below" }), { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith(70, 70);
    fireEvent.keyDown(getByRole("slider", { name: "Cool above" }), { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith(70, 70);
    fireEvent.keyDown(getByRole("slider", { name: "Heat below" }), { key: "ArrowDown" });
    fireEvent.keyDown(getByRole("slider", { name: "Cool above" }), { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith(69.5, 69.5);
  });
});
