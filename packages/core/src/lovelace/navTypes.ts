/*
 * The `nav` a card's YAML configures, types only: schema.ts reads it, nav.ts resolves it, and neither needs the other
 * for them. nav.ts exports them.
 */

export type NavTarget =
  /** A YAML entry names a section by title; resolved, it carries the section's id on the page. */
  | { kind: "section"; title: string; id?: string }
  | { kind: "page"; id: string }
  | { kind: "navigate"; path: string };

/** One configured destination, before its label is known. */
export type NavEntry = NavTarget & { label?: string };
