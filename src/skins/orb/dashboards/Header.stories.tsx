import type { Meta, StoryObj } from "@storybook/react";
import { CameraIcon } from "../cards/camera/icons";
import { Header } from "./Header";
import type { HeaderParts } from "./Header";

/** Fixed so screenshots stay stable; the Live story runs the real clock. */
const NOW = new Date(2026, 9, 17, 11, 54);
const WITH_TIME: HeaderParts = { left: ["title", "subtitle"], right: ["time"] };
const WIDTHS = { Phone: 358, Tablet: 1148, "Wall panel": 1248 } as const;

const meta = {
  title: "Orb/Dashboards/Header",
  component: Header,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The top of a dashboard: its name, today's date under it, an optional clock and an optional shortcut, at the ends `parts` puts them. Not a card: type on the page surface, " +
          "sized from its own width. The clock ticks on the minute (and catches up when a sleeping tablet wakes), in tabular figures so nothing shifts.",
      },
    },
  },
  argTypes: {
    title: { control: "text" },
    subtitle: { control: "text", description: "Replaces the date" },
    parts: { control: "object", description: "What is drawn at each end: title, subtitle, time, shortcut (YAML `header`)" },
    hourCycle: { control: "inline-radio", options: [undefined, "h12", "h23"] },
    locale: { control: "select", options: [undefined, "en-CA", "en-US", "fr-CA", "de-DE"] },
    timeZone: { control: "text" },
  },
  args: { title: "Home", parts: WITH_TIME, now: NOW },
  render: (args) => <div style={{ width: 1148, maxWidth: "100%" }}><Header {...args} /></div>,
} satisfies Meta<typeof Header>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithTime: Story = { name: "With time" };
export const DateOnly: Story = { name: "Date only", args: { parts: { left: ["title", "subtitle"] } } };
export const TwelveHour: Story = { name: "12-hour", args: { hourCycle: "h12" } };
export const Subtitle: Story = { args: { title: "Living room", subtitle: "Comfortable · 21.4°", parts: { left: ["title", "subtitle"] } } };
export const Live: Story = { args: { now: undefined } };

/** Every arrangement keeps each end's parts in order, and the slack between the ends. A title and a subtitle listed together stack. A part left out leaves no gap. */
const ARRANGEMENTS: HeaderParts[] = [
  { left: ["title", "subtitle"], right: ["time", "shortcut"] },
  { left: ["time"], right: ["shortcut"] },
  { left: ["time", "title", "subtitle"], right: ["shortcut"] },
  { left: ["title", "subtitle", "time"], right: ["shortcut"] },
  { left: ["shortcut"], right: ["title", "subtitle"] },
  { left: ["shortcut", "title", "subtitle"], right: ["time"] },
  { left: ["time", "title"], right: ["shortcut"] },
  { left: ["title"], right: ["subtitle"] },
  { left: ["title"], right: ["subtitle", "shortcut"] },
  { left: ["subtitle"], right: ["time"] },
  { left: ["time", "subtitle"], right: ["shortcut"] },
  { left: ["subtitle", "title"], right: ["time"] },
  { right: ["time"] },
];
/** A long name in the arrangements that leave it the least room. */
const TIGHTEST: HeaderParts[] = [
  { left: ["time", "title", "subtitle"], right: ["shortcut"] },
  { left: ["shortcut"], right: ["time", "title", "subtitle"] },
  { left: ["title"], right: ["subtitle", "shortcut"] },
  { left: ["title"], right: ["subtitle", "time", "shortcut"] },
];
const SHORTCUT = { label: "Nursery camera", icon: <CameraIcon state="idle" />, onOpen: () => undefined };

export const Parts: Story = {
  parameters: { controls: { include: ["title", "subtitle", "hourCycle", "locale"] } },
  args: { shortcut: SHORTCUT },
  render: (args) => (
    <div style={{ display: "grid", gap: 28 }}>
      {[WIDTHS.Phone, WIDTHS.Tablet].map((w) => (
        <div key={w} style={{ display: "grid", gap: 22, width: w, maxWidth: "100%" }}>
          {ARRANGEMENTS.map((parts, i) => <Header key={i} {...args} parts={parts} />)}
          {TIGHTEST.map((parts, i) => <Header key={i} {...args} parts={parts} title="Résidence secondaire, Sainte-Anne-des-Plaines" hourCycle="h12" now={new Date(2026, 8, 30, 12, 59)} />)}
          <Header {...args} parts={{ left: ["title"], right: ["subtitle", "shortcut"] }} subtitle="Everyone home, the front door unlocked and two windows open upstairs" />
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  parameters: { controls: { include: ["title", "parts", "hourCycle", "locale"] } },
  render: (args) => (
    <div style={{ display: "grid", gap: 28 }}>
      {Object.entries(WIDTHS).map(([label, w]) => (
        <figure key={label} style={{ margin: 0, display: "grid", gap: 10, width: w, maxWidth: "100%" }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>{label} · {w} px</figcaption>
          <Header {...args} />
        </figure>
      ))}
    </div>
  ),
};

/** Realistic hard cases: a long name, a long localised date, AM/PM, a time zone that isn't the device's. */
export const WorstCase: Story = {
  name: "Worst case",
  render: () => (
    <div style={{ display: "grid", gap: 28 }}>
      {[358, 1148].map((w) => (
        <div key={w} style={{ display: "grid", gap: 22, width: w, maxWidth: "100%" }}>
          <Header title="Résidence secondaire, Sainte-Anne-des-Plaines" parts={WITH_TIME} hourCycle="h12" now={new Date(2026, 8, 30, 12, 59)} />
          <Header title="Wohnzimmer" locale="de-DE" parts={WITH_TIME} now={new Date(2026, 8, 30, 9, 5)} />
          <Header title="Chalet" locale="fr-CA" parts={WITH_TIME} timeZone="America/Vancouver" now={new Date(2026, 9, 17, 23, 54)} />
          <Header title="Jo" parts={WITH_TIME} now={NOW} />
        </div>
      ))}
    </div>
  ),
};
