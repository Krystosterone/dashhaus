/**
 * The tests of `npm run check`: every suite, less the slow ones whose inputs this branch leaves alone. A slow suite
 * copies the repository or packs it, so five files take most of the test time. CI runs every suite on every push, and
 * `npm run test` runs them all here. When git can't say what changed, nothing is left out.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DEPENDENCIES = /^config\/|(^|\/)package(-lock)?\.json$|(^|\/)tsconfig[^/]*\.json$|^\.nvmrc$/;

/** Each slow suite, and the files that it alone tests. */
export const SLOW = [
  {
    name: "generators",
    files: ["scripts/new-card/index.test.ts", "scripts/new-card/regenerate.test.ts", "scripts/new-skin/index.test.ts", "scripts/new-skin/field.test.ts"],
    inputs: /^scripts\/(new-card|new-skin|study)\/|^scripts\/(domains|packages|repo-copy|generated-skins|typecheck)\.|^packages\/create-dashhaus-skin\//,
  },
  {
    name: "packed conformance",
    files: ["verify/conformance-package.test.ts"],
    inputs: /^verify\/conformance|^scripts\/(release\/|build-|packages\.)|^packages\/core\/src\/lovelace\//,
  },
];

/** The slow suites that a change to these files doesn't need. `undefined` files, when git can't say, need them all. */
export const leftOut = (changed) => (changed ? SLOW.filter(({ inputs }) => !changed.some((file) => inputs.test(file) || DEPENDENCIES.test(file))) : []);

/** Every file this branch changes against `origin/main`, committed or not. */
function changedFiles() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    const base = git("merge-base", "origin/main", "HEAD");
    return [git("diff", "--name-only", "--no-renames", base), git("ls-files", "--others", "--exclude-standard")].join("\n").split("\n").filter(Boolean);
  } catch {
    return undefined;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const skipped = process.env.CI ? [] : leftOut(changedFiles());
  const { status } = spawnSync("npm", ["run", "test", "--", ...skipped.flatMap(({ files }) => files.flatMap((file) => ["--exclude", file]))], { stdio: "inherit" });
  if (skipped.length) console.log(`\nLeft out, since nothing they test changed: ${skipped.map(({ name }) => name).join(", ")}. CI runs them; npm run test runs them here.`);
  process.exit(status ?? 1);
}
