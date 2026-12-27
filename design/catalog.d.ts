type Entry = {id: string; type: string};
export function catalog(entries: Entry[] | Record<string,Entry>, skin: string): { cards: Map<string,Entry[]>; dashboards: Entry[] };
export function storyUrl(id: string, theme: string, width?: number, size?: string): string;
