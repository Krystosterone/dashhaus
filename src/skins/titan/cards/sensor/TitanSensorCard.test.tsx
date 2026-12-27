import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { TitanSensorCard } from "./TitanSensorCard";
import { SENSOR_SEEDS } from "@dashhaus/core/seeds/sensor";

it("judges a Fahrenheit room's comfort in Celsius", () => {
  const entity = { ...SENSOR_SEEDS.living.entity, temperature: 70, unit: "°F" as const };
  const view = render(<TitanSensorCard entity={entity} />);
  expect(view.container.textContent).toContain("Comfortable");
  expect(view.container.textContent).not.toContain("Warm");
});
