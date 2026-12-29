// The UIkit component only. No document-wide boot, CSS reset or other UIkit widgets.
import UIkit from "uikit/src/js/api/index.js";
import Drop from "uikit/src/js/core/drop.js";

UIkit.component("dropdown", Drop);
export const dropdown = UIkit.dropdown;
