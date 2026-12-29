const P = { fill: "none", stroke: "currentColor" } as const;

/** The sock: a cuff, the leg, and the foot turning forward. Crossed out while it isn't reporting. */
export function OwletIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...P}>
      <path d="M5 2.5h7v7l3.4 2a3.1 3.1 0 0 1-3.1 5.4L7 13.8a4 4 0 0 1-2-3.5Z" />
      <path d="M5 5.5h7M5 9.5a4.5 4.5 0 0 1 4 5.4" />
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

/** The closed eyes only appear for reported sleep. */
export function SleepIcon() {
  return (
    <svg className="ow-owl" viewBox="0 0 80 80" aria-hidden="true" {...P} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path fill="currentColor" fillOpacity=".07" d="M18 11Q27 18 40 15Q53 18 62 11V35C68 56 56 67 40 67S12 56 18 35Z" />
      <path d="M18 23Q33 20 40 35Q47 20 62 23M23 31q5.5 7 11 0M46 31q5.5 7 11 0M37 38l3 4 3-4" />
      <path d="M17 41Q29 44 31 65M63 41Q51 44 49 65M33 49l2.5 2.5L38 49m4 0 2.5 2.5L47 49M37.5 56l2.5 2.5 2.5-2.5M13 67h54" />
    </svg>
  );
}
