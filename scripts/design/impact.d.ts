/** Types for scripts/design/impact.js, the cards a shared part's change can reach. */
export interface ImpactEvidence {
  /** The card's folder, or null for the page around the cards (a header, a bundle, the Lovelace card). */
  consumer: string | null;
  /** A part is used; a stylesheet is loaded through imports, or one of its classes is named. */
  kind: "uses" | "loads" | "class";
  /** Relative to the repo root. */
  file: string;
  line: number;
  /** From what the file reaches to the target (`["CardFrame", "Orb"]`), or the classes it names. */
  via: string[];
}
export interface Impact {
  skin: string;
  part: string;
  /** Exact folder names under the skin's cards/, sorted. */
  consumers: string[];
  evidence: ImpactEvidence[];
}
/** Throws on a malformed target, an unknown skin or an unknown part. `root` is the repo, the working directory by default. */
export function impact(target: string, root?: string): Impact;
