export function decisionsIn(markdown: string): Map<string,{meaning:string; rule:string}>;
export function withRules<T extends {skin:string; decision:string; rule?:string; meaning?:string}>(patterns:T[], specs:Record<string,string>): (T & {rule:string; meaning:string})[];
export function signsIn(markdown: string): {sign:string; meaning:string; example:string}[];
