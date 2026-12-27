import type { Meta, StoryObj } from "@storybook/react";
import type { ReactNode } from "react";
import { DemoLightTile as Light } from "../cards/light/demo/DemoLightTile";
import { DemoClimateTile as Climate } from "../cards/climate/demo/DemoClimateTile";
import { DemoSensorTile as Sensor } from "../cards/sensor/demo/DemoSensorTile";
import { DemoWeatherTile as Weather } from "../cards/weather/demo/DemoWeatherTile";
import { DemoToggleTile as Toggle } from "../cards/toggle/demo/DemoToggleTile";
import { DemoCoverTile as Cover } from "../cards/cover/demo/DemoCoverTile";
import { DemoAlarmTile as Alarm } from "../cards/alarm/demo/DemoAlarmTile";
import { DemoLockTile as Lock } from "../cards/lock/demo/DemoLockTile";
import { DemoOwletTile as Owlet } from "../cards/owlet/demo/DemoOwletTile";
import { DemoBinarySensorTile as BinarySensor } from "../cards/binarySensor/demo/DemoBinarySensorTile";
import { DemoCameraTile as Camera } from "../cards/camera/demo/DemoCameraTile";
import { DemoNumericTile as Numeric } from "../cards/numeric/demo/DemoNumericTile";
import { DemoCalendarTile as Calendar } from "../cards/calendar/demo/DemoCalendarTile";
import { DemoSunTile as Sun } from "../cards/sun/demo/DemoSunTile";
import { DemoGuestWifiTile as GuestWifi } from "../cards/guestWifi/demo/DemoGuestWifiTile";
import { DemoFanTile as Fan } from "../cards/fan/demo/DemoFanTile";
import { DemoHumidifierTile as Humidifier } from "../cards/humidifier/demo/DemoHumidifierTile";
import { DemoDysonTile as Dyson } from "../cards/dyson/demo/DemoDysonTile";
import { DemoSoundTile as Sound } from "../cards/sound/demo/DemoSoundTile";
import { DemoMediaPlayerTile as MediaPlayer } from "../cards/mediaPlayer/demo/DemoMediaPlayerTile";
import { DemoVacuumTile as Vacuum } from "../cards/vacuum/demo/DemoVacuumTile";
import { DemoValveTile as Valve } from "../cards/valve/demo/DemoValveTile";
// new-card: compact imports

/** Every card's compact row, with its control and without. */
function Rows({ showControl, width }: { showControl: boolean; width: number }) {
  const rows: ReactNode[] = [
    <Light key="l1" light="dimmable" footprint="compact" showControl={showControl} />,
    <Light key="l2" light="dimmableOff" footprint="compact" showControl={showControl} />,
    <Light key="l3" light="onOff" footprint="compact" showControl={showControl} />,
    <Climate key="c1" unit="heating" footprint="compact" showControl={showControl} />,
    <Climate key="c2" unit="range" footprint="compact" showControl={showControl} />,
    <Cover key="v1" cover="curtains" footprint="compact" showControl={showControl} />,
    <Cover key="v2" cover="garage" footprint="compact" showControl={showControl} />,
    <Toggle key="t1" mode="dnd" footprint="compact" showControl={showControl} />,
    <Toggle key="t2" mode="quiet" footprint="compact" showControl={showControl} />,
    <Alarm key="a1" alarm="away" footprint="compact" showControl={showControl} />,
    <Alarm key="a2" alarm="triggered" footprint="compact" showControl={showControl} />,
    <Lock key="k1" seed="locked" footprint="compact" showControl={showControl} />,
    <Lock key="k2" seed="jammed" footprint="compact" showControl={showControl} />,
    <Sensor key="s1" sensor="living" footprint="compact" showControl={showControl} />,
    <Weather key="h1" weather="partly" footprint="compact" showControl={showControl} />,
    <Light key="l4" light="unavailable" footprint="compact" showControl={showControl} />,
    <Owlet key="owlet-alarm" seed="lowOxygen" footprint="compact" showControl={showControl} />,
    <BinarySensor key="binarySensor-smoke" seed="smoke" footprint="compact" showControl={showControl} />,
    <Owlet key="owlet-stale" seed="stale" footprint="compact" showControl={showControl} />,
    <Owlet key="owlet-baseOff" seed="baseOff" footprint="compact" showControl={showControl} />,
    <BinarySensor key="binarySensor-leak" seed="leak" footprint="compact" showControl={showControl} />,
    <Camera key="camera-idle" seed="idle" footprint="compact" showControl={showControl} />,
    <Numeric key="numeric-co2" seed="co2" footprint="compact" showControl={showControl} />,
    <Calendar key="calendar-normal" seed="normal" footprint="compact" showControl={showControl} />,
    <Sun key="sun-normal" seed="normal" footprint="compact" showControl={showControl} />,
    <GuestWifi key="guestWifi-ready" seed="ready" footprint="compact" showControl={showControl} />,
    <Fan key="fan-on" seed="on" footprint="compact" showControl={showControl} />,
    <Humidifier key="humidifier-on" seed="on" footprint="compact" showControl={showControl} />,
    <Dyson key="dyson-on" seed="on" footprint="compact" showControl={showControl} />,
    <Sound key="sound-on" seed="on" footprint="compact" showControl={showControl} />,
    <MediaPlayer key="mediaPlayer-playing" seed="playing" footprint="compact" showControl={showControl} />,
    <Vacuum key="vacuum-cleaning" seed="cleaning" footprint="compact" showControl={showControl} />,
    <Valve key="valve" seed="open" footprint="compact" showControl={showControl} />,
    // new-card: compact rows
  ];
  return <div style={{ display: "grid", gap: 8, width, maxWidth: "100%" }}>{rows}</div>;
}

function Compare({ width }: { width: number }) {
  return (
    <div data-compact-modes="" style={{ display: "flex", flexWrap: "wrap", gap: 32, alignItems: "flex-start" }}>
      {[true, false].map((c) => (
        <figure key={String(c)} style={{ margin: 0, display: "grid", gap: 10 }}>
          <figcaption style={{ font: "500 13px var(--font)", color: "var(--ink-2)" }}>{c ? "showControl (default)" : "showControl={false}"}</figcaption>
          <Rows showControl={c} width={width} />
        </figure>
      ))}
    </div>
  );
}

const meta = {
  title: "Orb/Foundations/Compact rows",
  component: Compare,
  parameters: {
    layout: "padded",
    docs: { description: { component: "Every 60px compact card can hide its control (showControl={false}): the value replaces it and the row opens details. Readings keep their layout in both modes. All card types keep the same anatomy and rhythm." } },
  },
  argTypes: { width: { control: { type: "range", min: 240, max: 560, step: 2 } } },
  args: { width: 380 },
} satisfies Meta<typeof Compare>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAndWithout: Story = { name: "With and without the control" };
