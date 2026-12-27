import type { Meta, StoryObj } from "@storybook/react";
import { DemoValveTile as DemoTile } from "./demo/DemoValveTile";
import { VALVE_WORST_CASE } from "@dashhaus/core/seeds/valve";

/** The worst case's gas valve, for the question at its widest. */
const LONG_GAS = VALVE_WORST_CASE.find(({ entity }) => entity.deviceClass === "gas")!;

const SIZES = { S: 174, M: 360, L: 464 } as const;
const SEEDS = ["open", "closed", "position", "opening", "closing", "reported", "closeOnly", "readOnly", "gas", "gasPosition", "gasOpening", "unknown", "assumed", "unavailable"] as const;

const meta = {
  title: "Orb/Cards/Valve",
  component: DemoTile,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "One valve (`valve.*`): a water shut-off, irrigation, or gas. It offers what the valve can do: a bar where its position can be set, " +
          "else Close and Open, with Stop on its way. One with nothing to press is a reading. Opening a gas valve asks first in the sheet; " +
          "closing or stopping any valve is one tap. Press and hold the orb, or tap the name, for today's history. Same sizes and heights as the other cards.",
      },
    },
  },
  argTypes: {
    seed: { control: "select", options: SEEDS, description: "Example entity" },
    width: { control: { type: "range", min: 160, max: 640, step: 2 }, description: "Container width in px" },
    footprint: { control: "inline-radio", options: ["compact", "standard", "featured"] },
    showControl: { control: "boolean", description: "Compact only: show the control in the row (off: the row opens details)" },
    defaultOpen: { control: "boolean", description: "Open the detail sheet on load" },
    defaultAction: { control: "inline-radio", options: ["open"], description: "With defaultOpen: open the sheet on this action's question (a gas valve)" },
  },
  args: { seed: "open", width: SIZES.M, footprint: "standard" },
  render: (args) => <DemoTile key={`${typeof args.seed === "string" ? args.seed : args.seed.entity.entityId}-${args.defaultOpen}-${args.defaultAction}`} {...args} />,
} satisfies Meta<typeof DemoTile>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A house's shut-off, open as it should be: a state, so it warns of nothing. */
export const Open: Story = {};
export const Closed: Story = { args: { seed: "closed" } };
/** An irrigation valve with a position: the bar sets it. */
export const Position: Story = { args: { seed: "position" } };
export const Opening: Story = { args: { seed: "opening" } };
/** On its way without a position: Stop takes the state's place between the two buttons. */
export const Closing: Story = { args: { seed: "closing" } };
/** It reports how far open it is, but can't be set there: a figure in words, never a bar. */
export const PositionReported: Story = { name: "Position, reported only", args: { seed: "reported" } };
/** A shut-off that only closes from here: Open lies flat. */
export const CloseOnly: Story = { name: "Close only", args: { seed: "closeOnly" } };
/** It declares nothing to press, so it is drawn as a reading: a bare icon, no buttons. */
export const ReadOnly: Story = { name: "Read-only", args: { seed: "readOnly" } };
/** Gas: opening it asks first, in the sheet; closing it is one press. */
export const GasValve: Story = { name: "Gas valve", args: { seed: "gas" } };
/** Gas with a position: its bar asks once let go anywhere but closed. */
export const GasPosition: Story = { name: "Gas valve, position", args: { seed: "gasPosition" } };
/** Gas on its way open with no stop: closing it is still there. */
export const GasOpening: Story = { name: "Gas valve, opening", args: { seed: "gasOpening" } };
/** Reachable, but it never said where it is: both ends act. */
export const Unknown: Story = { args: { seed: "unknown" } };
/** Closed as Home Assistant assumes, never hears, so Close acts as well as Open. */
export const AssumedState: Story = { name: "Assumed state", args: { seed: "assumed" } };
export const Unavailable: Story = { args: { seed: "unavailable" } };
/** Realistic worst-case data from the demo seeds (VALVE_WORST_CASE): long names, values at their limits. */
export const WorstCase: Story = {
  name: "Worst case",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {VALVE_WORST_CASE.map((seed, index) => <DemoTile key={index} seed={seed} width={width} footprint={footprint} />)}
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
    <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {SEEDS.map((seed) => <DemoTile key={seed} seed={seed} footprint="compact" />)}
      {SEEDS.map((seed) => <DemoTile key={`${seed}-bare`} seed={seed} footprint="compact" showControl={false} />)}
    </div>
  ),
};

export const Details: Story = { name: "Details", args: { seed: "position", defaultOpen: true } };
/** A gas valve's sheet with no question standing: its bar and its Open chip ask, its Closed chip doesn't. */
export const DetailsGas: Story = { name: "Details, gas valve", args: { seed: "gasPosition", defaultOpen: true } };
/** A tap on a closed gas valve opens the sheet on its question: the worst case's longest name. */
export const DetailsOpen: Story = { name: "Details, open", args: { seed: LONG_GAS, defaultOpen: true, defaultAction: "open" } };
/** A gas valve's bar let go between its ends: the bar shows where it would go and takes no press while it asks. */
export const DetailsSet: Story = { name: "Details, set position", args: { seed: "gasPosition", defaultOpen: true, defaultAction: { position: 70 } } };
/** Nothing to press in the sheet either: its state, since when, and today. */
export const DetailsReadOnly: Story = { name: "Details, read-only", args: { seed: "readOnly", defaultOpen: true } };
/** Unavailable: what the details still say when Home Assistant can't reach the entity. */
export const DetailsUnavailable: Story = { name: "Details, unavailable", args: { seed: "unavailable", defaultOpen: true } };
export const DetailsPhone: Story = {
  name: "Details, phone",
  args: { seed: "position", defaultOpen: true },
  parameters: { viewport: { defaultViewport: "mobile2" } },
};
