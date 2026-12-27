import { readFileSync } from "node:fs";
import { score } from "./benchmark.js";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const folder = "dist/design-review/";
const answers = read(process.argv[2] ?? folder + "blind/answers.json");
console.log(JSON.stringify(score(read(folder + "answer-key.json"), answers),null,2));
