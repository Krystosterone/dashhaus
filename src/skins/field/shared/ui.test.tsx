import { Area } from "../dashboards/layout";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Blank, Fader, Key, ModuleFrame, PanelChoice, Picture, Screen, Today, timed, useDetails, WarnWords, Word } from "./ui";
import type { FieldFootprint } from "./ui";
import type { ReactNode } from "react";
import { PICTURE_WORDS } from "@dashhaus/core/entities/picture";

function Probe({ footprint, defaultOpen, warning, note, line, read = "ON" }: { footprint?: FieldFootprint; defaultOpen?: boolean; warning?: string; note?: string; line?: string; read?: ReactNode }) {
  const details = useDetails(defaultOpen);
  return (
    <ModuleFrame
      kind="fd-zz"
      name="Probe"
      area="Hall"
      footprint={footprint}
      state="on"
      warning={warning}
      note={note}
      line={line}
      details={details}
      pict={<i data-testid="pict" />}
      read={read}
      meta={["Since 10:31"]}
      lead={<b data-testid="lead" />}
      row={<b data-testid="row" />}
    >
      <p>Inside</p>
    </ModuleFrame>
  );
}

it("places the printed legend above a full-width dropdown key", () => {
  render(<PanelChoice label="Preset" value="Home" options={["Home", "Away"]} text={(v) => v} onChange={vi.fn()} />);
  const trigger = screen.getByRole("button", { name: "Preset Home" });
  expect(trigger.matches(".fd-block > .fd-legend + .fd-key[data-wide]")).toBe(true);
  expect(trigger.previousElementSibling?.textContent).toBe("Preset");
});

describe("ModuleFrame", () => {
  // jsdom has no modal dialog; these do what a browser's do to the `open` attribute.
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
  });

  it("omits the room only under its visible heading and keeps warnings", () => {
    const { container, rerender } = render(<Area title="HALL"><Probe /></Area>);
    const area = () => container.querySelector(".fd-area")?.textContent;
    expect(area()).toBeUndefined();
    rerender(<Area title="Hall" legend={false}><Probe /></Area>);
    expect(area()).toBe("Hall");
    rerender(<Area title="Hall"><Probe warning="Battery low" /></Area>);
    expect(area()).toContain("Battery low");
  });

  it("draws a standard module as the screen with its meta lines, then the row", () => {
    const { container } = render(<Probe />);
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Since 10:31");
    expect(screen.getByTestId("row")).toBeTruthy();
    expect(screen.queryByTestId("lead")).toBeNull();
  });

  it("draws a compact row as the lead and the screen, with no meta line or row", () => {
    const { container } = render(<Probe footprint="compact" />);
    expect(container.querySelector(".fd-module")?.getAttribute("data-footprint")).toBe("compact");
    expect(screen.getByTestId("lead")).toBeTruthy();
    expect(container.querySelector(".fd-meta")).toBeNull();
    expect(screen.queryByTestId("row")).toBeNull();
  });

  it("opens its details from the name, and closes them", async () => {
    render(<Probe />);
    expect(screen.queryByText("Inside")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Probe details" }));
    expect(screen.getByRole("dialog", { name: "Probe details" }).textContent).toContain("Inside");
    fireEvent.click(screen.getByRole("button", { name: "Close Probe details" }));
    await waitFor(() => expect(screen.queryByText("Inside")).toBeNull());
  });

  it("prints a note in place of the area, a warning before either, and keeps the area in the panel", () => {
    const { container, rerender } = render(<Probe note="Base off" defaultOpen />);
    expect(container.querySelector(".fd-module .fd-area")?.textContent).toBe("Base off");
    expect(screen.getByRole("dialog", { name: "Probe details" }).querySelector(".fd-area")?.textContent).toBe("Hall");
    rerender(<Probe note="Base off" warning="Sock off" defaultOpen />);
    expect(container.querySelector(".fd-module .fd-area")?.textContent).toBe("Warning: Sock off");
  });

  it("says why a row's screen is blank in place of the area: a warning, a note and the card's own line come before", () => {
    const blank = <Blank label="No reading yet" />;
    const { container, rerender } = render(<Probe footprint="compact" read={blank} defaultOpen />);
    const line = () => container.querySelector(".fd-module .fd-area");
    expect(line()?.textContent).toBe("No reading yet");
    expect(line()?.getAttribute("data-line")).toBe("said");
    expect(screen.getByRole("dialog", { name: "Probe details" }).querySelector(".fd-area")?.textContent).toBe("Hall");
    rerender(<Probe footprint="compact" read={blank} line="Weightless" />);
    expect(line()?.textContent).toBe("Weightless");
    rerender(<Probe footprint="compact" read={blank} line="Weightless" note="Base off" />);
    expect(line()?.textContent).toBe("Base off");
    rerender(<Probe footprint="compact" read={blank} note="Base off" warning="Sock off" />);
    expect(line()?.textContent).toBe("Warning: Sock off");
    // A row with a reading, and a module, whose meta line says why, keep the area.
    rerender(<Probe footprint="compact" />);
    expect(line()?.textContent).toBe("Hall");
    expect(line()?.getAttribute("data-line")).toBe("area");
    rerender(<Probe read={blank} />);
    expect(line()?.textContent).toBe("Hall");
  });

  it("opens on first render with defaultOpen", () => {
    render(<Probe defaultOpen />);
    expect(screen.getByText("Inside")).toBeTruthy();
  });
});

describe("WarnWords", () => {
  it("marks since when to go whole, and lets any other detail shorten", () => {
    const detail = (text: string) => render(<WarnWords word="Open" detail={text} />).container.querySelector(".fd-warn-d");
    expect(detail(" since 18:30")?.hasAttribute("data-since")).toBe(true);
    expect(detail(" · Back door")?.hasAttribute("data-since")).toBe(false);
  });
});

describe("timed", () => {
  const whole = (line: string) => {
    const { container, unmount } = render(<p>{timed(line)}</p>);
    expect(container.textContent).toBe(line);
    const pieces = [...container.querySelectorAll(".fd-whole")].map((piece) => piece.textContent);
    unmount();
    return pieces;
  };
  it("keeps each figure with its unit, and each time, in one piece a clip can only drop whole", () => {
    expect(whole("Battery 12%")).toEqual([" 12%"]);
    expect(whole("Sets in 5h 14m")).toEqual([" 5h 14m"]);
    expect(whole("Heat to -4.5°")).toEqual([" -4.5°"]);
    expect(whole("Keep 44.6–95°")).toEqual([" 44.6–95°"]);
    expect(whole("Detected 3 times")).toEqual([" 3 times"]);
    expect(whole("Last seen 10:42")).toEqual(["10:42"]);
    expect(whole("In 3h 51m · Dentist until 14:00")).toEqual([" 3h 51m", "14:00"]);
  });
  it("leaves words, a figure that opens the line and a number inside a name alone", () => {
    expect(whole("Living room")).toEqual([]);
    expect(whole("70% rain")).toEqual([]);
    expect(whole("Network 5G")).toEqual([]);
  });
});

describe("Fader", () => {
  const legend = (words: string) => {
    const { container, unmount } = render(<Fader id="f" label="Probe" legend={words} value={45} min={0} max={100} lit valueText="45" onChange={() => {}} />);
    const el = container.querySelector(".fd-legend")!;
    const parts = [el.textContent, el.querySelector(".fd-lead-f")?.textContent];
    unmount();
    return parts;
  };
  it("parts its legend's closing figure from its words, which give way first", () => {
    expect(legend("Humidify to 45%")).toEqual(["Humidify to 45%", " 45%"]);
    expect(legend("Heat to -4.5°")).toEqual(["Heat to -4.5°", " -4.5°"]);
    expect(legend("Off · 62%")).toEqual(["Off · 62%", " 62%"]);
    expect(legend("Brightness")).toEqual(["Brightness", undefined]);
  });
});

describe("Screen", () => {
  it("says an abbreviated figure once, including when a compact row omits its explanation", () => {
    const run = <Word said="Cleaning">RUN</Word>;
    const { container, rerender } = render(<Screen meta={["Cleaning"]}>{run}</Screen>);
    const figure = container.querySelector(".fd-read-fig")!;
    expect(figure.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".fd-meta")?.textContent).toBe("Cleaning");
    rerender(<Screen>{run}</Screen>);
    expect(figure.hasAttribute("aria-hidden")).toBe(false);
    expect(figure.textContent).toContain("Cleaning");
  });

  const lines = (read: ReactNode, meta: [ReactNode, ReactNode?]) => {
    const { container, unmount } = render(<Screen meta={meta}>{read}</Screen>);
    const said = container.querySelector(".fd-meta")?.textContent;
    unmount();
    return said;
  };
  it("omits an exact repeat at every width and keeps distinct explanations", () => {
    expect(lines("OFF", ["Off", "17.8° now"])).toBe("17.8° now");
    expect(lines(<Word said="Idle">IDLE</Word>, ["Idle", "Since 10:31"])).toBe("Since 10:31");
    expect(lines(<Word said="Paused">HOLD</Word>, ["Paused", "Since 10:31"])).toBe("PausedSince 10:31");
    expect(lines("OFF", ["Off"])).toBeUndefined();
    expect(lines(<Blank label="Unavailable" />, ["Unavailable", "Last seen 10:42"])).toBe("UnavailableLast seen 10:42");
  });
});

describe("Key", () => {
  it("claims no off for a latching key that can't act: only that it is on, or nothing", () => {
    const said = (pressed: boolean, unavailable: boolean) => {
      const { container, unmount } = render(<Key label="Lamp" pressed={pressed} unavailable={unavailable} onPress={() => {}}>{null}</Key>);
      const state = container.querySelector("button")!.getAttribute("aria-pressed");
      expect(container.querySelector(".fd-led")?.getAttribute("data-lit")).toBe(String(pressed));
      unmount();
      return state;
    };
    expect([said(false, false), said(true, true), said(false, true)]).toEqual(["false", "true", null]);
  });

  it("lies flat while unavailable but stays focusable: a tap does nothing, a hold still opens the details", () => {
    vi.useFakeTimers();
    const onPress = vi.fn();
    const onHold = vi.fn();
    render(<Key label="Lamp" pressed unavailable onPress={onPress} onHold={onHold}>{null}</Key>);
    const key = screen.getByRole("button", { name: "Lamp" }) as HTMLButtonElement;
    expect(key.disabled).toBe(false);
    expect(key.getAttribute("aria-disabled")).toBe("true");
    // It still says what is on: the LED follows the entity, never the press.
    expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    fireEvent.click(key);
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.pointerDown(key, { button: 0 });
    act(() => vi.advanceTimersByTime(450));
    expect(onHold).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("marks the chosen key of a group as pressed, and pressing it again does nothing", () => {
    const onPress = vi.fn();
    render(<Key label="Home" chosen onPress={onPress} caption="Home">{null}</Key>);
    const key = screen.getByRole("button", { name: "Home" });
    expect(key.getAttribute("aria-pressed")).toBe("true");
    expect(key.hasAttribute("data-chosen")).toBe(true);
    fireEvent.click(key);
    expect(onPress).not.toHaveBeenCalled();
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
  it("takes no press or focus while unavailable, and draws no frame: a camera that is gone has nothing to open", () => {
    const onOpen = vi.fn();
    const { container } = render(<Picture picture={frame} label="Front door camera" onOpen={onOpen} unavailable />);
    expect(screen.queryByRole("button")).toBeNull();
    const box = screen.getByRole("img", { name: "Front door camera" });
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

describe("Today", () => {
  it("marks the hours known ahead from aheadFrom, and none without it", () => {
    const samples = [0, 0.5, 1, 0.25, null];
    const { container, rerender } = render(<Today label="Busy today." samples={samples} currentHour={1} aheadFrom={2} tone="neutral" />);
    const ahead = [...container.querySelectorAll(".fd-meter-h")].map((h) => h.hasAttribute("data-ahead"));
    expect(ahead.slice(0, 5)).toEqual([false, false, true, true, false]);
    rerender(<Today label="Busy today." samples={samples} currentHour={1} tone="neutral" />);
    expect(container.querySelector(".fd-meter-h[data-ahead]")).toBeNull();
  });

  it("prints its word and summary apart, so a narrow module can drop the word, and the meter says the summary whole", () => {
    const { container } = render(<Today summary="Not detected today" label="Smoke by hour today." />);
    expect(container.querySelector(".fd-legend-n")?.textContent).toBe("Today");
    // The panel's whole summary, and the module's without its closing "today" (module.css shows one of them).
    expect(container.querySelector(".fd-today-whole")?.textContent).toBe("Not detected today");
    expect(container.querySelector(".fd-today-short")?.textContent).toBe("Not detected");
    expect(screen.getByRole("img", { name: "Smoke by hour today. Not detected today." })).toBeTruthy();
  });

  it("prints a summary that doesn't end in today once", () => {
    const { container } = render(<Today summary="On 2h 10m" label="On by hour today." />);
    expect(container.querySelector(".fd-legend-v")?.textContent).toBe("On 2h 10m");
    expect(container.querySelector(".fd-today-short")).toBeNull();
  });
});
