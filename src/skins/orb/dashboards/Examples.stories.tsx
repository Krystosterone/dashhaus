import type { Meta, StoryObj } from "@storybook/react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { DashboardPage, Section, Columns, CardGrid, Cell } from "./layout";
import { NavBar } from "./NavBar";
import { useScrollSpy } from "@dashhaus/core/hooks";
import { DemoLightTile as Light } from "../cards/light/demo/DemoLightTile";
import { DemoClimateTile as Climate } from "../cards/climate/demo/DemoClimateTile";
import { DemoSensorTile as Sensor } from "../cards/sensor/demo/DemoSensorTile";
import { DemoWeatherTile as Weather } from "../cards/weather/demo/DemoWeatherTile";
import { DemoCoverTile as Cover } from "../cards/cover/demo/DemoCoverTile";
import { DemoAlarmTile as Alarm } from "../cards/alarm/demo/DemoAlarmTile";
import { DemoOwletTile as Owlet } from "../cards/owlet/demo/DemoOwletTile";
import { DemoLockTile as Lock } from "../cards/lock/demo/DemoLockTile";
import { DemoFanTile as Fan } from "../cards/fan/demo/DemoFanTile";
import { DemoHumidifierTile as Humidifier } from "../cards/humidifier/demo/DemoHumidifierTile";
import { DemoToggleTile as Toggle } from "../cards/toggle/demo/DemoToggleTile";
import { DemoSoundTile as Sound } from "../cards/sound/demo/DemoSoundTile";
import { CameraSheet } from "../cards/camera/CameraCard";
import { CameraIcon } from "../cards/camera/icons";
import { CAMERA_SEEDS } from "@dashhaus/core/seeds/camera";
import { DemoBundle as Bundle } from "../bundles/demo/DemoBundle";

/*
 * Examples of composing a dashboard, one per device. They show the composition rules (spec/orb.md → Dashboards), not
 * every card: a card earns a place here by showing something about a page, and each one's own stories show the rest.
 */

/** A device-sized frame so each dashboard is seen at its real width. The content scrolls inside. */
function Device({ label, width, height, children }: { label: string; width: number; height: number; children: ReactNode }) {
  return (
    <figure style={{ margin: "24px auto", width, maxWidth: "100%", display: "grid", gap: 8 }}>
      <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)", paddingInline: 8 }}>{label} · {width} × {height}</figcaption>
      <div style={{ height, overflowY: "auto", borderRadius: 36, boxShadow: "inset 0 0 0 1px var(--line), var(--shadow)" }}>{children}</div>
    </figure>
  );
}

/** The example time, fixed so screenshots stay stable. */
const NOW = new Date(2026, 9, 17, 11, 54);

const meta = {
  title: "Orb/Dashboards/Examples",
  parameters: {
    layout: "fullscreen",
    docs: { description: { component: "Examples of composing a dashboard per device. Not a template, and not every card: each shows a way to order a page for a glance. Example data; the time is fixed at 11:54." } },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const PHONE_SECTIONS = [["quick", "Quick actions"], ["status", "Home status"], ["nursery", "Nursery"], ["air", "Air"]] as const;

/** The phone starts with frequent controls and a compact house check. The nursery follows, then the weather
    beside the rooms' readings. Each destination has a place in the bottom nav. */
function PhoneDashboard() {
  const page = useRef<HTMLDivElement>(null);
  const [reading, jump] = useScrollSpy(page);
  const nav = <NavBar items={PHONE_SECTIONS.map(([id, label]) => ({ key: id, label, kind: "section", current: reading === id, onSelect: () => jump(id) }))} />;
  return (
    <Device label="Phone" width={390} height={844}>
      <DashboardPage title="Home" now={NOW} pageRef={page} nav={nav} style={{ gap: 22 }}>
        <Section id="quick" title="Quick actions" columns={2}>
          <Cell span={2}><Light light="dimmable" /></Cell>
          <Lock seed="locked" />
          <Fan seed="ceiling" />
        </Section>
        <Section id="status" title="Home status">
          <Alarm alarm="ring" readOnly footprint="compact" />
          <Climate unit="heating" footprint="compact" />
          <Cover cover="garage" footprint="compact" />
          <Cover cover="gate" footprint="compact" />
          <Light light="onOff" footprint="compact" />
        </Section>
        <Section id="nursery" title="Nursery">
          <Owlet seed="deep" />
          <Bundle bundle="nursery" />
          <Humidifier seed="on" name="Humidifier" area="Nursery" footprint="compact" />
        </Section>
        <Section id="air" title="Air" columns={2}>
          <Cell span={2}><Weather weather="partly" /></Cell>
          <Sensor sensor="living" />
          <Sensor sensor="bedroom" />
          <Sensor sensor="bathroom" />
          <Sensor sensor="basement" />
        </Section>
      </DashboardPage>
    </Device>
  );
}

export const Phone: Story = { render: () => <PhoneDashboard /> };

/** A single room. The monitor comes first, then two groups of compact rows. */
function NurseryDashboard() {
  const [open, setOpen] = useState(false);
  const camera = CAMERA_SEEDS.recording.entity;
  return (
    <Device label="Nursery" width={390} height={844}>
      <DashboardPage
        title="Nursery" subtitle="" now={NOW} style={{ gap: 8 }}
        shortcut={{ label: "Nursery camera", icon: <CameraIcon state={camera.state} />, onOpen: () => setOpen(true) }}
      >
        <Owlet seed="deep" footprint="featured" />
        <Section title="Bedtime" area="Nursery" gap={2}>
          <Toggle mode="sleeping" footprint="compact" />
          <Toggle mode="dnd" footprint="compact" />
          <Sound seed="on" footprint="compact" />
          <Light light="nightSwitch" footprint="compact" />
        </Section>
        <Section title="Room climate" gap={2}>
          <Sensor sensor="nursery" footprint="compact" />
          <Climate unit="secondFloor" footprint="compact" />
          <Climate unit="nurseryOffline" footprint="compact" />
        </Section>
      </DashboardPage>
      <CameraSheet entity={camera} open={open} onClose={() => setOpen(false)} />
    </Device>
  );
}

export const Nursery: Story = { name: "Phone, nursery", render: () => <NurseryDashboard /> };

/** Two aligned columns fit the whole dashboard on screen, so there is no section nav. */
function TabletDashboard() {
  return (
    <Device label="Tablet, landscape" width={1180} height={820}>
      <DashboardPage title="Home" now={NOW} parts={{ left: ["title", "subtitle"], right: ["time"] }} style={{ paddingTop: 24, gap: 22 }}>
        <Section title="Quick actions" columns={2} gap={20}>
          <Light light="dimmable" footprint="featured" />
          <Bundle bundle="nursery" />
        </Section>
        <Columns columns={2}>
          <Section title="Home status">
            <Lock seed="locked" footprint="compact" />
            <Alarm alarm="ring" readOnly footprint="compact" />
            <Cover cover="garage" footprint="compact" />
            <Cover cover="gate" footprint="compact" />
            <Climate unit="heating" footprint="compact" />
          </Section>
          <Section title="Nursery">
            <Owlet seed="deep" />
            <Bundle bundle="sleep" />
            <Sensor sensor="nursery" name="Room climate" />
          </Section>
        </Columns>
      </DashboardPage>
    </Device>
  );
}

export const Tablet: Story = { render: () => <TabletDashboard /> };

/** Wall panel, landscape: one column per place, ordered actions, status, then glance. */
export const WallPanel: Story = {
  name: "Wall panel",
  render: () => (
    <Device label="Wall panel" width={1280} height={800}>
      <DashboardPage title="Home" now={NOW} parts={{ left: ["title", "subtitle"], right: ["time"] }} viewing="far" style={{ paddingTop: 24, gap: 26 }}>
        <Columns columns={3} gap={16}>
          <Section title="Living room">
            <Light light="dimmable" footprint="featured" />
            <Climate unit="heating" footprint="compact" />
            <Fan seed="ceiling" footprint="compact" />
            <Cover cover="curtains" footprint="compact" />
            <Sensor sensor="living" name="Air" />
          </Section>
          <Section title="Nursery">
            <Bundle bundle="nursery" />
            <Bundle bundle="sleep" />
            <Climate unit="nurseryDyson" footprint="compact" />
            <Humidifier seed="on" name="Humidifier" area="Nursery" footprint="compact" />
            <Owlet seed="deep" />
          </Section>
          <Section title="House">
            <Alarm alarm="ring" readOnly footprint="compact" />
            <Lock seed="locked" footprint="compact" />
            <Cover cover="garage" footprint="compact" />
            <Cover cover="gate" footprint="compact" />
            <Light light="onOff" footprint="compact" />
            <Light light="garden" footprint="compact" />
            <Toggle mode="away" footprint="compact" />
            <Weather weather="rain" />
          </Section>
        </Columns>
      </DashboardPage>
    </Device>
  ),
};

/** One ungrouped grid keeps the same priority order while mixing all three footprints and two bundle forms. */
export const PhoneUngrouped: Story = {
  name: "Phone, ungrouped footprints",
  render: () => (
    <Device label="Phone" width={390} height={844}>
      <DashboardPage title="Mixed dashboard" subtitle="No sections or groups" now={NOW}>
        <CardGrid columns={2}>
          <Cell span={2}><Light light="dimmable" footprint="featured" /></Cell>
          <Bundle bundle="sleep" />
          <Bundle bundle="nursery" />
          <Climate unit="heating" footprint="compact" />
          <Lock seed="locked" footprint="compact" />
          <Cover cover="garage" footprint="compact" />
          <Sensor sensor="living" name="Air" />
          <Weather weather="partly" />
        </CardGrid>
      </DashboardPage>
    </Device>
  ),
};
