import { render as renderPlain, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { HourCycleProvider } from "@dashhaus/core/hooks";
import type { HourCycle } from "@dashhaus/core/entities/clock";
import { describe, expect, it } from "vitest";
import { WeatherCard } from "./WeatherCard";
import { WEATHER_SEEDS } from "@dashhaus/core/seeds/weather";
import type { WeatherEntity } from "@dashhaus/core/entities/weather/types";

/** A card on a dashboard of this hour cycle; `render` puts it on 24 hours, the clock the seeds are written on. */
const renderOn = (hourCycle: HourCycle, ui: ReactElement) => renderPlain(ui, { wrapper: ({ children }: { children: ReactNode }) => <HourCycleProvider hourCycle={hourCycle}>{children}</HourCycleProvider> });
const render = (ui: ReactElement) => renderOn("h23", ui);

const weather: WeatherEntity = {
  entityId: "weather.home",
  name: "Home",
  state: "partlycloudy",
  isDay: true,
  temperature: 6.2,
  apparentTemperature: 3.8,
  temperatureUnit: "°C",
  windSpeedUnit: "km/h",
  pressureUnit: "hPa",
};
const history = { temperature: [1.9, 2.4, 3.1], currentHour: 2 };

describe("WeatherCard", () => {
  it("changes the current sky with daylight and clears it when the station goes offline", () => {
    const { container, rerender } = render(<WeatherCard entity={weather} />);
    const card = container.querySelector("article")!;
    expect(card.getAttribute("data-sky")).toBe("partly");
    expect(card.hasAttribute("data-night")).toBe(false);
    rerender(<WeatherCard entity={{ ...weather, isDay: false }} />);
    expect(card.hasAttribute("data-night")).toBe(true);
    rerender(<WeatherCard entity={{ ...weather, state: "unavailable" }} footprint="featured" />);
    expect(card.hasAttribute("data-sky")).toBe(false);
    expect(screen.getByText(/Unavailable/)).toBeTruthy();
    expect(screen.getByText("No forecast")).toBeTruthy();
  });

  it("is a reading: no glow, even on a clear day", () => {
    const { container } = render(<WeatherCard entity={{ ...weather, state: "sunny" }} />);
    const card = container.querySelector("article");

    expect(card?.getAttribute("data-role")).toBe("reading");
    expect(card?.getAttribute("data-glow")).toBeNull();
  });

  it("reads the condition and today's low–high on a calm day", () => {
    const { container } = render(<WeatherCard entity={weather} history={history} />);

    expect(container.querySelector(".hd-area")?.textContent).toBe("Partly cloudy · 2°–6°");
  });

  it("puts warnings, then coming rain, ahead of the condition", () => {
    const hourly = [{ hour: 3, temperature: 6, condition: "rainy" as const, precipitationProbability: 70 }];
    const { container } = render(<WeatherCard entity={{ ...weather, windGustSpeed: 62 }} history={history} hourly={hourly} />);

    // spec/cards.md → a warning's words fit a row (13 characters): the gusts' speed is the sheet's and the spoken label's.
    expect(container.querySelector(".hd-area")?.textContent).toBe("Strong gusts · 70% rain at 03:00 · Partly cloudy · 2°–6°");
  });

  it("leads a card with the most urgent warning and counts the rest; the sheet and the spoken label name them all", () => {
    const stormy = { ...weather, windGustSpeed: 84, aqi: 320, uvIndex: 11 };
    const { container, rerender } = render(<WeatherCard entity={stormy} history={history} />);
    expect(container.querySelector(".hd-area .wx-warn-l")?.textContent).toBe("Hazardous air +2");
    expect(container.querySelector(".hd-area .wx-warn-s")?.textContent).toBe("3 warnings");
    expect(screen.getByRole("img", { name: /^Warning: / }).getAttribute("aria-label")).toBe("Warning: Home: Hazardous air, Gusts 84 km/h, Extreme UV");
    rerender(<WeatherCard entity={stormy} history={history} variant="sheet" />);
    expect(container.querySelector(".hd-area")?.textContent).toContain("Hazardous air · Strong gusts · Extreme UV");
    // The sheet has every reading, the gusts' speed too, and five days.
    rerender(<WeatherCard entity={WEATHER_SEEDS.partly.entity} daily={WEATHER_SEEDS.partly.daily} variant="sheet" />);
    expect([...container.querySelectorAll(".wx-stat .hd-chip-sub")].map((l) => l.textContent)).toEqual(["Feels like", "Humidity", "Wind", "Air quality", "UV index", "Pressure"]);
    expect(screen.getByText("NW, gusts 32")).toBeTruthy();
    expect(container.querySelectorAll(".wx-day")).toHaveLength(5);
  });

  it("names falling rain once, by when it stops", () => {
    const hourly = [{ hour: 3, temperature: 6, condition: "cloudy" as const }];
    const { container } = render(<WeatherCard entity={{ ...weather, state: "rainy" }} history={history} hourly={hourly} />);

    expect(container.querySelector(".hd-area")?.textContent).toBe("Rain until 03:00 · 2°–6°");
  });

  it("says coming rain and heads the next hours on the dashboard's 12-hour clock", () => {
    const hourly = [{ hour: 3, temperature: 6, condition: "rainy" as const, precipitationProbability: 70 }, { hour: 14, temperature: 7, condition: "cloudy" as const }];
    const { container } = renderOn("h12", <WeatherCard entity={weather} history={history} hourly={hourly} variant="sheet" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("70% rain at 3:00\u00a0AM · Partly cloudy · 2°–7°");
    expect([...container.querySelectorAll(".wx-hr-t")].map((t) => t.textContent)).toEqual(["3AM", "2PM"]);
    expect(screen.getByRole("img", { name: /^3:00\u00a0AM, Rain/ })).toBeTruthy();
  });

  it("speaks the temperature with feels-like", () => {
    render(<WeatherCard entity={weather} />);

    expect(screen.getByRole("img", { name: "6.2 degrees now, feels like 4" })).toBeTruthy();
  });

  it("speaks the sheet's large figure, which stands in for the reading", () => {
    render(<WeatherCard entity={weather} variant="sheet" />);

    expect(screen.getByRole("img", { name: "6.2 degrees now, feels like 4" }).className).toBe("hd-num");
  });
});
