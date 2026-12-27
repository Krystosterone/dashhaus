import type { Meta, StoryObj } from "@storybook/react";
import { DemoOwletTile as DemoTile } from "./demo/DemoOwletTile";
import { OWLET_SEEDS, OWLET_WORST_CASE } from "@dashhaus/core/seeds/owlet";
import { onHourCycle } from "@dashhaus/core/seeds/clock";
import { HourCycleProvider } from "@dashhaus/core/hooks";

const SIZES = { S: 174, M: 360, L: 464 } as const;
const SEEDS = ["deep", "light", "awake", "unknown", "baseOff", "stale", "staleLowBattery", "lowOxygen", "critical", "sockOff", "lowBattery", "charging", "unavailable", "long"] as const;

const meta = {
  title: "Orb/Cards/Owlet",
  component: DemoTile,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "An Owlet Smart Sock: the baby's sleep state, heart rate and oxygen saturation. A reading: a bare sock icon, " +
          "the figures as a readout, no glow. Tap the readings or the name for today's sleep, heart rate and oxygen. " +
          "Sleep appears above heart rate and oxygen. Live means a reading changed recently. After three minutes without a change, " +
          "the figures dim and the card shows when updates stopped. Tap an alarm to open Details. The headline names the vital alerts. " +
          "Device warnings appear separately. While the sock charges the card says Charging. " +
          "Switch the base station in Details. During an alert, confirm before turning it off. The card shows when the base is off. " +
          "Same sizes and heights as the other cards.",
      },
    },
  },
  argTypes: {
    seed: { control: "select", options: SEEDS, description: "Example sock" },
    width: { control: { type: "range", min: 160, max: 640, step: 2 }, description: "Container width in px" },
    footprint: { control: "inline-radio", options: ["compact", "standard", "featured"] },
    showControl: { control: "boolean", description: "Compact only: give the reading its own Details button. When off, tap anywhere in the row." },
    name: { control: "text" },
    defaultOpen: { control: "boolean", description: "Open the detail sheet on load" },
  },
  args: { seed: "deep", width: SIZES.M, footprint: "standard" },
  render: (args) => <DemoTile key={`${args.seed}-${args.defaultOpen}`} {...args} />,
} satisfies Meta<typeof DemoTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DeepSleep: Story = { name: "Deep sleep" };
export const LightSleep: Story = { name: "Light sleep", args: { seed: "light" } };
export const Awake: Story = { args: { seed: "awake" } };
export const SleepStateUnknown: Story = { name: "Reading, sleep state unknown", args: { seed: "unknown" } };
export const BaseOff: Story = { name: "Base station off", args: { seed: "baseOff" } };
export const Stale: Story = { name: "Readings stopped", args: { seed: "stale" } };
export const StaleLowBattery: Story = { name: "Readings stopped, battery low", args: { seed: "staleLowBattery" } };
export const LowOxygen: Story = { name: "Alert: low oxygen", args: { seed: "lowOxygen" } };
export const CriticalAlerts: Story = { name: "Alert: critical oxygen and low heart rate", args: { seed: "critical" } };
export const SockOff: Story = { name: "Problem: sock off", args: { seed: "sockOff" } };
export const LowBattery: Story = { name: "Problem: battery low", args: { seed: "lowBattery" } };
export const Charging: Story = { args: { seed: "charging" } };
export const Featured: Story = { args: { footprint: "featured" } };
/**
 * On a 12-hour dashboard (YAML `hour_cycle: h12`): every state and the worst case, each time the
 * card says on that clock, from the seeds as the mapper writes them there (`onHourCycle`).
 * Drawn at the chosen width and again at the narrowest, where a line that clips drops a time whole.
 */
export const TwelveHourClock: Story = {
  name: "12-hour clock",
  decorators: [(Story) => <HourCycleProvider hourCycle="h12"><Story /></HourCycleProvider>],
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "grid", gap: 24 }}>
      {[width, SIZES.S].map((at, row) => (
        <div key={row} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
          {[...SEEDS.map((name) => OWLET_SEEDS[name]), ...OWLET_WORST_CASE].map((seed, index) => <DemoTile key={index} seed={onHourCycle(seed, "h12")} width={at} footprint={footprint} />)}
        </div>
      ))}
    </div>
  ),
};
/** Home Assistant can't reach the sock: no readings and no alert. */
export const Unavailable: Story = { args: { seed: "unavailable" } };

/** Realistic worst-case data from the demo seeds (OWLET_WORST_CASE): long and compound names, missing areas, values at their limits. */
export const WorstCase: Story = {
  name: "Worst case",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {OWLET_WORST_CASE.map((seed, index) => <DemoTile key={index} seed={seed} width={width} footprint={footprint} />)}
    </div>
  ),
};

export const AllStates: Story = {
  name: "All states",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {SEEDS.map((seed) => <DemoTile key={seed} seed={seed} width={width} footprint={footprint} />)}
    </div>
  ),
};

export const Sizes: Story = {
  parameters: { layout: "padded", controls: { include: ["seed", "footprint"] } },
  render: ({ seed, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
      {(Object.entries(SIZES) as [keyof typeof SIZES, number][]).map(([label, width]) => (
        <figure key={label} style={{ margin: 0, display: "grid", gap: 8 }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>{label} · {width} px</figcaption>
          <DemoTile key={`${seed}-${footprint}`} seed={seed} width={width} footprint={footprint} />
        </figure>
      ))}
    </div>
  ),
};

export const Footprints: Story = {
  parameters: { layout: "padded", controls: { include: ["seed", "width"] } },
  render: ({ seed, width }) => (
    <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {(["compact", "standard", "featured"] as const).map((footprint) => <DemoTile key={footprint} seed={seed} footprint={footprint} />)}
    </div>
  ),
};

export const Compact: Story = {
  name: "Compact",
  parameters: { layout: "padded", controls: { include: ["width"] } },
  args: { width: 360 },
  render: ({ width }) => (
    <div data-compact-modes="" style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
      {[true, false].map((showControl) => (
        <figure key={String(showControl)} style={{ display: "grid", gap: 8, width, maxWidth: "100%", margin: 0 }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>
            {showControl ? "Reading button" : "Whole row"}
          </figcaption>
          {/* In a row, readings that stopped look the same with a low battery (OwletCard.test.tsx), so they are here once. */}
          {SEEDS.filter((seed) => seed !== "staleLowBattery").map((seed) => <DemoTile key={seed} seed={seed} footprint="compact" showControl={showControl} />)}
        </figure>
      ))}
    </div>
  ),
};

export const Details: Story = { name: "Details", args: { defaultOpen: true } };
export const DetailsAlerts: Story = { name: "Details, alerts", args: { seed: "critical", defaultOpen: true } };
export const DetailsBaseOff: Story = { name: "Details, base station off", args: { seed: "baseOff", defaultOpen: true } };
/** Unavailable: what the details still say when Home Assistant can't reach the entity. */
export const DetailsUnavailable: Story = { name: "Details, unavailable", args: { seed: "unavailable", defaultOpen: true } };

export const DetailsPhone: Story = {
  name: "Details, phone",
  args: { defaultOpen: true },
  parameters: { viewport: { defaultViewport: "mobile2" } },
};
