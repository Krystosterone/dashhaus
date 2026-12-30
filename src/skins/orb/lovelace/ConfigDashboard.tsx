import { createContext, useContext, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import { DashboardPage } from "../dashboards/layout";
import { HeaderShortcut } from "../dashboards/Header";
import { NavBar } from "../dashboards/NavBar";
import { MAIN_PAGE, resolveNav, sectionAnchors, useRowLayout, useSensorCard } from "@dashhaus/core/lovelace";
import type { PanelInfo } from "@dashhaus/core/lovelace";
import { useDashboardNav } from "@dashhaus/core/lovelace";
import { WALL_COLUMNS } from "./auto";
import { columnAreas, wallFootprint } from "@dashhaus/core/lovelace/layout";
import type { TrackPolicy } from "@dashhaus/core/lovelace/layout";
import { JoinedBundle, LeadBundle, TitledBundle, joinedUnits } from "../bundles/Bundle";
import { AreaHeading, CardColorContext, CardHeadingLevelContext, sameArea } from "../shared/ui";
import type { CardFootprint } from "../shared/ui";
import { HaLockTile } from "../ha/HaLockTile";
import { HaFanTile } from "../ha/HaFanTile";
import { HaGuestWifiTile } from "../ha/HaGuestWifiTile";
import { HaBinarySensorTile } from "../ha/HaBinarySensorTile";
import { HaCameraTile } from "../ha/HaCameraTile";
import { CameraSheet } from "../cards/camera/CameraCard";
import { CameraIcon } from "../cards/camera/icons";
import { cameraWord, openStillWord } from "@dashhaus/core/entities/camera/words";
import { HaMediaPlayerTile } from "../ha/HaMediaPlayerTile";
import { HaNumericTile } from "../ha/HaNumericTile";
import { HaVacuumTile } from "../ha/HaVacuumTile";
import { HaCalendarTile } from "../ha/HaCalendarTile";
import { HaSunTile } from "../ha/HaSunTile";
import { HaDysonTile } from "../ha/HaDysonTile";
import { HaValveTile } from "../ha/HaValveTile";
// new-card: tile imports
import { HaLightTile } from "../ha/HaLightTile";
import { HaClimateTile } from "../ha/HaClimateTile";
import { HaSensorTile } from "../ha/HaSensorTile";
import { HaWeatherTile } from "../ha/HaWeatherTile";
import { HaCoverTile } from "../ha/HaCoverTile";
import { HaToggleTile } from "../ha/HaToggleTile";
import { HaAlarmTile } from "../ha/HaAlarmTile";
import { HaOwletTile } from "../ha/HaOwletTile";
import { HaHumidifierTile } from "../ha/HaHumidifierTile";
import { HaSoundTile } from "../ha/HaSoundTile";
import { renderCard } from "@dashhaus/core/lovelace/schema";
import { useHaCamera, useHaMoreInfo, useHaRegistry, useHaSelector } from "@dashhaus/core";
import type { CardRenderers } from "@dashhaus/core/lovelace/schema";
import type { CardConfig, DashboardConfig, ItemConfig, Kind, RowLayoutConfig, ShortcutConfig } from "./config";
import { ActionStatus } from "./ActionStatus";

/**
 * The dashboard's picture and motion settings (YAML `stills` and `quiet`): every camera card on it follows both, and
 * every media player follows `quiet`, drawing no progress line or clock.
 */
const Stills = createContext({ stills: true, quiet: false });

/** A configured camera: its own `still` and `refresh`, under the dashboard's `stills` and `quiet`. */
function ConfiguredCamera({ card }: { card: Extract<CardConfig, { kind: "camera" }> }) {
  const { stills, quiet } = useContext(Stills);
  return <HaCameraTile entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} area={card.area} still={stills && card.still !== false} refresh={card.refresh} paused={quiet} />;
}

/**
 * A page's `shortcut`: the header button to a camera's live stream (Home Assistant's more-info), or to the camera's
 * details where the host has no such dialog. The button draws no still; the details follow the dashboard's `stills` and
 * `quiet`. It says what it shows, then what a press opens, as a camera's still does.
 */
function CameraShortcut({ shortcut }: { shortcut: ShortcutConfig }) {
  const { stills, quiet } = useContext(Stills);
  const [open, setOpen] = useState(false);
  const { entity } = useHaCamera(shortcut.entity, { name: shortcut.name, still: stills });
  const openLive = useHaMoreInfo(shortcut.entity);
  const unavailable = entity.state === "unavailable";
  return (
    <>
      <HeaderShortcut
        label={`${entity.name}: ${cameraWord(entity)}. ${openStillWord(!!openLive && !unavailable)}`}
        icon={<CameraIcon state={entity.state} />}
        unavailable={unavailable}
        onOpen={openLive ?? (() => setOpen(true))}
      />
      {!openLive && <CameraSheet entity={entity} still={stills} paused={quiet} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A configured media player, under the dashboard's `quiet`: nothing on it runs by itself, so no line and no clock. */
function ConfiguredMediaPlayer({ card }: { card: Extract<CardConfig, { kind: "mediaPlayer" }> }) {
  const { quiet } = useContext(Stills);
  return <HaMediaPlayerTile entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} quiet={quiet} />;
}

/**
 * A `sensor.*` listed on its own (no `card:`, no id pattern, no sensor key): the numeric card when its attributes say
 * it measures something other than the room's temperature or humidity (`useSensorCard`), else its room sensor tile.
 * Both are the same height at a footprint, so the choice never moves the row.
 */
function DefaultedSensor({ card, sensor }: { card: Extract<CardConfig, { kind: "sensor" }>; sensor: ReactElement }) {
  return useSensorCard(card.entity) === "numeric" ? TILES.numeric({ ...card, kind: "numeric" }) : sensor;
}

/** Each kind's connected tile: the shared renderer dispatch picks the card's row. */
const TILES: CardRenderers<Kind, CardConfig, ReactElement<{ footprint?: CardFootprint }>, [key?: string]> = {
  light: (card, key) => <HaLightTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  climate: (card, key) => <HaClimateTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} unit={card.unit} />,
  cover: (card, key) => <HaCoverTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} deviceClass={card.deviceClass} />,
  sensor: (card, key) => {
    const sensor = <HaSensorTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} humidityEntityId={card.humidity} batteryEntityId={card.battery} outdoor={card.outdoor} unit={card.unit} />;
    return card.defaulted ? <DefaultedSensor key={key} card={card} sensor={sensor} /> : sensor;
  },
  weather: (card, key) => <HaWeatherTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} aqiEntityId={card.aqi} aqiScale={card.aqiScale} sunEntityId={card.sun} loadForecasts={card.forecasts} />,
  toggle: (card, key) => <HaToggleTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} icon={card.icon} description={card.description} />,
  alarm: (card, key) => <HaAlarmTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} readOnly={card.readOnly} exitDelay={card.exitDelay} entryDelay={card.entryDelay} openSensors={card.openSensors} />,
  owlet: (card, key) => <HaOwletTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} heartRateEntityId={card.heartRate} oxygenEntityId={card.oxygen} chargingEntityId={card.charging} baseEntityId={card.baseStation} alertEntityIds={card.alerts} staleAfterMinutes={card.staleAfter} />,
  humidifier: (card, key) => <HaHumidifierTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  sound: (card, key) => <HaSoundTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} volumeEntityId={card.volume} />,
  lock: (card, key) => <HaLockTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} area={card.area} batteryEntityId={card.battery} />,
  fan: (card, key) => <HaFanTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  guestWifi: (card, key) => <HaGuestWifiTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} area={card.area} access={card.access} network={card.network} qrEntityId={card.qr} newCodeEntityId={card.newCode} refreshEntityId={card.refresh} />,
  binarySensor: (card, key) => <HaBinarySensorTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} batteryEntityId={card.battery} />,
  camera: (card, key) => <ConfiguredCamera key={key} card={card} />,
  mediaPlayer: (card, key) => <ConfiguredMediaPlayer key={key} card={card} />,
  numeric: (card, key) => <HaNumericTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} unit={card.unit} warnAbove={card.warnAbove} warnBelow={card.warnBelow} />,
  vacuum: (card, key) => <HaVacuumTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  calendar: (card, key) => <HaCalendarTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} area={card.area} calendarEntityIds={card.calendars} days={card.days} loadEvents={card.events} loadHistory={card.history} />,
  sun: (card, key) => <HaSunTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  dyson: (card, key) => <HaDysonTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} companions={card.companions} />,
  valve: (card, key) => <HaValveTile key={key} entityId={card.entity} name={card.name} footprint={card.footprint} showControl={card.showControl} loadHistory={card.history} area={card.area} />,
  // new-card: tiles
};

/** One configured card as its connected tile. */
function tile(card: CardConfig, key?: string): ReactElement<{ footprint?: CardFootprint }> {
  return card.color ? <ColoredTile key={key} card={card} /> : renderCard(TILES, card, key);
}

/** A card with a colour of its own (YAML `color`). A bundle sets its members' `footprint` on the tile, so it passes one on. */
function ColoredTile({ card, footprint = card.footprint }: { card: CardConfig; footprint?: CardFootprint }) {
  return <CardColorContext.Provider value={card.color}>{renderCard(TILES, { ...card, footprint })}</CardColorContext.Provider>;
}

/** A room heading already gives the location. Keep explicit YAML names and distinct device names. */
const ROOM_LABELS: Partial<Record<Kind, string>> = {
  light: "Light", toggle: "Switch", climate: "Thermostat", fan: "Fan", humidifier: "Humidifier",
  cover: "Cover", valve: "Valve", lock: "Lock", mediaPlayer: "Media player", vacuum: "Vacuum", sound: "Sound machine",
};

function RoomTile({ card, area }: { card: CardConfig; area: string }) {
  const name = useHaSelector(({ entities }) => entities[card.entity]?.attributes.friendly_name);
  const label = ROOM_LABELS[card.kind];
  return tile(label && typeof name === "string" && sameArea(name, area) ? { ...card, name: label } : card);
}

/** A card or a bundle as its connected tiles. */
function item(entry: ItemConfig): ReactElement {
  if (entry.kind === "joined") return <JoinedBundle label={entry.label}>{entry.members.map((m, i) => tile(m, `${i}:${m.entity}`))}</JoinedBundle>;
  if (entry.kind === "lead") return <LeadBundle lead={tile(entry.lead)} label={entry.label} sheetTitle={entry.sheetTitle}>{entry.rows.map((r, i) => tile(r, `${i}:${r.entity}`))}</LeadBundle>;
  if (entry.kind === "titled") return <TitledBundle title={entry.title} area={entry.area}>{entry.rows.map((r, i) => tile(r, `${i}:${r.entity}`))}</TitledBundle>;
  return tile(entry);
}

/**
 * Orb's tracks: an explicit `columns` holds while a track is at least 156 px, so two columns hold from 320 px of row
 * (the narrow-phone boundary); left out, a row takes as many 300 px tracks as fit, at most twelve.
 */
const ORB_TRACKS: TrackPolicy = { gap: 8, min: 156, preferred: 300, max: 12 };

/** A footprint's height in 60 px units: n units are n × 60 + (n − 1) × 8 px. */
const FOOTPRINT_UNITS: Record<CardFootprint, number> = { compact: 1, standard: 2, featured: 4 };

/** A card's or a bundle's height in units at `width` px: a bundle forces its members' footprints. */
function unitsOf(entry: ItemConfig, width: number | undefined): number {
  if (entry.kind === "joined") return joinedUnits(entry.members.length, width);
  if (entry.kind === "lead") return FOOTPRINT_UNITS.standard + entry.rows.length;
  if (entry.kind === "titled") return 1 + entry.rows.length;
  return FOOTPRINT_UNITS[entry.footprint ?? "standard"];
}

/**
 * One row: an optional heading, then its cards on a grid of 60 px units with the 8 px gap, each where the shared
 * placement put it. Every footprint is a whole number of units, so cards of every footprint share the grid without
 * holes the YAML didn't ask for. The row measures itself, so a narrow one yields tracks like a phone.
 */
function Row({ row, id, first }: { row: RowLayoutConfig; id?: string; first: boolean }) {
  const layout = useRowLayout(row, ORB_TRACKS, unitsOf);
  const { areas, house } = useColumnAreas(row, first);
  const key = (entry: RowLayoutConfig["cards"][number], i: number) => `${i}:${"entity" in entry.item ? entry.item.entity : entry.item.kind}`;
  // One element either way, so the row keeps measuring itself as its anchors hold and release.
  const grid = areas && layout.anchored ? (
    <div ref={layout.ref} className="dash-row dash-row--areas" data-tracks={layout.tracks} style={layout.style}>
      {areas.map((area, c) => {
        const cells = row.cards.flatMap((entry, i) => (entry.column === c + 1 ? [{ entry, i }] : []));
        if (!cells.length) return null;
        const isHouse = house && c + 1 === WALL_COLUMNS;
        const heading = isHouse ? "House" : area;
        // The wall puts compact controls first. Give them Orb's shared compact surface, then
        // start the readings at the top of a second grid. Other columns keep their grid lines.
        const split = isHouse ? cells.findIndex(({ i }) => layout.cells[i].height > 1) : -1;
        const group = (entries: typeof cells, label?: string) => (
          <div className="dash-row" data-tracks="1" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}
            role={label ? "group" : undefined} aria-label={label}>
            {entries.map(({ entry, i }) => {
              const { row, height } = layout.cells[i];
              const card = entry.item;
              const content = area && "entity" in card && !card.name && ROOM_LABELS[card.kind]
                ? <RoomTile card={card} area={area} />
                : item(card);
              return <div key={key(entry, i)} className="dash-place" style={{ gridRow: label ? `span ${height}` : `${row} / span ${height}` }}>{content}</div>;
            })}
          </div>
        );
        const stack = split > 0
          ? <>{group(cells.slice(0, split), "Controls")}{group(cells.slice(split), "Readings")}</>
          : group(cells);
        return heading ? (
          <section key={c} className="dash-sec dash-col" style={{ gridColumn: c + 1 }} aria-label={heading}>
            <h2 className="dash-sec-h" title={heading}>{heading}</h2>
            <AreaHeading.Provider value={area ?? null}>
              <CardHeadingLevelContext.Provider value={3}>{stack}</CardHeadingLevelContext.Provider>
            </AreaHeading.Provider>
          </section>
        ) : (
          <div key={c} className="dash-sec dash-col" style={{ gridColumn: c + 1 }}>
            <div className="dash-sec-h" aria-hidden="true">{"\u00a0"}</div>
            {stack}
          </div>
        );
      })}
    </div>
  ) : (
    <div ref={layout.ref} className="dash-row" data-tracks={layout.tracks} style={layout.style}>
      {row.cards.map((entry, i) => (
        <div key={key(entry, i)} className="dash-place" style={layout.cells[i]?.style}>{item(entry.item)}</div>
      ))}
    </div>
  );
  if (!row.title) return row.area ? <AreaHeading.Provider value={row.area}>{grid}</AreaHeading.Provider> : grid;
  return (
    <section id={id} data-section-id={id} className="dash-sec" aria-label={row.title}>
      <h2 className="dash-sec-h">{row.title}{row.note && <small>{row.note}</small>}</h2>
      <AreaHeading.Provider value={row.area ?? row.title}>
        <CardHeadingLevelContext.Provider value={3}>{grid}</CardHeadingLevelContext.Provider>
      </AreaHeading.Provider>
    </section>
  );
}

/**
 * The area each column of a row names (`columnAreas`, spec/deploy.md → The wall layout), each card's from its `area`
 * or Home Assistant's registries. A bundle names no area.
 */
function useColumnAreas(row: RowLayoutConfig, first: boolean) {
  const registry = useHaRegistry();
  return useMemo(() => {
    const areaOf = (entry: ItemConfig) => {
      if (!("entity" in entry)) return undefined;
      if (entry.area) return entry.area;
      const id = registry?.membership.get(entry.entity);
      return id ? registry?.areas.find((area) => area.id === id)?.name : undefined;
    };
    const areas = columnAreas(row, areaOf);
    // A deployed automatic wall is plain YAML. Recognize its last, entirely unassigned column
    // without treating a mixed column, a bundle or a real area called House as a catch-all.
    const house = first && row.flow === "dense" && areas?.length === WALL_COLUMNS
      && areas.slice(0, -1).every(Boolean) && !areas.at(-1)
      && row.cards.every(({ item, column }) => "entity" in item
        && (item.footprint ?? "standard") === wallFootprint(item.kind)
        && (column !== WALL_COLUMNS || !areaOf(item)));
    return { areas, house };
  }, [row, registry, first]);
}

/** A page's titled rows, in order, each with its id: two rows of one title still get one id each. */
function anchorsOf(rows: readonly RowLayoutConfig[]) {
  const titled = rows.filter((r): r is RowLayoutConfig & { title: string } => !!r.title);
  const anchors = sectionAnchors(titled.map((r) => r.title));
  return { anchors, ids: new Map<RowLayoutConfig, string>(titled.map((r, i) => [r, anchors[i].id])) };
}

export interface ConfigDashboardProps {
  config: DashboardConfig & { rows: RowLayoutConfig[] };
  /** The frontend's `hass.panels`, which name the dashboards a `navigate:` item goes to. */
  panels?: Record<string, PanelInfo>;
  /** Fixed clock for screenshots; live otherwise. */
  now?: Date;
  /** How a `navigate:` item leaves; Home Assistant's router unless a story stands in. */
  navigate?: (path: string) => void;
}

/**
 * A whole dashboard drawn from the card's YAML: the main page (the top-level `cards` or `rows`) or one of its `pages`,
 * and a bottom nav to its titled rows, its pages and other dashboards. A wall panel (`viewing: far`) has no nav unless the
 * YAML lists one; a nav with one destination isn't drawn. It needs an `HaProvider` above it.
 */
export function ConfigDashboard({ config, panels, now, navigate }: ConfigDashboardProps) {
  const root = useRef<HTMLDivElement>(null);
  const pages = useMemo(() => config.pages ?? [], [config.pages]);
  const pageIds = useMemo(() => pages.map((p) => p.id), [pages]);
  const main = useMemo(() => anchorsOf(config.rows), [config.rows]);
  const items = useMemo(() => (config.nav === false ? [] : resolveNav({
    entries: config.nav,
    mainTitle: config.title,
    pages,
    sections: main.anchors,
    panels,
  })), [config.nav, config.title, main, pages, panels]);
  const nav = useDashboardNav({ items, pages: pageIds, rootRef: root, navigate });
  const page = nav.page === MAIN_PAGE ? undefined : pages.find((p) => p.id === nav.page);
  const showNav = nav.buttons.length > 1 && (config.viewing !== "far" || Array.isArray(config.nav));
  const shown = page?.rows ?? config.rows;
  // A page with no shortcut of its own has none: the main page's camera is another room's.
  const shortcut = page ? page.shortcut : config.shortcut;
  const ids = page ? anchorsOf(page.rows).ids : main.ids;
  const stills = useMemo(() => ({ stills: config.stills !== false, quiet: config.quiet === true }), [config.stills, config.quiet]);
  return (
    <Stills.Provider value={stills}>
      <DashboardPage
        pageRef={root}
        title={page?.title ?? config.title}
        showTitle={config.showTitle}
        subtitle={page ? undefined : config.subtitle}
        showSubtitle={config.showSubtitle}
        shortcut={shortcut && <CameraShortcut key={page?.id ?? MAIN_PAGE} shortcut={shortcut} />}
        showTime={config.showTime}
        timePosition={config.timePosition}
        hourCycle={config.hourCycle}
        viewing={config.viewing}
        now={now}
        nav={showNav ? <><ActionStatus /><NavBar items={nav.buttons} /></> : undefined}
      >
        {shown.map((row, i) => <Row key={`${page?.id ?? MAIN_PAGE}:${i}`} row={row} id={ids.get(row)} first={!page && i === 0} />)}
        {!showNav && <ActionStatus />}
      </DashboardPage>
    </Stills.Provider>
  );
}
