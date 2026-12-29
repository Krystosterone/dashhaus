import { uikit } from "./uikit.js";
import { defineConfig } from "vitest/config";
import { projects } from "./vitest.projects.ts";

export default defineConfig({ plugins: [uikit], test: { projects, server: { deps: { inline: ["uikit"] } } } });
