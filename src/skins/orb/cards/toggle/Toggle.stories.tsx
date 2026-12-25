import type { Meta, StoryObj } from "@storybook/react";
import { DemoToggleTile as DemoTile } from "./demo/DemoToggleTile";
import { TOGGLE_WORST_CASE } from "@dashhaus/core/seeds/toggle";

const SIZES = { S: 174, M: 360, L: 464 } as const;
const MODES = ["dnd", "quiet", "guest", "away", "unknown", "assumed", "unavailable"] as const;

const meta = {
  title: "Orb/Cards/Toggle",
  component: DemoTile,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A mode you switch on and off: Do Not Disturb, Quiet, Guest, Away. One input_boolean or switch. Tap the orb or the pill to switch it; " +
          "the active pill takes a tint. Compact rows use a switch and show the end time under the name. Press and hold the orb, or tap the name, " +
          "to turn it on for a while (30 min, 1 hour, until morning, until off). Same sizes and heights as the other cards.",
      },
    },
  },
  argTypes: {
    mode: { control: "select", options: MODES, description: "Example mode" },
    width: { control: { type: "range", min: 160, max: 640, step: 2 }, description: "Container width in px" },
    footprint: { control: "inline-radio", options: ["compact", "standard", "featured"] },
    showControl: { control: "boolean", description: "Compact only: show the control in the row (off: the row opens details)" },
    defaultOpen: { control: "boolean", description: "Open the detail sheet on load" },
  },
  args: { mode: "dnd", width: SIZES.M, footprint: "standard" },
  render: (args) => <DemoTile key={`${args.mode}-${args.defaultOpen}`} {...args} />,
} satisfies Meta<typeof DemoTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DoNotDisturb: Story = { name: "Do Not Disturb, on for an hour" };
export const QuietOff: Story = { name: "Quiet mode, off", args: { mode: "quiet" } };
export const GuestOn: Story = { name: "Guest mode, on until turned off", args: { mode: "guest" } };
/** A template switch before its first command: it says Unknown, never Off, and the orb turns it on. */
export const Unknown: Story = { args: { mode: "unknown" } };
/** An RF plug Home Assistant never hears back from: drawn as it is assumed to be, with on and off apart in the sheet. */
export const AssumedState: Story = { name: "Assumed state", args: { mode: "assumed" } };
export const Unavailable: Story = { args: { mode: "unavailable" } };
/** Realistic worst-case data from the demo seeds (TOGGLE_WORST_CASE): long and compound names, missing areas, values at their limits. */
export const WorstCase: Story = {
  name: "Worst case",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {TOGGLE_WORST_CASE.map((seed, index) => <DemoTile key={index} mode={seed} width={width} footprint={footprint} />)}
    </div>
  ),
};

export const AllStates: Story = {
  name: "All states",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {MODES.map((mode) => <DemoTile key={mode} mode={mode} width={width} footprint={footprint} />)}
    </div>
  ),
};

export const Sizes: Story = {
  parameters: { layout: "padded", controls: { include: ["mode", "footprint"] } },
  render: ({ mode, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
      {(Object.entries(SIZES) as [keyof typeof SIZES, number][]).map(([label, width]) => (
        <figure key={label} style={{ margin: 0, display: "grid", gap: 8 }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>{label} · {width} px</figcaption>
          <DemoTile key={`${mode}-${footprint}`} mode={mode} width={width} footprint={footprint} />
        </figure>
      ))}
    </div>
  ),
};

/** The same entity at every footprint, compact, standard and featured, at one width. */
export const Footprints: Story = {
  parameters: { layout: "padded", controls: { include: ["mode", "width"] } },
  render: ({ mode, width }) => (
    <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {(["compact", "standard", "featured"] as const).map((footprint) => <DemoTile key={footprint} mode={mode} footprint={footprint} />)}
    </div>
  ),
};

export const Compact: Story = {
  name: "Compact",
  parameters: { layout: "padded", controls: { include: ["width"] } },
  args: { width: 360 },
  render: ({ width }) => (
    <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {MODES.map((mode) => <DemoTile key={mode} mode={mode} footprint="compact" />)}
    </div>
  ),
};

/** Compact cards keep the shared row anatomy even when arranged as a mode grid. */
export const CompactGrid: Story = {
  name: "Compact, grid",
  parameters: { layout: "padded", controls: { include: [] } },
  render: () => (
    <div style={{ display: "grid", gap: 28 }}>
      {[{ cols: 2, w: 358, label: "Phone, 2 across" }, { cols: 4, w: 760, label: "Tablet, 4 across" }].map(({ cols, w, label }) => (
        <figure key={cols} style={{ margin: 0, display: "grid", gap: 8, width: w, maxWidth: "100%" }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>{label}</figcaption>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8 }}>
            {MODES.map((mode) => <DemoTile key={mode} mode={mode} footprint="compact" />)}
          </div>
        </figure>
      ))}
    </div>
  ),
};

export const Details: Story = { name: "Details", args: { defaultOpen: true } };
/** Its state assumed: Turn Off and On, either of which is sent whatever it shows, since what it shows may be wrong. */
export const DetailsAssumedState: Story = { name: "Details, assumed state", args: { mode: "assumed", defaultOpen: true } };
/** Unavailable: what the details still say when Home Assistant can't reach the entity. */
export const DetailsUnavailable: Story = { name: "Details, unavailable", args: { mode: "unavailable", defaultOpen: true } };
export const DetailsPhone: Story = {
  name: "Details, phone",
  args: { defaultOpen: true },
  parameters: { viewport: { defaultViewport: "mobile2" } },
};
