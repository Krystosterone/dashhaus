export interface SlowSuite {
  name: string;
  files: string[];
  inputs: RegExp;
}
export declare const SLOW: SlowSuite[];
export declare const leftOut: (changed?: string[]) => SlowSuite[];
