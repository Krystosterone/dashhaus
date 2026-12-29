import type { Condition } from "@dashhaus/core/entities/weather/types";
import { SKY, type Sky } from "@dashhaus/core/entities/weather/conditions";

// Lift the main cloud to leave room for precipitation.
const CLOUD = "M6 18a4 4 0 1 1 1.8-7.6A6 6 0 0 1 19.5 11 3.5 3.5 0 0 1 19 18Z";

function ClearSky({ night }: { night: boolean }) {
  return night ? (
    <g className="wx-moon">
      <path className="wx-disc" d="M20.5 14A8.7 8.7 0 1 1 10 3.5 8 8 0 0 0 20.5 14Z" />
      <path fill="currentColor" stroke="none" d="M17 2.5Q17.5 5.5 20 6Q17.5 6.5 17 9.5Q16.5 6.5 14 6Q16.5 5.5 17 2.5Z" />
    </g>
  ) : (
    <g className="wx-sun">
      <circle className="wx-disc" cx="12" cy="12" r="5.25" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
    </g>
  );
}

function PartlyCloudy({ night }: { night: boolean }) {
  return (
    <>
      {night ? (
        <path className="wx-moon" d="M6.5 13A5.6 5.6 0 0 1 8 3a5 5 0 0 0 4.5 5.5" />
      ) : (
        <path className="wx-sun" d="M5 12a4.2 4.2 0 1 1 7.3-3.7M8 2v1.4M1.5 9h1.2M3.2 4.2l1 1M12.8 4.2l-1 1" />
      )}
      <path className="wx-disc" d="M7.5 20a3.5 3.5 0 1 1 1.4-6.7A5.5 5.5 0 0 1 19.6 14 3 3 0 0 1 19 20Z" />
    </>
  );
}

function SkySymbol({ sky, night }: { sky: Sky; night: boolean }) {
  switch (sky) {
    case "clear": return <ClearSky night={night} />;
    case "partly": return <PartlyCloudy night={night} />;
    case "wind": return <path d="M3 8h11a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 1-2.5 2.5M5 16h5a2.5 2.5 0 1 1-2.5 2.5" />;
    case "cloudy": return <path className="wx-disc" d={CLOUD} />;
    default: return (
      <>
        <path className="wx-disc" d={CLOUD} transform="translate(0 -4)" />
        {sky === "rain" && <path d="M8 17l-1.5 3M13 17l-2.5 5M18 17l-1.5 3" />}
        {sky === "snow" && (
          <>
            <path d="M6 18h.1M18 18h.1" strokeWidth="2" />
            <path d="M12 16.5v6m-2.6-4.5 5.2 3m-5.2 0 5.2-3" />
          </>
        )}
        {sky === "fog" && <path d="M3 17.5h18M6 21h12" />}
        {sky === "storm" && <path d="m13 16-3 3.5h4L11.5 23" />}
      </>
    );
  }
}

export function ConditionIcon({ condition, night }: { condition: Condition | "unavailable"; night?: boolean }) {
  const sky = condition === "unavailable" ? undefined : SKY[condition];
  const dark = night || condition === "clear-night";
  return (
    <svg className="wx-sky" data-sky={sky} data-night={dark || undefined} viewBox="0 0 24 24" aria-hidden="true">
      {sky ? <SkySymbol sky={sky} night={dark} /> : <><path d={CLOUD} /><path d="M3 3l18 18" /></>}
    </svg>
  );
}
