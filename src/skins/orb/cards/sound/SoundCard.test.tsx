import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SoundCard } from "./SoundCard";
import type { SoundEntity } from "@dashhaus/core/entities/sound/types";

const entity: SoundEntity = { entityId: "switch.bedroom", name: "Bedroom", area: "Upstairs", state: "on" };

describe("SoundCard", () => {
  it("names the volume on the status line and sets it in the sheet only", () => {
    const onVolumeChange = vi.fn();
    const { container, rerender } = render(<SoundCard entity={{ ...entity, volume: 62 }} onToggle={() => {}} onVolumeChange={onVolumeChange} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Upstairs · Volume 62%");
    expect(screen.queryByRole("slider")).toBeNull();
    rerender(<SoundCard footprint="featured" entity={{ ...entity, volume: 62 }} onToggle={() => {}} onVolumeChange={onVolumeChange} />);
    expect(container.querySelector(".hd-num")?.textContent).toBe("62%");

    rerender(<SoundCard variant="sheet" entity={{ ...entity, state: "off", volume: 62 }} onToggle={() => {}} onVolumeChange={onVolumeChange} />);
    const slider = screen.getByRole("slider", { name: "Volume" });
    expect(slider.getAttribute("aria-valuetext")).toBe("62 percent, sound off");
    fireEvent.change(slider, { target: { value: "30" } });
    expect(onVolumeChange).toHaveBeenCalledWith(30);
  });
});
