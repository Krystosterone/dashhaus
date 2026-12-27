/* global document */
import assert from "node:assert/strict";
import { getAxeResults, injectAxe } from "axe-playwright";
import { pinFonts } from "../../docs/scripts/pin-fonts.js";

/** Exercise the review tool itself. The normal Storybook runner checks accessibility inside the frames. */
export async function checkBoard(browser,base,out) {
  const page = await browser.newPage({ viewport:{width:1370,height:910}, reducedMotion:"reduce" });
  const errors = [];
  const external = await pinFonts(page);
  page.on("pageerror",error => errors.push(error.message));
  async function measure(name) {
    await page.waitForSelector("article .metrics[data-count]");
    await injectAxe(page);
    const {violations} = await getAxeResults(page,undefined,{iframes:false,resultTypes:["violations"]});
    assert.deepEqual(violations.map(v => [v.id,v.nodes.map(n => n.target)]),[]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),false);
    await page.screenshot({path:out + "/" + name + ".png"});
  }
  try {
    await page.goto(base + "design/index.html?pattern=orb-state-and-verb");
    const pick = page.locator("article select").first();
    await pick.selectOption("orb-cards-lock--locking");
    await page.selectOption("[name=theme]","light");
    await page.reload();
    await page.waitForSelector("article .metrics[data-count]");
    assert.equal(await pick.inputValue(),"orb-cards-lock--locking");
    await page.click("#compare");
    await page.waitForSelector("#matrix.paired");
    await measure("comparison");
    await page.click("#compare");
    await page.selectOption("[name=layer]","targets");
    const sample = page.frameLocator("iframe").first();
    await sample.locator("#design-guides").waitFor({state:"attached"});
    await page.selectOption("[name=pattern]","orb-guarded-question");
    await page.selectOption("[name=layer]","pattern");
    await sample.locator("dialog[open] #design-guides > div").first().waitFor();
    await page.setViewportSize({width:390,height:820});
    await measure("phone");
    await page.click("#filters");
    await page.selectOption("[name=skin]","field");
    await page.selectOption("[name=size]","Compact");
    await page.click("#filters");
    await measure("compact");
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  } finally {
    await page.close();
  }
}
