const P = { fill: "none", stroke: "currentColor" } as const;

/**
 * A tap on its pipe, the handle along the pipe while something flows and across it while closed, as a ball valve's
 * lever turns; a stop square while a press stops it.
 */
export function ValveIcon({ open, stop }: { open: boolean; stop?: boolean }) {
  if (stop) return <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6.5" y="6.5" width="7" height="7" rx="1.2" fill="currentColor" /></svg>;
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...P}>
      <path d="M1.8 9.5v7.5M18.2 9.5v7.5M1.8 13.2h4M14.2 13.2h4" />
      <circle cx="10" cy="13.2" r="4.2" />
      <path d={open ? "M10 9V4.8h7.5" : "M10 9V2"} />
    </svg>
  );
}
