import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const { chromium } = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const axe = await readFile(process.env.WA_AXE_SCRIPT || "node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args: ["--no-sandbox"] });
const origin = "http://127.0.0.1:8763";
const mime = { html:"text/html", js:"application/javascript", css:"text/css" };
try {
  for (const [view, theme] of [["/?store=pk","light"], ["/?store=pk","dark"], ["/admin.html","light"],["/admin.html","dark"]]) {
    const page = await browser.newPage({ viewport:{ width:390, height:900 }, hasTouch:true, isMobile:true });
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.port === "4000") return route.fulfill({ status:503, json:{} });
      if (url.origin !== origin) return route.abort();
      const name = url.pathname === "/" ? "index.html" : basename(url.pathname);
      try {
        return await route.fulfill({ contentType:mime[name.split(".").at(-1)] || "application/octet-stream",
          body:await readFile(new URL("../"+name,import.meta.url)) });
      } catch { return route.abort(); }
    });
    await page.addInitScript(value=>localStorage.setItem("wa-theme",value),theme);
    await page.goto(origin+view);
    await page.addScriptTag({ content:axe });
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run({ runOnly:["wcag2a","wcag2aa","wcag21aa"] });
      return result.violations.map(item => ({ id:item.id, elements:item.nodes.map(node => node.target) }));
    });
    assert.deepEqual(violations, [], view);
    console.log(view+" passed the "+theme+" accessibility smoke scan");
    await page.close();
  }
} finally {
  await browser.close();
}
