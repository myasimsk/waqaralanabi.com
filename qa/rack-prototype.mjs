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
  for (const id of ["polo", "shirt", "sweatshirt","field","pleat","tee"]) {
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
    await page.waitForFunction(() => [...document.querySelectorAll(".garment img")].length === 12 &&
      [...document.querySelectorAll(".garment img")].every(image => image.complete && image.naturalWidth > 0));
    const piece = () => page.locator("#piece-title").textContent();
    assert.equal(await piece(), "The Studio Shirt");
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
    await page.locator(".garment[aria-current=true]").focus();
    await page.keyboard.press("Home");
    await page.getByRole("button", {name:"Next garment"}).click();
    await page.waitForFunction(() => document.querySelector("#stage").dataset.motion === "rest");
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
    const stage = page.locator("#stage");
    const box = await stage.boundingBox();
    const pitch = Math.min(245, Math.max(70, box.width * .235));
    const start = box.x + box.width * .66, y = box.y + box.height * .50;
    const send = (type, x, clientY = y) => stage.evaluate((node, args) => {
      const target = node.querySelector(".garment[aria-current=true]");
      target.dispatchEvent(new PointerEvent(args.type,{bubbles:true,pointerType:"touch",button:0,
        isPrimary:true,pointerId:33,clientX:args.x,clientY:args.clientY}));
    },{type,x,clientY});
    const rest = () => page.waitForFunction(() => document.querySelector("#stage").dataset.motion === "rest");
    const transform = () => page.locator(".garment").first().evaluate(node => getComputedStyle(node).transform);
    const initial = await transform();
    if (profile.touch) await send("pointerdown",start);
    else { await page.mouse.move(start,y); await page.mouse.down(); }
    const drag = x => profile.touch ? send("pointermove",x) : page.mouse.move(x,y);
    await drag(start - pitch * .25);
    await page.waitForFunction(t => getComputedStyle(document.querySelector(".garment")).transform !== t,initial);
    assert.equal(await piece(),"The Club Polo");
    await drag(start - pitch * .75);
    assert.equal(await piece(),"The Studio Shirt");
    assert.match(await page.locator("#piece-description").innerText(),/button-through/);
    assert.equal(await page.locator("#colour-name").innerText(),"Sand");
    await drag(start - pitch * 2.1);
    assert.equal(await piece(),"The After Hours Crew");
    await page.waitForTimeout(120);
    if (profile.touch) await send("pointerup",start-pitch*2.1);
    else await page.mouse.up();
    await rest();
    assert.ok(await page.locator("#view").isVisible(),"Dragging opened inspection");
    assert.match(await page.locator("#counter").innerText(),/03 \/ 06/);
    // A quick release projects the destination beyond the dragged distance.
    // Dispatch a short flick in one browser task. Driver round trips between
    // samples would also simulate a hold, deliberately disabling momentum.
    const flick = await stage.evaluate((node,{start,pitch,y}) => {
      const button = node.querySelector(".garment[aria-current=true]");
      const trace = [];
      for (const [type,x] of [["pointerdown",start],["pointermove",start-pitch*.45],["pointerup",start-pitch*.45]]) {
        const event = new PointerEvent(type,{bubbles:true,pointerType:"touch",button:0,
          isPrimary:true,pointerId:33,clientX:x,clientY:y});
        button.dispatchEvent(event);
        trace.push([type,event.isPrimary,event.timeStamp,node.dataset.motion]);
      }
      return trace;
    },{start,pitch,y});
    assert.equal(flick[1][3],"drag",JSON.stringify(flick));
    await rest();
    if (profile.name !== "small-phone") assert.notEqual(await piece(),"The After Hours Crew",JSON.stringify(flick));
    else assert.equal(await piece(),"The After Hours Crew");
    const current = await piece();
    await send("pointerdown",start);
    await send("pointermove",start-4,y+55);
    await send("pointercancel",start-4,y+55);
    await rest();
    assert.equal(await piece(),current);
    await send("pointerdown",start);
    await send("pointermove",start+pitch*.8);
    await send("pointercancel",start+pitch*.8);
    await rest();
    assert.notEqual(await piece(),current);
    await page.locator(".garment[aria-current=true]").focus();
    await page.keyboard.press("End");
    assert.equal(await piece(),"The Day Tee");
    assert.equal(await page.locator("#sizes button").count(),3);
    await page.keyboard.press("Home");
    if (!profile.touch) {
      await page.mouse.move(start,y);
      await page.mouse.wheel(pitch*1.2,0);
      await page.waitForFunction(() => document.querySelector("#piece-title").textContent === "The Studio Shirt");
      await rest();
    }
    if (profile.name === "phone" && engine === "chromium") {
      const cdp = await page.context().newCDPSession(page);
      async function touch(type,x,y) {
        await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
      }
      await touch("touchStart",start,y);
      await touch("touchMove",start-45,y+1);
      await touch("touchMove",start-140,y+2);
      await touch("touchEnd",0,0);
      await rest();
      assert.notEqual(await piece(),"The Club Polo");
      assert.ok(await page.locator("#view").isVisible());
      // Provide a scrollable document even on tall phone viewports.
      await page.addStyleTag({content:"body{padding-bottom:500px}"});
      const before = await piece();
      await touch("touchStart",start,y);
      await touch("touchMove",start,y-40);
      await touch("touchMove",start,y-140);
      await touch("touchEnd",0,0);
      await page.waitForFunction(() => scrollY > 0);
      assert.equal(await piece(),before);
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
