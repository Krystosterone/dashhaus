import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NavBar } from "./NavBar";

afterEach(() => { vi.unstubAllGlobals(); });

it("keeps the keyboard target in view when the strip resizes, even without a selected page", () => {
  let resize = () => {};
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  const items = ["Comfort", "Security"].map((label) => ({ key: label, label, kind: "section" as const, current: false, onSelect: vi.fn() }));
  const { rerender } = render(<NavBar items={items} />);
  const list = screen.getByRole("list");
  const [first, last] = screen.getAllByRole("button");
  Object.defineProperties(list, { scrollWidth: { value: 600 }, clientWidth: { value: 300 } });
  list.getBoundingClientRect = () => new DOMRect(0, 0, 300, 56);
  first.getBoundingClientRect = () => new DOMRect(0, 6, 80, 44);
  last.getBoundingClientRect = () => new DOMRect(520, 6, 80, 44);
  const scroll = vi.fn();
  list.scrollBy = scroll;

  first.focus();
  scroll.mockClear();
  resize();
  expect(scroll).toHaveBeenLastCalledWith({ left: -110 });
  rerender(<NavBar items={[items[0], { ...items[1], current: true }]} />);
  expect(scroll).toHaveBeenLastCalledWith({ left: -110 });
  first.blur();
  resize();
  expect(scroll).toHaveBeenLastCalledWith({ left: 410 });
});
