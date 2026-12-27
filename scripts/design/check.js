import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../chromium.js";
import { review } from "./review.js";

const browser = await chromium.launch(chromiumLaunchOptions());
try {
  await review(browser);
} finally {
  await browser.close();
}
