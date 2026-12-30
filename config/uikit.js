// UIkit's source modules use these three build-time imports. Include only the dropdown in each skin.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const version = require("uikit/package.json").version;
export const uikit = {
  name: "dashhaus-uikit",
  enforce: "pre",
  resolveId(id) {
    if (id === "uikit-util") return require.resolve("uikit/src/js/util/index.js");
    if (id === "virtual:log" || id === "virtual:version") return "\0uikit:" + id;
  },
  load(id) {
    if (id === "\0uikit:virtual:log") return "export default false";
    if (id === "\0uikit:virtual:version") return `export default "${version}"`;
  },
};
