/**
 * The valve's domain glyph, on its key or plate (24 x 24, stroked): a ball valve on its pipe, its lever along the pipe
 * while something flows and across it while it is shut.
 */
export function IconValve({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 11.5v9M21.5 11.5v9M2.5 16h4.7M16.8 16h4.7" />
      <circle cx="12" cy="16" r="4.8" />
      <path d={open ? "M12 11.2V6h8.5" : "M12 11.2V3"} />
    </svg>
  );
}

/** A valve as drawings mark one, two cones on a stem under its handle: solid, for the screen's pictogram (20 x 26). */
export const VALVE_PICT = <path d="M3.5 2h13v3h-13zM8.75 6h2.5v8.5h-2.5zM1 10l8 7.5L1 25zM19 10l-8 7.5 8 7.5z" />;
