import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRangeSlider, useSlider } from "@dashhaus/core/primitives";
import { Stepper, CardFrame, CardTitle, Picture, SheetClose, LevelBar, TodayStrip, TogglePill, UnavailableSlot, Track, detailsSheet, detailsTile, fmt1, fmtDuration, paint, useCard } from "./ui";
import type { CardProps } from "./ui";
import { PICTURE_WORDS } from "@dashhaus/core/entities/picture";
import { lastSeenFact } from "@dashhaus/core/entities/facts";
import { HourCycleProvider } from "@dashhaus/core/hooks";
import type { Severity } from "@dashhaus/core/entities/severity";

it("announces a changed target with its label and unit, without announcing the initial setting", () => {
  const draw = (value: number) => <Stepper label="Bedroom target temperature" value={value} unit="°" min={15} max={30} step={1} onChange={vi.fn()} />;
  const { container, rerender } = render(draw(20));
  const region = container.querySelector('[aria-live="polite"]');
  expect(region?.textContent).toBe("");
  rerender(draw(21));
  expect(region?.textContent).toBe("Bedroom target temperature: 21°");
});

describe("paint", () => {
  it("shows no glow attribute at zero", () => {
    const p = paint("energy", 0);
    expect(p["data-glow"]).toBeUndefined();
    expect(p.style["--hd-glow"]).toBe(0);
  });
  it("marks and quantifies glow above zero, rounded to thousandths", () => {
    const p = paint("energy", 0.123456);
    expect(p["data-glow"]).toBe("");
    expect(p.style["--hd-glow"]).toBe(0.123);
  });
  it("leaves colour to the skin's shared tokens", () => {
    const p = paint("state", 0);
    expect(Object.keys(p).sort()).toEqual(["data-glow", "data-role", "style"]);
    expect(Object.keys(p.style)).toEqual(["--hd-glow"]);
  });
  it("carries the role through", () => {
    expect(paint("reading", 0)["data-role"]).toBe("reading");
  });
});

describe("TogglePill", () => {
  it("shows a switch only for a binary control with a known state and no separate action", () => {
    const props = { label: "Light", onToggle: vi.fn(), binary: true };
    const { rerender } = render(<TogglePill {...props} on={false}>Off</TogglePill>);
    const button = screen.getByRole("button", { name: "Light", pressed: false });
    expect(button.hasAttribute("data-switch")).toBe(true);
    expect(button.querySelector(".hd-switch")?.getAttribute("aria-hidden")).toBe("true");
    button.click();
    expect(props.onToggle).toHaveBeenCalledOnce();
    rerender(<TogglePill {...props}>Unknown</TogglePill>);
    expect(button.hasAttribute("data-switch")).toBe(false);
    expect(button.querySelector(".hd-switch")).toBeNull();
    rerender(<TogglePill {...props} on action="Confirm">On</TogglePill>);
    expect(button.hasAttribute("data-switch")).toBe(false);
  });
});

describe("fmtDuration", () => {
  it("formats minutes only", () => {
    expect(fmtDuration(54)).toBe("54m");
  });
  it("formats whole hours", () => {
    expect(fmtDuration(180)).toBe("3h");
  });
  it("formats hours and minutes", () => {
    expect(fmtDuration(714)).toBe("11h 54m");
  });
  it("clamps negatives to zero", () => {
    expect(fmtDuration(-5)).toBe("0m");
  });
});

describe("fmt1", () => {
  it("shows one decimal", () => {
    expect(fmt1(3.141)).toBe("3.1");
  });
  it("rounds at one decimal", () => {
    expect(fmt1(0.05)).toBe("0.1");
  });
  it("never shows -0.0", () => {
    expect(fmt1(-0.04)).toBe("0.0");
  });
});

describe("useCard", () => {
  const shape = (props: Parameters<typeof useCard>[1]) => renderHook(() => useCard("xx", props)).result.current;

  it("defaults to a standard card with its control", () => {
    const c = shape({});
    expect(c.article.className).toBe("hd xx");
    expect(c.article["data-control"]).toBeUndefined();
    expect([c.sheet, c.compact, c.featured, c.bare]).toEqual([false, false, false, false]);
  });
  it("adds the footprint modifier", () => {
    expect(shape({ footprint: "compact" }).article.className).toBe("hd xx hd--compact");
    expect(shape({ footprint: "featured" }).article.className).toBe("hd xx hd--featured");
  });
  it("marks a compact card without its control as bare", () => {
    const c = shape({ footprint: "compact", showControl: false });
    expect(c.bare).toBe(true);
    expect(c.article["data-control"]).toBe("off");
  });
  it("ignores the footprint and showControl in the sheet", () => {
    const c = shape({ variant: "sheet", footprint: "compact", showControl: false });
    expect(c.article.className).toBe("hd xx hd--sheet");
    expect([c.compact, c.bare]).toEqual([false, false]);
  });
  it("labels the article by the name", () => {
    const c = shape({});
    expect(c.article["aria-labelledby"]).toBe(c.nameId);
  });
});

/** The smallest card: its name, and a close button in the sheet. */
function Probe({ entity, variant, footprint, showControl, onOpenDetails, onClose }: CardProps & { entity: { name: string } }) {
  const { sheet, nameId, article } = useCard("xx", { variant, footprint, showControl });
  return (
    <article {...article}>
      <CardTitle id={nameId} name={entity.name} onOpen={sheet ? undefined : onOpenDetails} />
      {sheet && <SheetClose label={`Close ${entity.name}`} onClick={onClose} />}
    </article>
  );
}
const ProbeSheet = detailsSheet(Probe);
const ProbeTile = detailsTile(Probe, ProbeSheet);

describe("detailsSheet and detailsTile", () => {
  it("renders the card as itself in a labelled sheet", () => {
    render(<ProbeSheet entity={{ name: "Fan" }} open onClose={() => {}} />);
    expect(screen.getByRole("dialog", { hidden: true }).getAttribute("aria-label")).toBe("Fan details");
    expect(document.querySelector("dialog article")?.className).toBe("hd xx hd--sheet");
  });
  it("takes a sheet label", () => {
    const Labelled = detailsSheet(Probe, (name) => `${name} weather details`);
    render(<Labelled entity={{ name: "Home" }} open onClose={() => {}} />);
    expect(screen.getByRole("dialog", { hidden: true }).getAttribute("aria-label")).toBe("Home weather details");
  });
  it("opens the sheet from the card's name and closes it from the sheet", () => {
    render(<ProbeTile entity={{ name: "Fan" }} footprint="compact" />);
    expect(document.querySelector(".hd-c > article")?.className).toBe("hd xx hd--compact");
    expect(document.querySelector("dialog article")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fan details" }));
    expect(document.querySelector("dialog article")).not.toBeNull();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close Fan");
  });
  it("starts open with defaultOpen", () => {
    render(<ProbeTile entity={{ name: "Fan" }} defaultOpen />);
    expect(document.querySelector("dialog article")).not.toBeNull();
  });
  it("names the wrappers after the card", () => {
    expect(ProbeSheet.displayName).toBe("ProbeSheet");
    expect(ProbeTile.displayName).toBe("ProbeTile");
  });
});

describe("TodayStrip", () => {
  const axis = (container: HTMLElement) => [...container.querySelectorAll(".hd-tl-axis > span")].map((span) => span.textContent);

  it("names its axis's hours on 24 hours", () => {
    const { container } = render(<HourCycleProvider hourCycle="h23"><TodayStrip samples={[]} currentHour={9} summary="On 2h" /></HourCycleProvider>);
    expect(axis(container)).toEqual(["00", "06", "12", "18"]);
  });
  it("names them with their period on a 12-hour dashboard", () => {
    const { container } = render(<HourCycleProvider hourCycle="h12"><TodayStrip samples={[]} currentHour={9} summary="On 2h" /></HourCycleProvider>);
    expect(axis(container)).toEqual(["12AM", "6AM", "12PM", "6PM"]);
  });
});

describe("LevelBar", () => {
  it("keeps a single value and the slider when the sound stops", () => {
    const props = {
      id: "volume", heading: "Volume", value: 62, min: 0, max: 100, onChange: vi.fn(),
      text: (v: number) => v + "%", offText: (v: number) => "Muted · " + v + "%", valueText: (v: number) => v + " percent",
    };
    const { rerender } = render(<LevelBar {...props} on />);
    const slider = screen.getByRole("slider", { name: "Volume" });
    expect(screen.getByText("62%")).toBeTruthy();
    rerender(<LevelBar {...props} on={false} />);
    expect(screen.getByText("Muted · 62%")).toBeTruthy();
    expect(slider.closest(".hd-level")?.getAttribute("data-lit")).toBe("false");
    expect(screen.getByRole("slider", { name: "Volume" })).toBe(slider);
  });
});

describe("Track", () => {
  function Level({ on = true }: { on?: boolean }) {
    const slider = useSlider<HTMLDivElement>({ value: 40, min: 0, max: 100, inset: 0, valueText: (v) => `${v} percent`, onChange: vi.fn() });
    return <Track slider={slider} inputs={[{ id: "lv", "aria-label": "Level", ...slider.inputProps }]} className="xx-bar" text={`${slider.value}%`} lit={on} />;
  }

  it("draws the groove, the value on it and on the fill, a hit layer and the input", () => {
    const { container } = render(<Level />);
    const root = container.firstElementChild!;
    expect(root.className).toBe("hd-track hd-track--groove xx-bar");
    expect([...root.querySelectorAll(".hd-track-lab")].map((l) => l.textContent)).toEqual(["40%", "40%"]);
    expect(root.querySelector(".hd-track-fill .hd-track-lab")).not.toBeNull();
    expect(root.querySelector(".hd-track-hit")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("slider", { name: "Level" }).getAttribute("aria-valuetext")).toBe("40 percent");
    expect(root.hasAttribute("data-lit")).toBe(false);
  });

  it("empties the fill while off", () => {
    const { container } = render(<Level on={false} />);
    expect(container.firstElementChild!.getAttribute("data-lit")).toBe("false");
  });

  it("takes a range's two inputs with their own classes, and leaves the focus ring to the thumbs", () => {
    function Range() {
      const r = useRangeSlider<HTMLDivElement>({ low: 20, high: 24, min: 10, max: 30, step: 0.5, inset: 0, valueText: (v, t) => `${t} ${v}`, onChange: vi.fn() });
      return (
        <Track slider={r} focus="thumb" className="xx-range" inputs={[
          { id: "lo", className: "xx-lo", "aria-label": "Low", ...r.lowInputProps },
          { id: "hi", className: "xx-hi", "aria-label": "High", ...r.highInputProps },
        ]}><i className="xx-zone" /></Track>
      );
    }
    const { container } = render(<Range />);
    const root = container.firstElementChild!;
    expect(root.getAttribute("data-focus")).toBe("thumb");
    expect(root.querySelector(".hd-track-lab")).toBeNull();
    expect(screen.getByRole("slider", { name: "Low" }).className).toBe("hd-track-in xx-lo");
    expect(screen.getByRole("slider", { name: "High" }).className).toBe("hd-track-in xx-hi");
    // The card's fill sits under the hit layer.
    expect([...root.children].map((c) => c.className)).toEqual(["xx-zone", "hd-track-hit", "hd-track-in xx-lo", "hd-track-in xx-hi"]);
  });
});

describe("Picture", () => {
  const frame = { ref: () => {}, src: "data:image/png;base64,AA==", status: "ready" as const };
  it("is the button that opens it, labelled by what it is and what the press does", () => {
    const onOpen = vi.fn();
    render(<Picture picture={frame} label="Front door camera" onOpen={onOpen} openLabel="Open live view" />);
    fireEvent.click(screen.getByRole("button", { name: "Front door camera. Open live view" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });
  it("is an image without onOpen", () => {
    render(<Picture picture={frame} label="Artwork" />);
    expect(screen.getByRole("img", { name: "Artwork" })).toBeTruthy();
  });
  it("takes no press or focus while unavailable, and draws no frame: a camera that is gone has nothing to open", () => {
    const onOpen = vi.fn();
    const { container } = render(<Picture picture={frame} label="Front door camera" onOpen={onOpen} unavailable />);
    expect(screen.queryByRole("button")).toBeNull();
    const box = screen.getByRole("img", { name: "Front door camera" });
    expect(box.getAttribute("data-status")).toBe("unavailable");
    fireEvent.click(box);
    expect(onOpen).not.toHaveBeenCalled();
    expect(container.querySelector("img")).toBeNull();
  });
  it("draws no word over the picture in any state: the card's own line says how old a still is (spec/cards.md)", () => {
    for (const status of ["none", "loading", "ready", "stale", "failed"] as const) {
      for (const unavailable of [false, true]) {
        const { container, unmount } = render(<Picture picture={{ ...frame, status }} label="Front door camera" onOpen={() => {}} unavailable={unavailable} />);
        expect(container.textContent, `${status}${unavailable ? ", unavailable" : ""}`).toBe("");
        unmount();
      }
    }
  });
  it("says core's words for its press where the card names none", () => {
    render(<Picture picture={frame} label="Artwork" onOpen={() => {}} />);
    expect(screen.getByRole("button", { name: `Artwork. ${PICTURE_WORDS.open}` })).toBeTruthy();
  });
});

describe("UnavailableSlot", () => {
  it("says when it was last seen in core's words, as Field does", () => {
    const { container } = render(<UnavailableSlot lastSeen="08:20" />);
    expect(container.textContent).toBe(`Unavailable${lastSeenFact("08:20")}`);
  });
});

describe("CardFrame", () => {
  function Frame({ slotKind, word, level, glow = 0 }: { slotKind?: string; word?: boolean; level?: Severity; glow?: number }) {
    const card = useCard("pt", {});
    return <CardFrame card={card} name="Lamp" attrs={{ ...paint("energy", glow) }} level={level} status="Study" value="On" control={<span>{slotKind}</span>} slotKind={slotKind} readout={{ value: "On", word }} />;
  }

  it("writes core's level on the article as data-level, and nothing without one", () => {
    const { container, rerender } = render(<Frame />);
    expect(container.querySelector("article")?.hasAttribute("data-level")).toBe(false);
    for (const level of ["advisory", "urgent", "alarm"] as const) {
      rerender(<Frame level={level} />);
      expect(container.querySelector("article")?.getAttribute("data-level")).toBe(level);
    }
  });

  it("leaves the glow it is painted: a card with a level is given none, never stripped of one", () => {
    const { container } = render(<Frame level="urgent" glow={0.5} />);
    const article = container.querySelector("article");
    expect(article?.getAttribute("data-level")).toBe("urgent");
    expect(article?.hasAttribute("data-glow")).toBe(true);
  });

  it("fades the slot's new content in when what it shows changes, and only then", () => {
    const animate = vi.fn(function (this: HTMLElement) { return { cancel: () => {} }; });
    const proto = HTMLElement.prototype as { animate?: unknown };
    const before = proto.animate;
    proto.animate = animate;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const styles = vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: (name: string) => ({ "--press": "0.16s", "--ease-out": "ease" })[name] ?? "" } as CSSStyleDeclaration);
    try {
      const { container, rerender } = render(<Frame slotKind="off" />);
      rerender(<Frame slotKind="off" />);
      expect(animate).not.toHaveBeenCalled();
      rerender(<Frame slotKind="setpoint" />);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.contexts[0]).toBe(container.querySelector(".hd-slot"));
      expect(animate.mock.calls[0]).toEqual([[{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "scale(1)" }], { duration: 160, easing: "ease" }]);
    } finally {
      proto.animate = before;
      styles.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("sets a word in the readout a little smaller than a figure", () => {
    const { container, rerender } = render(<Frame word />);
    expect(container.querySelector(".hd-num")?.className).toBe("hd-num hd-num--word");
    rerender(<Frame />);
    expect(container.querySelector(".hd-num")?.className).toBe("hd-num");
  });
});
