/** One fault: `inject` breaks a drawn card of `story`, so inspectDesign must report `rule`. It returns whether it applied. */
export interface DesignMutation { id: string; story: string; rule: string; inject: (root: Element) => boolean }
export const mutations: DesignMutation[];
