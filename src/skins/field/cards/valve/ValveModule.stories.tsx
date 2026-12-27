import { FootprintPair } from "../../stories/FootprintPair";
import type { Meta, StoryObj } from "@storybook/react";
import { ValveModule } from "./ValveModule";
import type { FieldFootprint } from "../../shared/ui";
import { VALVE_SEEDS, VALVE_WORST_CASE, useDemoValve } from "@dashhaus/core/seeds/valve";
import type { ValveSeed, ValveSeedName } from "@dashhaus/core/seeds/valve";
import type { ValveAsk } from "@dashhaus/core/entities/valve/types";

const SIZES = { S: 200, M: 340, L: 464 } as const;
const SEEDS = Object.keys(VALVE_SEEDS) as ValveSeedName[];
/** The worst case's gas valve, for the question at its widest. */
const LONG_GAS = VALVE_WORST_CASE.find(({ entity }) => entity.deviceClass === "gas")!;

function DemoValve({ seed, width, footprint, defaultOpen, defaultAction }: { seed: ValveSeed; width?: number; footprint?: FieldFootprint; defaultOpen?: boolean; defaultAction?: ValveAsk }) {
  const demo = useDemoValve(seed);
  return (
    <div style={{ width, maxWidth: "100%" }}>
      <ValveModule
        entity={demo.entity}
        history={demo.history}
        onOpenValve={demo.onOpenValve}
        onCloseValve={demo.onCloseValve}
        onStopValve={demo.onStopValve}
        onSetPosition={demo.onSetPosition}
        footprint={footprint}
        defaultOpen={defaultOpen}
        defaultAction={defaultAction}
      />
    </div>
  );
}

function StoryValve({ valve, ...props }: { valve: ValveSeedName; width?: number; footprint?: FieldFootprint; defaultOpen?: boolean }) {
  return <DemoValve seed={VALVE_SEEDS[valve]} {...props} />;
}

const meta = {
  title: "Field/Cards/Valve",
  component: StoryValve,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "One valve as a field module: a water shut-off, irrigation, gas. Press the key to open or close it, or to stop it on its way; its LED is lit while it's open. The screen leads with how open it is where the valve reports it, and the fader sets it where it can be set. One with nothing to press is a reading. Opening a gas valve asks first, on the panel's question; closing or stopping any valve is one press. Tap the name, or press and hold the key, for the detail panel. Standard modules are 160 px, compact rows 64 px.",
      },
    },
  },
  argTypes: {
    valve: { control: "select", options: SEEDS, description: "Example valve" },
    width: { control: { type: "range", min: 180, max: 640, step: 2 }, description: "Container width in px" },
    footprint: { control: "inline-radio", options: ["compact", "standard"], description: "Module height" },
    defaultOpen: { control: "boolean", description: "Open the detail panel on load" },
  },
  args: { valve: "open", width: SIZES.M, footprint: "standard" },
  render: (args) => <StoryValve key={`${args.valve}-${args.defaultOpen}`} {...args} />,
} satisfies Meta<typeof StoryValve>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A house's shut-off, open as it should be: OPEN, and it warns of nothing. */
export const Open: Story = {};
/** SHUT in the dim ink, the pictogram unlit. */
export const Closed: Story = { args: { valve: "closed" } };
/** An irrigation valve with a position: the pictogram lit to it, and the fader where it is. */
export const Position: Story = { args: { valve: "position" } };
/** On its way: the fader's legend says where it's going, and the key stops it. */
export const Opening: Story = { args: { valve: "opening" } };
/** No position, on its way: blank segments, since it's neither open nor shut, and the key says Stop. */
export const Closing: Story = { args: { valve: "closing" } };
/** It reports how far open it is, but can't be set there: a figure in the neutral ink, never a fader. */
export const PositionReported: Story = { name: "Position, reported only", args: { valve: "reported" } };
/** A shut-off that only closes from here. */
export const CloseOnly: Story = { name: "Close only", args: { valve: "closeOnly" } };
/** It declares nothing to press, so it is a reading: a glyph on a flat plate, beside today. */
export const ReadOnly: Story = { name: "Read-only", args: { valve: "readOnly" } };
/** Gas: opening it asks first, on the panel's question; closing it is one press. */
export const GasValve: Story = { name: "Gas valve", args: { valve: "gas" } };
/** Gas with a position: its fader asks once let go anywhere but closed. */
export const GasPosition: Story = { name: "Gas valve, position", args: { valve: "gasPosition" } };
/** Gas on its way open with no stop: the key closes it. */
export const GasOpening: Story = { name: "Gas valve, opening", args: { valve: "gasOpening" } };
/** Reachable, but it never said where it is: blank segments, and every key acts. */
export const Unknown: Story = { args: { valve: "unknown" } };
/** Closed as Home Assistant assumes, never hears, so the panel's Close acts too. */
export const AssumedState: Story = { name: "Assumed state", args: { valve: "assumed" } };
/** Blank segments on the screen, and when it was last seen. */
export const Unavailable: Story = { args: { valve: "unavailable" } };

/** Every slot at its widest: the worst-case seeds. */
export const WorstCase: Story = {
  name: "Worst case",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {VALVE_WORST_CASE.map((seed) => <DemoValve key={seed.entity.entityId} seed={seed} width={width} footprint={footprint} />)}
    </div>
  ),
};

/** Every example at one width. Heights match, whatever the state. */
export const AllStates: Story = {
  name: "All states",
  parameters: { layout: "padded", controls: { include: ["width", "footprint"] } },
  render: ({ width, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" }}>
      {SEEDS.map((name) => <StoryValve key={name} valve={name} width={width} footprint={footprint} />)}
    </div>
  ),
};

/** The same valve at S, M and L container widths. */
export const Sizes: Story = {
  parameters: { layout: "padded", controls: { include: ["valve", "footprint"] } },
  render: ({ valve, footprint }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
      {(Object.entries(SIZES) as [keyof typeof SIZES, number][]).map(([label, width]) => (
        <figure key={label} style={{ margin: 0, display: "grid", gap: 8 }}>
          <figcaption style={{ font: "600 11px var(--fd-sans)", letterSpacing: "0.06em", color: "var(--fd-ink-2)" }}>{label} · {width} PX</figcaption>
          <StoryValve key={valve} valve={valve} width={width} footprint={footprint} />
        </figure>
      ))}
    </div>
  ),
};

/** The same entity at both footprints, the 64 px row and the 160 px module, at one width. */
export const Footprints: Story = {
  parameters: { layout: "padded", controls: { include: ["valve", "width"] } },
  render: ({ valve, width }) => (
    <FootprintPair width={width}>{(footprint) => <StoryValve valve={valve} footprint={footprint} />}</FootprintPair>
  ),
};

/** Every example as a 64 px row, stacked as a phone's column would be. */
export const Compact: Story = {
  args: { footprint: "compact" },
  parameters: { layout: "padded", controls: { include: ["width"] } },
  render: ({ width }) => (
    <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>
      {SEEDS.map((name) => <StoryValve key={name} valve={name} footprint="compact" />)}
    </div>
  ),
};

/** The detail panel: the key and fader, quick positions, today. */
export const Details: Story = { args: { valve: "position", defaultOpen: true } };

/** A gas valve's panel with no question standing: its two ends, and the line that says what asks first. */
export const DetailsGas: Story = { name: "Details, gas valve", args: { valve: "gasPosition", defaultOpen: true } };

/** A press on a closed gas valve opens the panel on its question: the worst case's longest name. */
export const DetailsOpen: Story = {
  name: "Details, open",
  render: ({ width, footprint }) => <DemoValve seed={LONG_GAS} width={width} footprint={footprint} defaultAction="open" />,
};

/** A gas valve's fader let go between its ends: the panel asks to set it there, and the fader shows where it would go. */
export const DetailsSet: Story = {
  name: "Details, set position",
  render: ({ width, footprint }) => <DemoValve seed={VALVE_SEEDS.gasPosition} width={width} footprint={footprint} defaultAction={{ position: 70 }} />,
};

/** Nothing to press in the panel either: the screen, today, and its facts. */
export const DetailsReadOnly: Story = { name: "Details, read-only", args: { valve: "readOnly", defaultOpen: true } };

/** Unavailable: blank segments, and the unavailable hours dashed on the meter. */
export const DetailsUnavailable: Story = { name: "Details, unavailable", args: { valve: "unavailable", defaultOpen: true } };

/** On a phone the panel is a bottom sheet: drag its header down to close. */
export const DetailsPhone: Story = {
  name: "Details, phone",
  args: { valve: "position", defaultOpen: true },
  parameters: { viewport: { defaultViewport: "mobile2" } },
};
