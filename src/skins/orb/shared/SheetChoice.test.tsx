import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SheetChoice, SheetSwitch } from "./SheetChoice";

describe("sheet settings", () => {
  it("moves focus without committing and consumes Escape before it reaches the sheet", () => {
    const change = vi.fn();
    const escape = vi.fn();
    render(
      <dialog open onKeyDown={escape}>
        <SheetChoice id="mode" label="Mode" value="a" onChange={change}
          options={[{ value: "a", label: "Auto" }, { value: "m", label: "Manual" }]} />
      </dialog>,
    );
    const button = screen.getByRole("button", { name: "Mode Auto" });
    fireEvent.click(button);
    const first = screen.getByRole("menuitemradio", { name: "Auto", checked: true });
    const last = screen.getByRole("menuitemradio", { name: "Manual", checked: false });
    fireEvent.keyDown(first, { key: "ArrowUp" });
    expect(document.activeElement).toBe(last);
    escape.mockClear();
    fireEvent.keyDown(last, { key: "Escape" });
    expect(escape).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("keeps both commands for an unknown switch and shows a toggle once reported", () => {
    const change = vi.fn();
    const draw = (value?: boolean) => <SheetSwitch id="mute" label="Mute" value={value} onChange={change} />;
    const { rerender } = render(draw());
    fireEvent.click(screen.getByRole("button", { name: "Mute Unknown" }));
    expect(screen.getAllByRole("menuitemradio", { checked: false })).toHaveLength(2);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "On" }));
    expect(change).toHaveBeenCalledWith(true);
    rerender(draw(true));
    fireEvent.click(screen.getByRole("button", { name: "Mute", pressed: true }));
    expect(change).toHaveBeenLastCalledWith(false);
  });
});
