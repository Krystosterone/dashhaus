import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DashboardPage } from "./layout";

it.each([true, false])("reveals the slider above a failure row with navigation %s", (nav) => {
  const failure = <div className="ha-action-dock"><button>Dismiss</button></div>;
  const { container } = render(
    <DashboardPage title="Home" nav={nav ? <>{failure}<button>Home</button></> : undefined}>
      <div className="hd-track"><input type="range" aria-label="Brightness" /></div>
      {!nav && failure}
    </DashboardPage>,
  );
  const dock = container.querySelector<HTMLElement>(nav ? ".dash-dock" : ".ha-action-dock")!;
  dock.getBoundingClientRect = () => new DOMRect(0, 400, 320, 180);
  Object.defineProperty(dock, "offsetHeight", { value: 180 });
  dock.style.bottom = "16px";
  const slider = screen.getByRole("slider");
  const track = slider.parentElement!;
  const scroll = vi.fn(() => track.style.getPropertyValue("--dash-clearance"));
  track.scrollIntoView = scroll;
  track.getBoundingClientRect = () => new DOMRect(0, 200, 180, 44);
  slider.focus();
  expect(scroll).not.toHaveBeenCalled();
  screen.getByRole("button", { name: "Dismiss" }).focus();
  track.getBoundingClientRect = () => new DOMRect(0, 370, 180, 44);
  slider.focus();
  expect(scroll).toHaveReturnedWith("204px");
  expect(track.style.getPropertyValue("--dash-clearance")).toBe("");
});
