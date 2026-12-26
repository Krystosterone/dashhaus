const P = { fill: "none", stroke: "currentColor" } as const;

/** The sock: a cuff, the leg, and the foot turning forward. Crossed out while it isn't reporting. */
export function OwletIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...P}>
      <path d="M7 2.5h5.2v7.4l3 2.9a2.5 2.5 0 0 1-3.5 3.6L7.9 12.7A3 3 0 0 1 7 10.6Z" />
      <path d="M7 5.3h5.2" />
      {off && <path d="M3.5 3.5l13 13" />}
    </svg>
  );
}

/** The base station is off. The sock can still report readings. */
export function SilentBellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...P} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3l18 18M6.4 6.4A6 6 0 0 0 6 9c0 4-1 6-2.5 8h13.4M9.5 3.55A6 6 0 0 1 18 9c0 2.25.32 3.92.86 5.28M10 20a2.25 2.25 0 0 0 4 0" />
    </svg>
  );
}

/** A crescent only accompanies a reported sleep state. */
export function SleepIcon() {
  return (
    <svg className="ow-moon" viewBox="0 0 110 88" aria-hidden="true">
      <path fill="currentColor" d="M52 12a30 30 0 1 0 35 34A28 28 0 0 1 52 12Z" />
      <g fill="var(--tone-sleep)">
        <path d="M17 28q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5M86 12q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7" />
        <circle cx="25" cy="12" r="1.4" /><circle cx="97" cy="62" r="1.5" /><circle cx="78" cy="77" r="1" />
      </g>
    </svg>
  );
}
