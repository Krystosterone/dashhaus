import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollSpy } from "./useScrollSpy";

/** Section tops, as the next measure reads them; the viewport is 800 px tall, so the reading line is at 280. */
let tops: Record<string, number> = {};
let rootBox: { top: number; bottom: number };

function Page({ onJump }: { onJump?: (jump: (id: string) => void) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, jump] = useScrollSpy(root);
  onJump?.(jump);
  return (
    <div ref={root} data-testid="root">
      <output data-testid="active">{active}</output>
      {["a", "b", "c"].map((id) => <section key={id} data-section-id={id} />)}
    </div>
  );
}

const scroll = () => act(() => {
  document.dispatchEvent(new Event("scroll"));
  vi.advanceTimersByTime(20);
});

beforeEach(() => {
  rootBox = { top: 0, bottom: 2000 };
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout"] });
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const id = (this as HTMLElement).dataset?.sectionId;
    const box = id != null ? { top: tops[id], bottom: tops[id] + 300 } : (this as HTMLElement).dataset?.testid === "root" ? rootBox : { top: 0, bottom: 0 };
    return { ...box, left: 0, right: 0, width: 0, height: box.bottom - box.top, x: 0, y: box.top, toJSON: () => ({}) } as DOMRect;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useScrollSpy", () => {
  it("marks the last section whose top has passed the reading line", () => {
    tops = { a: 100, b: 500, c: 900 };
    const { getByTestId } = render(<Page />);
    expect(getByTestId("active").textContent).toBe("a");

    tops = { a: -300, b: 200, c: 600 };
    rootBox = { top: -400, bottom: 1600 };
    scroll();
    expect(getByTestId("active").textContent).toBe("b");
  });

  it("marks the first section while the page is at its top, however short it is", () => {
    tops = { a: 100, b: 180, c: 600 };
    const { getByTestId } = render(<Page />);
    expect(getByTestId("active").textContent).toBe("a");
  });

  it("marks the last section at the end of the page, even when it can't reach the line", () => {
    tops = { a: -900, b: -500, c: 400 };
    rootBox = { top: -1200, bottom: 790 };
    const { getByTestId } = render(<Page />);
    expect(getByTestId("active").textContent).toBe("c");
  });

  it("measures a scrolling frame and ignores scrolls inside the page", () => {
    tops = { a: 100, b: 300, c: 500 };
    const frame = document.createElement("div");
    frame.style.overflowY = "auto";
    Object.defineProperty(frame, "clientHeight", { value: 500 });
    Object.defineProperty(frame, "scrollHeight", { value: 1100 });
    document.body.append(frame);
    // The card sits in a shadow root and the inner wrapper never overflows.
    const host = document.createElement("div");
    frame.append(host);
    const wrapper = document.createElement("div");
    wrapper.style.overflowY = "auto";
    host.attachShadow({ mode: "open" }).append(wrapper);
    const { getByTestId } = render(<Page />, { container: wrapper, baseElement: wrapper });
    const scrollElement = (element: HTMLElement) => act(() => {
      element.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(20);
    });
    rootBox = { top: -480, bottom: 620 };
    tops = { a: -380, b: 20, c: 440 };
    scrollElement(getByTestId("active"));
    expect(getByTestId("active").textContent).toBe("a");
    scrollElement(frame);
    expect(getByTestId("active").textContent).toBe("b");
    rootBox = { top: -600, bottom: 500 };
    tops = { a: -500, b: -100, c: 320 };
    scrollElement(frame);
    expect(getByTestId("active").textContent).toBe("c");
    frame.remove();
  });

  it("keeps a short jump target until the reader moves away", () => {
    tops = { a: 100, b: 500, c: 650 };
    let jump: (id: string) => void = () => {};
    const { getByTestId } = render(<Page onJump={(j) => { jump = j; }} />);
    act(() => jump("b"));
    tops = { a: -400, b: 0, c: 150 };
    rootBox = { top: -500, bottom: 1500 };
    scroll();
    act(() => { vi.advanceTimersByTime(900); });
    scroll();
    act(() => { vi.advanceTimersByTime(200); });
    expect(getByTestId("active").textContent).toBe("b");
    tops = { a: -500, b: -100, c: 50 };
    scroll(); // A new gesture updates on the next frame, without waiting for another idle period.
    expect(getByTestId("active").textContent).toBe("c");
  });

  it("follows the next frame after a jump that did not move the page", () => {
    tops = { a: -400, b: 0, c: 150 };
    rootBox = { top: -500, bottom: 1500 };
    let jump: (id: string) => void = () => {};
    const { getByTestId } = render(<Page onJump={(j) => { jump = j; }} />);
    act(() => jump("b"));
    act(() => { vi.advanceTimersByTime(200); });
    expect(getByTestId("active").textContent).toBe("b");
    tops = { a: -500, b: -100, c: 50 };
    scroll();
    expect(getByTestId("active").textContent).toBe("c");
  });

  it("matches section IDs literally, including quotes and brackets", () => {
    tops = { a: 100, b: 500, c: 900 };
    let jump: (id: string) => void = () => {};
    const { getByTestId, container } = render(<Page onJump={(j) => { jump = j; }} />);
    const section = container.querySelector<HTMLElement>("[data-section-id=b]")!;
    const id = 'Room "B" [étage]';
    section.dataset.sectionId = id;
    act(() => jump(id));
    expect(getByTestId("active").textContent).toBe(id);
    expect(section.scrollIntoView).toHaveBeenCalledOnce();
  });

  it("jumps to a section, marks it at once, and holds it while the scroll settles", () => {
    tops = { a: 100, b: 500, c: 900 };
    let jump: (id: string) => void = () => {};
    const { getByTestId, container } = render(<Page onJump={(j) => { jump = j; }} />);

    act(() => jump("c"));
    expect(getByTestId("active").textContent).toBe("c");
    expect(container.querySelector("[data-section-id=c]")!.scrollIntoView).toHaveBeenCalled();

    tops = { a: -100, b: 250, c: 650 }; // mid-scroll, passing b
    scroll();
    expect(getByTestId("active").textContent).toBe("c");
    // An interrupted jump must settle without waiting for another scroll event.
    rootBox = { top: -200, bottom: 1800 };
    act(() => { vi.advanceTimersByTime(200); });
    expect(getByTestId("active").textContent).toBe("b");
  });
});
