import type { Meta, StoryObj } from "@storybook/react";
import type { CSSProperties, ReactNode } from "react";
import { DemoClimateTile as Climate } from "../cards/climate/demo/DemoClimateTile";
import { DemoLightTile as Light } from "../cards/light/demo/DemoLightTile";
import { DemoLockTile as Lock } from "../cards/lock/demo/DemoLockTile";
import { DemoMediaPlayerTile as MediaPlayer } from "../cards/mediaPlayer/demo/DemoMediaPlayerTile";
import { CARD_COLORS } from "../shared/palette";
import type { CardColor } from "../shared/palette";
import { CardColorContext } from "../shared/ui";

const meta = {
  title: "Orb/Foundations/Palette",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "One UI language for every card: shape says what you can do, fill says state, a dashed outline says unavailable. " +
          "Change the accent with --brand-c / --brand-h in tokens.css, or try the Accent toolbar.",
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const pill: CSSProperties = { height: 44, borderRadius: 99, display: "grid", placeItems: "center", fontSize: 14, fontWeight: 600 };
function Role({ title, rule, children }: { title: string; rule: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "180px minmax(0, 1fr)", gap: 16, alignItems: "center", padding: "14px 0", borderTop: "1px solid var(--line)" }}>
      <div>{children}</div>
      <div style={{ display: "grid", gap: 2 }}>
        <b style={{ fontSize: 15, fontWeight: 600 }}>{title}</b>
        <span style={{ fontSize: 13.5, color: "var(--ink-2)" }}>{rule}</span>
      </div>
    </div>
  );
}

export const Roles: Story = {
  render: () => (
    <div style={{ maxWidth: 720, fontFamily: "var(--font)", color: "var(--ink)" }}>
      <Role title="Button: tap it" rule="Raised. Orbs, toggle pills, stepper and open/close buttons, chips, keys. Off is this surface, nothing more.">
        <div style={{ ...pill, background: "var(--btn)", boxShadow: "var(--btn-shadow)" }}>Off</div>
      </Role>
      <Role title="Groove: slide or set along it" rule="Recessed. Brightness, curtains and shades, the heat/cool range, the alarm's mode switch.">
        <div style={{ ...pill, justifyItems: "start", paddingLeft: 16, background: "var(--groove)", boxShadow: "var(--groove-shadow)", color: "var(--ink-2)" }}>Off</div>
      </Role>
      <Role title="Readout: look at it" rule="No container. Sensor readings, today's temperatures, a view-only alarm. Nothing that can't be pressed looks pressable.">
        <div style={{ ...pill, justifyItems: "start", fontSize: 20, fontWeight: 700 }}>21.4°</div>
      </Role>
      <Role title="Accent: choices and time" rule="The accent marks the selected mode, navigation and the current hour.">
        <div style={{ ...pill, background: "oklch(var(--accent-l) var(--brand-c) var(--brand-h))", color: "var(--on-accent)" }}>Selected</div>
      </Role>
      <Role title="Active controls: the accent, deeper" rule="Every active button, level and glow, whatever the device. A card's color swaps in one of these: sky, sage, yellow, orange, pink or lilac.">
        <div style={{ display: "flex", gap: 6 }}>
          {CARD_COLORS.map((color) => (
            <span key={color} title={color} className="hd" data-color={color} style={{ display: "block", background: "var(--tone)", borderRadius: "50%", width: 24, height: 24, padding: 0 }} />
          ))}
        </div>
      </Role>
      <Role title="Heat: always orange" rule="A thermostat or fan heater that is heating. Blue would say it is cooling, so neither the accent nor the card's color changes it.">
        <span style={{ display: "block", background: "var(--tone-heat)", borderRadius: "50%", width: 24, height: 24 }} />
      </Role>
      <Role title="Dashed: unavailable" rule="The orb has a dashed outline. Muted text explains why the control is unavailable.">
        <div style={{ ...pill, width: 48, outline: "1.5px dashed var(--ink-3)", outlineOffset: -1.5, color: "var(--ink-3)" }}>—</div>
      </Role>
      <Role title="Inverse: the urgent action" rule="Stop, Disarm, Cancel, Enter. A button to press, never a state.">
        <div style={{ ...pill, width: 96, background: "var(--inv-bg)", color: "var(--inv-fg)" }}>Stop</div>
      </Role>
      <Role title="Warning: coral" rule="Low battery, a door left open, poor air, strong gusts. Alarms can fill the whole pill.">
        <span style={{ color: "var(--warn)", fontWeight: 600, fontSize: 15 }}>Battery 8%</span>
      </Role>
    </div>
  ),
};

/** The same four cards in one colour: the dashboard's accent, or the card's own `color`. */
function Family({ color }: { color?: CardColor }) {
  return (
    <section style={{ display: "grid", gap: 8, alignContent: "start" }}>
      <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{color ? `color: ${color}` : "The accent"}</h2>
      <CardColorContext.Provider value={color}>
        <Light light="dimmable" />
        <MediaPlayer seed="playing" />
        <Lock seed="locked" footprint="compact" />
        <Climate unit="heating" />
      </CardColorContext.Provider>
    </section>
  );
}

/** A card's own colour, on a light, a player and a lock. The thermostat is heating, so it stays orange in every one. */
export const CardColours: Story = {
  name: "Card colours",
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 24, fontFamily: "var(--font)", color: "var(--ink)" }}>
      <Family />
      {CARD_COLORS.map((color) => <Family key={color} color={color} />)}
    </div>
  ),
};
