// The orb skin's public entry: its card system, cards, connected tiles, bundles and dashboard furniture. Importing
// it loads orb's token CSS once; the shared Home Assistant hooks and headless components stay in packages/core/src/index.ts.
import "./styles/tokens.css";

// Shared card system
export { Orb, CardTitle, CircleButton, SheetClose, TogglePill, UnavailableSlot, Readout, TodayStrip, ChoiceChips, Sheet, fmtDuration, fmt1, paint } from "./shared/ui";
export { useCard, detailsSheet, detailsTile, normalizeReadings } from "./shared/ui";
export { CardColorContext } from "./shared/ui";
export { CARD_COLORS } from "./shared/palette";
export type { CardColor } from "./shared/palette";
export type { HourSample, ChoiceOption, Role, CardFootprint, CardProps, SheetProps, TileProps, Reading } from "./shared/ui";

// The orb skin's connected tiles: each useHa<Kind> hook above its tile.
export { HaLightTile } from "./ha/HaLightTile";
export type { HaLightTileProps } from "./ha/HaLightTile";
export { HaClimateTile } from "./ha/HaClimateTile";
export type { HaClimateTileProps } from "./ha/HaClimateTile";
export { HaSensorTile } from "./ha/HaSensorTile";
export type { HaSensorTileProps } from "./ha/HaSensorTile";
export { HaWeatherTile } from "./ha/HaWeatherTile";
export type { HaWeatherTileProps } from "./ha/HaWeatherTile";
export { HaCoverTile } from "./ha/HaCoverTile";
export type { HaCoverTileProps } from "./ha/HaCoverTile";
export { HaToggleTile } from "./ha/HaToggleTile";
export type { HaToggleTileProps } from "./ha/HaToggleTile";
export { HaAlarmTile } from "./ha/HaAlarmTile";
export type { HaAlarmTileProps } from "./ha/HaAlarmTile";

// Header
export { Header, HeaderShortcut } from "./dashboards/Header";
export type { HeaderPart, HeaderParts, HeaderProps, HeaderShortcutProps } from "./dashboards/Header";

// Light
export { LightCard, LightSheet } from "./cards/light/LightCard";
export type { LightCardProps, LightSheetProps } from "./cards/light/LightCard";
export { LightTile } from "./cards/light/LightTile";
export type { LightTileProps } from "./cards/light/LightTile";
export { lampColor } from "./cards/light/kelvin";

// Climate
export { ClimateCard, ClimateSheet } from "./cards/climate/ClimateCard";
export type { ClimateCardProps, ClimateSheetProps } from "./cards/climate/ClimateCard";
export { ClimateTile } from "./cards/climate/ClimateTile";
export type { ClimateTileProps } from "./cards/climate/ClimateTile";

// Sensor
export { SensorCard, SensorSheet } from "./cards/sensor/SensorCard";
export type { SensorCardProps, SensorSheetProps } from "./cards/sensor/SensorCard";
export { SensorTile } from "./cards/sensor/SensorTile";
export type { SensorTileProps } from "./cards/sensor/SensorTile";

// Weather (outdoor conditions)
export { WeatherCard, WeatherSheet } from "./cards/weather/WeatherCard";
export type { WeatherCardProps, WeatherSheetProps } from "./cards/weather/WeatherCard";
export { WeatherTile } from "./cards/weather/WeatherTile";
export type { WeatherTileProps } from "./cards/weather/WeatherTile";

// Toggle (modes)
export { ToggleCard, ToggleSheet } from "./cards/toggle/ToggleCard";
export type { ToggleCardProps, ToggleSheetProps } from "./cards/toggle/ToggleCard";
export { ToggleTile } from "./cards/toggle/ToggleTile";
export type { ToggleTileProps } from "./cards/toggle/ToggleTile";

// Cover (curtains, blinds, shades, garage doors)
export { CoverCard, CoverSheet } from "./cards/cover/CoverCard";
export type { CoverCardProps, CoverSheetProps } from "./cards/cover/CoverCard";
export { CoverTile } from "./cards/cover/CoverTile";
export type { CoverTileProps } from "./cards/cover/CoverTile";

// Alarm (security panel)
export { AlarmCard, AlarmSheet } from "./cards/alarm/AlarmCard";
export type { AlarmCardProps, AlarmSheetProps } from "./cards/alarm/AlarmCard";
export { AlarmTile } from "./cards/alarm/AlarmTile";
export type { AlarmTileProps } from "./cards/alarm/AlarmTile";
export type { AlarmResult } from "./cards/alarm/AlarmCard";

// Owlet
export { OwletCard, OwletSheet } from "./cards/owlet/OwletCard";
export type { OwletCardProps, OwletSheetProps } from "./cards/owlet/OwletCard";
export { OwletTile } from "./cards/owlet/OwletTile";
export type { OwletTileProps } from "./cards/owlet/OwletTile";
export { HaOwletTile } from "./ha/HaOwletTile";
export type { HaOwletTileProps } from "./ha/HaOwletTile";

// Humidifier
export { HumidifierCard, HumidifierSheet } from "./cards/humidifier/HumidifierCard";
export type { HumidifierCardProps, HumidifierSheetProps } from "./cards/humidifier/HumidifierCard";
export { HumidifierTile } from "./cards/humidifier/HumidifierTile";
export type { HumidifierTileProps } from "./cards/humidifier/HumidifierTile";
export { HaHumidifierTile } from "./ha/HaHumidifierTile";
export type { HaHumidifierTileProps } from "./ha/HaHumidifierTile";

// Sound
export { SoundCard, SoundSheet } from "./cards/sound/SoundCard";
export type { SoundCardProps, SoundSheetProps } from "./cards/sound/SoundCard";
export { SoundTile } from "./cards/sound/SoundTile";
export type { SoundTileProps } from "./cards/sound/SoundTile";
export { HaSoundTile } from "./ha/HaSoundTile";
export type { HaSoundTileProps } from "./ha/HaSoundTile";

// Lock
export { LockCard, LockSheet } from "./cards/lock/LockCard";
export type { LockCardProps, LockSheetProps } from "./cards/lock/LockCard";
export { LockTile } from "./cards/lock/LockTile";
export type { LockTileProps } from "./cards/lock/LockTile";
export { HaLockTile } from "./ha/HaLockTile";
export type { HaLockTileProps } from "./ha/HaLockTile";
// Fan
export { FanCard, FanSheet } from "./cards/fan/FanCard";
export type { FanCardProps, FanSheetProps } from "./cards/fan/FanCard";
export { FanTile } from "./cards/fan/FanTile";
export type { FanTileProps } from "./cards/fan/FanTile";
export { HaFanTile } from "./ha/HaFanTile";
export type { HaFanTileProps } from "./ha/HaFanTile";

// Guest wifi
export { GuestWifiCard, GuestWifiSheet } from "./cards/guestWifi/GuestWifiCard";
export type { GuestWifiCardProps, GuestWifiSheetProps } from "./cards/guestWifi/GuestWifiCard";
export { GuestWifiTile } from "./cards/guestWifi/GuestWifiTile";
export type { GuestWifiTileProps } from "./cards/guestWifi/GuestWifiTile";
export { HaGuestWifiTile } from "./ha/HaGuestWifiTile";
export type { HaGuestWifiTileProps } from "./ha/HaGuestWifiTile";

// Binary sensor
export { BinarySensorCard, BinarySensorSheet } from "./cards/binarySensor/BinarySensorCard";
export type { BinarySensorCardProps, BinarySensorSheetProps } from "./cards/binarySensor/BinarySensorCard";
export { BinarySensorTile } from "./cards/binarySensor/BinarySensorTile";
export type { BinarySensorTileProps } from "./cards/binarySensor/BinarySensorTile";
export { HaBinarySensorTile } from "./ha/HaBinarySensorTile";
export type { HaBinarySensorTileProps } from "./ha/HaBinarySensorTile";

// Camera
export { CameraCard, CameraSheet } from "./cards/camera/CameraCard";
export type { CameraCardProps, CameraSheetProps } from "./cards/camera/CameraCard";
export { CameraTile } from "./cards/camera/CameraTile";
export type { CameraTileProps } from "./cards/camera/CameraTile";
export { HaCameraTile } from "./ha/HaCameraTile";
export type { HaCameraTileProps } from "./ha/HaCameraTile";

// Media player
export { MediaPlayerCard, MediaPlayerSheet } from "./cards/mediaPlayer/MediaPlayerCard";
export type { MediaPlayerCardProps, MediaPlayerSheetProps } from "./cards/mediaPlayer/MediaPlayerCard";
export { MediaPlayerTile } from "./cards/mediaPlayer/MediaPlayerTile";
export type { MediaPlayerTileProps } from "./cards/mediaPlayer/MediaPlayerTile";
export { HaMediaPlayerTile } from "./ha/HaMediaPlayerTile";
export type { HaMediaPlayerTileProps } from "./ha/HaMediaPlayerTile";

// Numeric
export { NumericCard, NumericSheet } from "./cards/numeric/NumericCard";
export type { NumericCardProps, NumericSheetProps } from "./cards/numeric/NumericCard";
export { NumericTile } from "./cards/numeric/NumericTile";
export type { NumericTileProps } from "./cards/numeric/NumericTile";
export { HaNumericTile } from "./ha/HaNumericTile";
export type { HaNumericTileProps } from "./ha/HaNumericTile";

// Vacuum
export { VacuumCard, VacuumSheet } from "./cards/vacuum/VacuumCard";
export type { VacuumCardProps, VacuumSheetProps } from "./cards/vacuum/VacuumCard";
export { VacuumTile } from "./cards/vacuum/VacuumTile";
export type { VacuumTileProps } from "./cards/vacuum/VacuumTile";
export { HaVacuumTile } from "./ha/HaVacuumTile";
export type { HaVacuumTileProps } from "./ha/HaVacuumTile";

// Calendar
export { CalendarCard, CalendarSheet } from "./cards/calendar/CalendarCard";
export type { CalendarCardProps, CalendarSheetProps } from "./cards/calendar/CalendarCard";
export { CalendarTile } from "./cards/calendar/CalendarTile";
export type { CalendarTileProps } from "./cards/calendar/CalendarTile";
export { HaCalendarTile } from "./ha/HaCalendarTile";
export type { HaCalendarTileProps } from "./ha/HaCalendarTile";

// Sun
export { SunCard, SunSheet } from "./cards/sun/SunCard";
export type { SunCardProps, SunSheetProps } from "./cards/sun/SunCard";
export { SunTile } from "./cards/sun/SunTile";
export type { SunTileProps } from "./cards/sun/SunTile";
export { HaSunTile } from "./ha/HaSunTile";
export type { HaSunTileProps } from "./ha/HaSunTile";

// Dyson
export { DysonCard, DysonSheet } from "./cards/dyson/DysonCard";
export type { DysonCardProps, DysonSheetProps } from "./cards/dyson/DysonCard";
export { DysonTile } from "./cards/dyson/DysonTile";
export type { DysonTileProps } from "./cards/dyson/DysonTile";
export { HaDysonTile } from "./ha/HaDysonTile";
export type { HaDysonTileProps } from "./ha/HaDysonTile";

// Valve
export { ValveCard, ValveSheet } from "./cards/valve/ValveCard";
export type { ValveCardProps, ValveSheetProps } from "./cards/valve/ValveCard";
export { ValveTile } from "./cards/valve/ValveTile";
export type { ValveTileProps } from "./cards/valve/ValveTile";
export { HaValveTile } from "./ha/HaValveTile";
export type { HaValveTileProps } from "./ha/HaValveTile";

// new-card: card exports
export { JoinedBundle, LeadBundle, TitledBundle } from "./bundles/Bundle";
export { SheetExtra } from "./shared/ui";

// Dashboard layout
export { DashboardPage, Section, Columns, CardGrid, Cell } from "./dashboards/layout";
export type { DashboardPageProps } from "./dashboards/layout";
