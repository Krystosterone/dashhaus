export interface DesignPattern { id: string; skin: string; selector?: string }
export interface DesignIssue { rule: string; message: string; selector: string; actual: string; expected: string; contract: string | null }
/** Every rule the inspector can report. */
export const GEOMETRY_RULES: string[];
/** Measures drawn cards in the page against their skin's rules; it only reads. */
export function inspectDesign(root: Element | Document | ShadowRoot, patterns?: DesignPattern[]): DesignIssue[];
