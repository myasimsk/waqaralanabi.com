import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
const { chromium, firefox, webkit } = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine = process.env.WA_BROWSER || "chromium";
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (!(path.startsWith("/rack/") || ["/logo-white.svg", "/favicon.svg", "/", "/index.html"].includes(path))) {
    response.writeHead(404).end(); return;
  }
  const name = resolve("." + path + (path.endsWith("/") ? "index.html" : ""));
  try {
    response.writeHead(200, {"Content-Type":types[extname(name)]});
    response.end(await readFile(name));
  } catch { response.end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
const base = "http://127.0.0.1:" + server.address().port;
const screenshotDir = process.env.WA_RACK_SCREENSHOTS;
try {
  if (screenshotDir) await mkdir(screenshotDir, {recursive:true});
  const media = [];
  for (const id of ["polo", "shirt", "sweatshirt"]) {
    for (const face of ["front", "back"]) media.push((await readFile(`rack/media/${id}-${face}.webp`)).length);
  }
  assert.ok(media.reduce((sum, bytes) => sum + bytes, 0) < 750_000, "Garment media budget");
  browser = await ({chromium, firefox, webkit})[engine].launch(engine === "chromium" ? {executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"]} : {});
  for (const profile of [
    {name:"desktop",width:1440,height:900,touch:false},
    {name:"small-phone",width:320,height:720,touch:true},
    {name:"phone",width:390,height:844,touch:true},
    {name:"landscape",width:844,height:390,touch:true},
  ]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({
      viewport:{width:profile.width,height:profile.height}, hasTouch:profile.touch,
      isMobile:profile.touch && engine !== "firefox", colorScheme,
      reducedMotion:profile.name === "small-phone" ? "reduce" : "no-preference",
    });
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push(request.url()));
    await page.goto(base + "/rack/");
    await page.waitForFunction(() => [...document.querySelectorAll(".garment img")].length === 6 &&
      [...document.querySelectorAll(".garment img")].every(image => image.complete && image.naturalWidth > 0));
    const piece = () => page.locator("#piece-name").textContent();
    assert.equal(await piece(), "The Club Polo");
    assert.equal(await page.locator("html").getAttribute("data-theme"), colorScheme);
    const noOverflow = () => page.evaluate(width => document.documentElement.scrollWidth <= width + 1, profile.width);
    assert.ok(await noOverflow(), "Initial horizontal overflow");
    assert.equal(await page.getByRole("link", {name:"Storefront", exact:true}).getAttribute("href"), "/?store=pk");
    async function capture(state) {
      if (screenshotDir && engine === "chromium" && ["desktop","phone"].includes(profile.name)) {
        await page.screenshot({path:`${screenshotDir}/wa-rack-${profile.name}-${colorScheme}-${state}.png`,fullPage:true,animations:"disabled"});
      }
    }
    await capture("rack");
    await page.getByRole("button", {name:"Next garment"}).click();
    assert.equal(await piece(), "The Studio Shirt");
    const hero = page.getByRole("button", {name:"The Studio Shirt",exact:true});
    await hero.click();
    await page.getByRole("button", {name:"Show back"}).click();
    assert.match(await hero.getAttribute("class"), /\bback\b/);
    await page.getByRole("button", {name:"Show front"}).click();
    assert.doesNotMatch(await hero.getAttribute("class"), /\bback\b/);
    await page.getByRole("button", {name:"Sand"}).click();
    assert.equal(await page.locator("#colour-name").textContent(), "Sand");
    await page.getByRole("button", {name:"XL",exact:true}).click();
    assert.equal(await page.getByRole("button", {name:"XL",exact:true}).getAttribute("aria-pressed"), "true");
    assert.ok(await noOverflow(), "Selected horizontal overflow");
    await capture("selected");
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("button", {name:"Return to rack"}).count(), 0);
    assert.equal(await hero.evaluate(node => node === document.activeElement), true);
    await page.keyboard.press("Home");
    assert.equal(await piece(), "The Club Polo");
    await page.locator("#stage").scrollIntoViewIfNeeded();
    if (profile.touch) {
      await page.locator("#stage").evaluate(stage => {
        for (const [type,x] of [["pointerdown",170],["pointermove",145],["pointermove",75],["pointerup",75]]) {
          stage.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:"touch",button:0,isPrimary:true,pointerId:22,clientX:x,clientY:100}));
        }
      });
      assert.equal(await piece(), "The Studio Shirt");
      await page.getByRole("button", {name:"Next garment"}).click();
      assert.equal(await piece(), "The After Hours Crew");
      await page.getByRole("button", {name:"Previous garment"}).click();
      assert.equal(await piece(), "The Studio Shirt");
    } else {
      const stage = await page.locator("#stage").boundingBox();
      const x = stage.x + stage.width * .78, y = stage.y + stage.height * .54;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x - 85,y,{steps:6});
      await page.mouse.up();
      assert.equal(await piece(), "The Studio Shirt");
      await page.mouse.wheel(0,150);
      await page.waitForFunction(() => document.querySelector("#piece-name").textContent === "The After Hours Crew");
    }
    const alternate = colorScheme === "light" ? "Dark mode" : "Light mode";
    await page.getByRole("button", {name:alternate,exact:true}).click();
    const changed = colorScheme === "light" ? "dark" : "light";
    assert.equal(await page.locator("html").getAttribute("data-theme"), changed);
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), changed);
    if (profile.name === "small-phone") {
      assert.equal(await page.locator(".garment").first().evaluate(item => getComputedStyle(item).transitionDuration), "0s");
    }
    assert.deepEqual(errors, []);
    assert.ok(requests.every(url => url.startsWith(base) && !url.includes("/api/")));
    console.log(`${engine} ${profile.name} ${colorScheme} passed`);
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
