/* global document */
import { readFile } from "node:fs/promises";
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
    await page.getByRole("button",{name:/Question before a guarded action/}).click();
    await page.selectOption("[name=layer]","pattern");
    await sample.locator("dialog[open] #design-guides > div").first().waitFor();
    await page.selectOption("[name=layer]","");
    await page.locator(".actions button").first().click();
    // Close the initially open sheet. A reloaded story would reopen it.
    await sample.locator("dialog[open]").waitFor();
    await sample.locator("dialog[open]").press("Escape");
    await sample.locator("dialog[open]").waitFor({state:"detached"});
    const live = await page.locator("iframe").first().evaluateHandle(frame => frame.contentDocument);
    await page.locator("#items button").filter({hasText:/^Light/}).click();
    await page.locator(".actions").last().getByText("Earlier").click();
    assert.ok(await page.locator("iframe").last().evaluate((frame,doc) => frame.contentDocument === doc,live));
    assert.equal(await page.frameLocator("iframe").last().locator("dialog[open]").count(),0);
    await page.reload();
    assert.equal(await pick.inputValue(),"orb-cards-light--dimmable");
    assert.equal(await page.locator("article").count(),2);
    await page.selectOption("[name=skin]","field");
    assert.equal(await page.locator("article").count(),2);
    await page.locator("#items button").filter({hasText:/^Light/}).click();
    assert.equal(await page.locator("article").count(),3);
    assert.equal(await page.evaluate(() => document.activeElement?.value),"field-cards-light--dimmable");
    await measure("mixed");
    await page.locator(".actions").last().getByText("Remove").click();
    await page.selectOption("[name=skin]","orb");
    await page.click("#clear");
    await page.click("#clear");
    assert.equal(await page.locator("article").count(),2);
    await measure("canvas");
    const [file] = await Promise.all([page.waitForEvent("download"),page.click("#export")]);
    const payload = JSON.parse(await readFile(await file.path(),"utf8"));
    assert.equal(payload.results.length,2);
    assert.ok(payload.results.every(r => r.status === "measured" && new URL(r.url).origin === new URL(base).origin));
    await page.locator(".actions").last().getByText("Remove").click();
    assert.equal(await page.locator("article").count(),1);
    await page.locator("nav [value=review]").click();
    await page.waitForSelector("article details[open] img");
    await measure("references");
    const article = page.locator("article").first();
    const frame = await article.locator("iframe").boundingBox();
    const image = await article.locator("img").boundingBox();
    assert.ok(image.x > frame.x && Math.abs(image.y - frame.y) < 1 && Math.abs(image.width - frame.width) < 1);
    await page.locator("nav [value=patterns]").click();
    await page.setViewportSize({width:390,height:820});
    await page.waitForSelector("article iframe[width='356']");
    await measure("phone");
    assert.ok(await page.locator(".frame").first().evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.click("#filters");
    await page.selectOption("[name=skin]","field");
    await page.selectOption("[name=size]","Compact");
    await page.click("#filters");
    await measure("compact");
    assert.match(await page.locator("#active").innerText(),/Compact/);
    await page.locator("nav [value=review]").click();
    await article.locator(".swap").click();
    assert.ok(await article.locator("img").isVisible());
    assert.ok(!await article.locator("iframe").isVisible());
    await article.locator(".swap").click();
    assert.ok(await article.locator("iframe").isVisible());
    await checkCompactWarnings(page, base);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  } finally {
    await page.close();
  }
}

/** A click near either edge of the 44px target must open the same Details as its centre.
 * Use page coordinates: clicking relative to the button would miss a regression in its position. */
async function checkCompactWarnings(page, base) {
  await page.setViewportSize({width: 820, height: 800});
  for (const width of [319, 320, 399, 400]) {
    await page.goto(base + "iframe.html?id=orb-foundations-compact-rows--with-and-without&viewMode=story&args=width:" + width);
    const rows = page.locator(".hd--compact:is(.ow,.bs):is([data-level=urgent],[data-level=alarm])");
    await rows.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await rows.count(), 8);
    for (const row of await rows.all()) {
      const target = row.locator(":is(.hd-warning,.hd-alarm):visible");
      assert.equal(await target.count(), 1);
      const bare = await row.getAttribute("data-control") === "off";
      const inline = width >= 320 && !bare;
      assert.equal(await row.getByRole("button").count(), inline ? 2 : 1);
      await row.scrollIntoViewIfNeeded();
      const bounds = await row.boundingBox();
      assert.equal(bounds.width, width);
      const warning = await target.boundingBox();
      const name = await row.locator(".hd-name [id]").innerText();
      for (const offset of [-17, 17]) {
        await page.mouse.click(warning.x + warning.width / 2, bounds.y + bounds.height / 2 + offset);
        const sheet = page.getByRole("dialog");
        await sheet.waitFor({ timeout: 5000 });
        assert.equal(await sheet.locator(".hd-name").innerText(), name);
        await page.keyboard.press("Escape");
        // The closing sheet leaves the accessibility tree before it releases focus and pointer input.
        await page.locator("dialog[open]").waitFor({state: "detached"});
      }
    }
  }
}
