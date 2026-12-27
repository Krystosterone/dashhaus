/**
 * The Vitest projects: one per package that owns tests, one for the app (with the documentation site's example tests),
 * one for the repo checks, and one for the generators.
 * Plain data, so the config and `verify/projects.test.ts` can share it without loading Vite into a jsdom test.
 *
 * The generator suites copy the repo and run its tools inside the copy; they are Node-only and keep their own project so
 * the app's jsdom files never queue behind them.
 *
 * Every project but the generators runs in `vmForks`: each test file still gets a fresh module graph and globals (a VM
 * context), but the worker process, and jsdom with it, is loaded once per worker rather than once per file. With the
 * default `forks` pool that per-file process and jsdom start-up was most of the suite's wall time (about 0.7s a file).
 * The generators stay on `forks`: they spawn the repo's own tools and gain nothing from a shared worker.
 *
 * Every project reads the workspace's packages from source, through their `source` export condition. Vite's conditions
 * replace its defaults rather than add to them, and a Node-environment file resolves through the server's list, so both
 * lists name the source condition beside Vite's own defaults (`defaultClientConditions` and `defaultServerConditions`,
 * spelt out so this file needn't load Vite).
 *
 * A test gets 20 seconds, not Vitest's 5: the same tree ran the unit lane in 55.6s on one hosted runner and 259.9s
 * (4.7×) on another, which timed out the slowest files (guarded-actions, the lovelace contract) though they pass in
 * under a second to two locally. The deadline is a slow-runner allowance, not a performance target; a check that
 * packs the workspace sets its own.
 *
 * No project sets `exclude`: it would replace the command line's `--exclude`, which `npm run check` leaves suites out with.
 */
/**
 * The repo checks that need a DOM, run with the app: the tokens load the custom-element entry, and the cross-skin checks
 * that draw both skins' cards (what asks first, a figure both skins print) render them.
 */
const DOM_CHECKS = ["verify/tokens.test.ts", "verify/guarded-actions.test.tsx", "verify/card-figures.test.tsx", "verify/generated-skins.test.tsx", "verify/every-card.test.tsx", "verify/connected-controls.test.tsx"];
const CLIENT_CONDITIONS = ["source", "module", "browser", "development|production"];
const SERVER_CONDITIONS = ["source", "module", "node", "development|production"];
const project = (name: string, include: string[], environment: "jsdom" | "node" = "jsdom", test: Record<string, unknown> = {}) => ({
  resolve: { conditions: CLIENT_CONDITIONS },
  ssr: { resolve: { conditions: SERVER_CONDITIONS } },
  test: { name, include, environment, globals: true, pool: "vmForks", testTimeout: 20_000, ...test },
});

export const projects = [
  project("root", ["src/**/*.test.{ts,tsx}", ...DOM_CHECKS, "docs/examples/**/*.test.{ts,tsx}"]),
  project("checks", ["verify/**/*.test.{ts,tsx}", ...DOM_CHECKS.map((file) => `!${file}`)], "node"),
  project("generators", ["scripts/*/*.test.ts"], "node", { pool: "forks" }),
  project("core", ["packages/core/src/**/*.test.{ts,tsx}"]),
  project("deploy", ["packages/deploy/src/**/*.test.ts"], "node"),
  project("fake-home-assistant", ["packages/fake-home-assistant/src/**/*.test.ts"], "node"),
];
