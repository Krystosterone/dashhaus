import { getJestConfig } from "@storybook/test-runner";
import { chromiumLaunchOptions } from "../scripts/chromium.js";

const config = getJestConfig();
const jestPlaywright = config.testEnvironmentOptions?.["jest-playwright"] ?? {};

/** @type {import("@jest/types").Config.InitialOptions} */
export default {
  ...config,
  // An allowance for a busy machine, not a target: a Worst case page draws every card, 5 s alone and over the runner's
  // 15 s with every worker busy. A real hang still fails.
  testTimeout: 30_000,
  // DASHHAUS_CHROMIUM points the runner at an existing Chromium; unset, it launches the pinned Playwright's build.
  testEnvironmentOptions: {
    ...config.testEnvironmentOptions,
    "jest-playwright": { ...jestPlaywright, launchOptions: chromiumLaunchOptions(jestPlaywright.launchOptions) },
  },
  modulePathIgnorePatterns: [
    ...(config.modulePathIgnorePatterns ?? []),
    "<rootDir>/.claude/worktrees/",
  ],
};
