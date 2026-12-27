import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SoundModule } from "./SoundModule";
import type { SoundModuleProps } from "./SoundModule";
import { SOUND_SEEDS } from "@dashhaus/core/seeds/sound";

/* What every card does is verify/every-card.test.tsx's, the frame shared/ui.test.tsx's; this tests what the sound itself does. */
const draw = (seed: keyof typeof SOUND_SEEDS, footprint?: "compact" | "standard", props: Partial<SoundModuleProps> = {}) => {
  const onToggle = vi.fn();
  const onVolumeChange = vi.fn();
  const { container } = render(
    <SoundModule
      entity={SOUND_SEEDS[seed].entity}
      footprint={footprint}
      onToggle={onToggle}
      onVolumeChange={onVolumeChange}
      {...props}
    />,
  );
  return { container, onToggle, onVolumeChange, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-key")] };
};

describe("SoundModule", () => {
  it("leads the screen with the volume while it plays, and keeps the volume to the panel", () => {
    const { container } = draw("on");
    expect(container.querySelector(".fd-read")?.textContent).toBe("62%");
    // spec/cards.md → its words live in core: the state word every skin says, On.
    expect(container.querySelector(".fd-meta")?.textContent).toMatch(/^On/);
    expect(container.querySelector(".fd-pict")?.getAttribute("data-param")).toBe("a");
    // A stray tap beside a sleeping baby must not jump the volume: the module carries no fader.
    expect(container.querySelector(".fd-fader")).toBeNull();
  });

  it("says OFF with the volume and since when on the meta lines while off", () => {
    const { container } = draw("off");
    expect(container.querySelector(".fd-read")?.textContent).toBe("OFF");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Volume 62%Since 07:12");
  });

  it("says ON, in neutral ink, for a sound with no volume", () => {
    const { container } = draw("noVolume");
    expect(container.querySelector(".fd-read")?.textContent).toBe("ON");
    expect(container.querySelector(".fd-pict")?.getAttribute("data-param")).toBe("neutral");
  });

  it("sets the volume from the panel's fader, unlit while off, and never switches the sound", () => {
    const { onToggle, onVolumeChange } = draw("off", "standard", { defaultOpen: true });
    const slider = screen.getByRole("slider", { name: "White noise volume", hidden: true });
    expect(slider.closest(".fd-fader")?.getAttribute("data-lit")).toBe("false");
    // Unlit, its words say why before the value, and so does what a screen reader hears (spec/cards.md).
    expect(slider.closest(".fd-fader")?.querySelector(".fd-legend")?.textContent).toMatch(/^Off · \d+%$/);
    expect(slider.getAttribute("aria-valuetext")).toMatch(/^\d+ percent, sound off$/);
    fireEvent.change(slider, { target: { value: "40" } });
    expect(onVolumeChange).toHaveBeenCalledWith(40);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("has no volume fader without a volume, or while unavailable", () => {
    draw("noVolume", "standard", { defaultOpen: true });
    expect(screen.queryByRole("slider", { hidden: true })).toBeNull();
    draw("unavailable", "standard", { defaultOpen: true });
    expect(screen.queryByRole("slider", { hidden: true })).toBeNull();
  });
});
