import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASKED_FOR } from "./asked";
import { useRangeSlider, useSlider } from "./slider";

/** Home Assistant, by hand: each ask waits on its own answer, and the value moves only when it is reported. */
interface Ask {
  value: unknown;
  answer: (outcome: unknown) => Promise<void>;
  reject: () => Promise<void>;
}
const asks: Ask[] = [];
const pending = (value: unknown) => new Promise((resolve, reject) => {
  asks.push({
    value,
    answer: (outcome) => act(async () => { resolve(outcome); }),
    reject: () => act(async () => { reject(new Error("offline")); }),
  });
});

interface LevelProps {
  value: number;
  disabled?: boolean;
  onChange?: (value: number) => unknown;
  onCommit?: (value: number) => void;
}
function Level({ onChange = pending, ...rest }: LevelProps) {
  const s = useSlider<HTMLDivElement>({ min: 0, max: 100, inset: 0, valueText: (v) => `${v} percent`, onChange, ...rest });
  return (
    <div data-testid="root" {...s.rootProps}>
      <output>{s.reported}</output>
      <div data-testid="hit" {...s.hitProps} />
      <input aria-label="Level" {...s.inputProps} />
    </div>
  );
}

function Range({ low, high }: { low: number; high: number }) {
  const r = useRangeSlider<HTMLDivElement>({ low, high, min: 0, max: 100, step: 1, inset: 0, valueText: (v, thumb) => `${thumb} ${v}`, onChange: (lo, hi) => pending([lo, hi]) });
  return (
    <div data-testid="root" {...r.rootProps}>
      <output>{`${r.reportedLow}-${r.reportedHigh}`}</output>
      <div data-testid="hit" {...r.hitProps} />
      <input aria-label="Heat below" {...r.lowInputProps} />
      <input aria-label="Cool above" {...r.highInputProps} />
    </div>
  );
}

const pointer = (hit: HTMLElement, type: "pointerdown" | "pointermove" | "pointerup", x: number) => {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, button: 0 });
  Object.defineProperties(e, { pointerId: { value: 1 }, pointerType: { value: "mouse" } });
  fireEvent(hit, e);
};
/** The thumb is where the hidden input is; the printed value is the entity's. */
const level = (props: LevelProps) => {
  const view = render(<Level {...props} />);
  Object.defineProperty(view.getByTestId("root"), "getBoundingClientRect", { value: () => ({ left: 0, width: 100 }) });
  const input = view.getByRole("slider") as HTMLInputElement;
  return {
    ...view,
    input,
    hit: view.getByTestId("hit"),
    press: (key = "ArrowRight") => { fireEvent.keyDown(input, { key }); fireEvent.keyUp(input, { key }); },
    report: (value: number, more: Partial<LevelProps> = {}) => view.rerender(<Level {...props} {...more} value={value} />),
    thumb: () => Number(input.value),
    printed: () => [view.container.querySelector("output")!.textContent, input.getAttribute("aria-valuetext")],
  };
};
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  asks.length = 0;
  Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
});
afterEach(() => { vi.useRealTimers(); });

describe("a slider while Home Assistant catches up", () => {
  it("adds up quick key steps, and prints only what is reported", () => {
    const s = level({ value: 50 });
    for (let i = 0; i < 5; i++) s.press();
    expect(asks.map((a) => a.value)).toEqual([51, 52, 53, 54, 55]);
    expect(s.thumb()).toBe(55);
    expect(s.printed()).toEqual(["50", "50 percent"]);
  });

  it("keeps the last step through the answers and reports of earlier ones, in any order", async () => {
    const s = level({ value: 50 });
    for (let i = 0; i < 3; i++) s.press();
    s.report(51);
    expect(s.thumb()).toBe(53);
    expect(s.printed()).toEqual(["51", "51 percent"]);
    await asks[1].answer("failed");
    await asks[2].answer("done");
    await asks[0].answer("done");
    s.report(52);
    expect(s.thumb()).toBe(53);
    s.report(53);
    expect(s.printed()).toEqual(["53", "53 percent"]);
    s.report(20);
    expect(s.thumb()).toBe(20);
  });

  it("isn't settled by an old report of the value just asked for again", async () => {
    const s = level({ value: 50 });
    s.press("ArrowRight");
    s.press("ArrowLeft");
    expect(asks.map((a) => a.value)).toEqual([51, 50]);
    s.report(51);
    expect(s.thumb()).toBe(50);
    await asks[1].answer("done");
    expect(s.thumb()).toBe(50);
    s.report(50);
    s.report(70);
    expect(s.thumb()).toBe(70);
  });

  it("takes a value the device rounds within half a step", async () => {
    const s = level({ value: 50 });
    s.press();
    await asks[0].answer("done");
    s.report(51.4);
    expect(s.thumb()).toBe(51.4);
  });

  it.each([
    ["failed", () => asks[1].answer("failed")],
    ["false", () => asks[1].answer(false)],
    ["a rejection", () => asks[1].reject()],
  ])("is back at the reported value on a refusal: %s", async (_name, refuse) => {
    const s = level({ value: 50 });
    s.press();
    s.press();
    await refuse();
    expect(s.thumb()).toBe(50);
    s.press();
    expect(asks.at(-1)!.value).toBe(51);
  });

  it("is back at the reported value when no answer comes, or none that is reported, in time", async () => {
    const s = level({ value: 50 });
    s.press();
    await wait(ASKED_FOR - 1);
    s.press();
    await wait(ASKED_FOR - 1);
    expect(s.thumb()).toBe(52);
    await asks[1].answer("done");
    s.report(48);
    await wait(ASKED_FOR - 1);
    expect(s.thumb()).toBe(52);
    await wait(1);
    expect(s.thumb()).toBe(48);
    s.press();
    await wait(ASKED_FOR);
    await asks[2].answer("failed");
    expect(s.thumb()).toBe(48);
  });

  it("follows the finger whatever is answered or reported, and settles when it lets go", async () => {
    const s = level({ value: 50 });
    pointer(s.hit, "pointerdown", 60);
    pointer(s.hit, "pointermove", 70);
    s.report(60);
    await asks[1].answer("failed");
    await wait(ASKED_FOR * 2);
    expect(s.thumb()).toBe(70);
    pointer(s.hit, "pointermove", 70);
    expect(asks).toHaveLength(2);
    pointer(s.hit, "pointermove", 50);
    expect(asks.at(-1)!.value).toBe(50);
    await asks[2].answer("failed");
    expect(s.thumb()).toBe(50);
    pointer(s.hit, "pointerup", 50);
    expect(s.thumb()).toBe(60);
  });

  it("keeps a drag's last value after it lets go, until it is reported", async () => {
    const s = level({ value: 50 });
    pointer(s.hit, "pointerdown", 60);
    pointer(s.hit, "pointermove", 80);
    pointer(s.hit, "pointerup", 80);
    s.report(60);
    expect(s.thumb()).toBe(80);
    await asks[1].answer("done");
    s.report(80);
    s.report(30);
    expect(s.thumb()).toBe(30);
  });

  it("lets go of a value whose handler gives no answer once it is reported, or in time", async () => {
    const quiet = level({ value: 50, onChange: () => undefined });
    quiet.press();
    expect(quiet.thumb()).toBe(51);
    quiet.report(51);
    quiet.report(30);
    expect(quiet.thumb()).toBe(30);
    quiet.press();
    await wait(ASKED_FOR);
    expect(quiet.thumb()).toBe(30);
  });

  it("follows a parent that keeps the value itself", () => {
    function Parent() {
      const [value, setValue] = useState(50);
      return <><Level value={value} onChange={setValue} /><button onClick={() => setValue(10)}>Reset</button></>;
    }
    const { getByRole } = render(<Parent />);
    const input = getByRole("slider") as HTMLInputElement;
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(input.value).toBe("52");
    fireEvent.click(getByRole("button"));
    expect(input.value).toBe("10");
  });

  it("forgets what was asked for once it can't be set, and leaves nothing behind when it goes", async () => {
    const s = level({ value: 50 });
    s.press();
    s.report(50, { disabled: true });
    expect(s.thumb()).toBe(50);
    s.report(50);
    expect(s.thumb()).toBe(50);
    s.press();
    s.unmount();
    await asks[1].answer("done");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("holds nothing for a slider that commits: its card keeps the draft", () => {
    const onChange = vi.fn();
    const s = level({ value: 50, onChange, onCommit: vi.fn() });
    s.press();
    s.press();
    expect(onChange.mock.calls).toEqual([[51], [51]]);
    expect(s.thumb()).toBe(50);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a range while Home Assistant catches up", () => {
  const mount = () => {
    const view = render(<Range low={20} high={60} />);
    Object.defineProperty(view.getByTestId("root"), "getBoundingClientRect", { value: () => ({ left: 0, width: 100 }) });
    const [low, high] = view.getAllByRole("slider") as HTMLInputElement[];
    return {
      ...view, low, high, hit: view.getByTestId("hit"),
      report: (lo: number, hi: number) => view.rerender(<Range low={lo} high={hi} />),
      thumbs: () => [low.value, high.value].map(Number),
      printed: () => view.container.querySelector("output")!.textContent,
    };
  };

  it("holds both ends, so moving one never sends the other's old value back", async () => {
    const r = mount();
    for (let i = 0; i < 5; i++) fireEvent.keyDown(r.low, { key: "ArrowRight" });
    fireEvent.keyDown(r.high, { key: "ArrowLeft" });
    expect(asks.at(-1)!.value).toEqual([25, 59]);
    r.report(21, 60);
    await asks[0].answer("failed");
    expect(r.thumbs()).toEqual([25, 59]);
    expect(r.printed()).toBe("21-60");
    await asks[5].answer("done");
    r.report(25, 59);
    r.report(10, 90);
    expect(r.thumbs()).toEqual([10, 90]);
  });

  it("puts both ends back on a refusal", async () => {
    const r = mount();
    fireEvent.keyDown(r.high, { key: "End" });
    expect(r.thumbs()).toEqual([20, 100]);
    await asks[0].answer("failed");
    expect(r.thumbs()).toEqual([20, 60]);
  });

  it("drags one thumb up to where the other was moved, not to where it was", () => {
    const r = mount();
    fireEvent.keyDown(r.high, { key: "PageDown" });
    pointer(r.hit, "pointerdown", 22);
    pointer(r.hit, "pointermove", 55);
    expect(asks.at(-1)!.value).toEqual([50, 50]);
    pointer(r.hit, "pointerup", 55);
    expect(r.thumbs()).toEqual([50, 50]);
  });
});
