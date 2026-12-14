import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
const { chromium, firefox, webkit } = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine = process.env.WA_BROWSER || "chromium";
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml"};
const server = createServer(async (request, response) => {
  const requested = new URL(request.url, "http://localhost").pathname;
  const baseline = requested.startsWith("/before/") && process.env.WA_RACK_BASELINE;
  const path = baseline ? requested.slice("/before".length) : requested;
  if (!(path.startsWith("/rack/") || ["/logo.svg", "/logo-white.svg", "/favicon.svg", "/", "/index.html", "/style.css", "/redesign.css", "/account.css", "/mobile-responsive-fix.css", "/storefront.css", "/returns.css"].includes(path))) {
    response.writeHead(404).end(); return;
  }
  const name = resolve((baseline || ".") + path + (path.endsWith("/") ? "index.html" : ""));
  try {
    const bytes = await readFile(name);
    response.writeHead(200, {"Content-Type":types[extname(name)]});
    response.end(bytes);
  } catch { response.writeHead(404).end(); }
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
    {name:"wide",width:1920,height:1080,touch:false},
    {name:"desktop",width:1440,height:900,touch:false},
    {name:"laptop",width:1024,height:768,touch:false},
    {name:"tablet",width:768,height:1024,touch:true},
    {name:"small-phone",width:320,height:720,touch:true},
    {name:"compact",width:375,height:667,touch:true},
    {name:"phone",width:390,height:844,touch:true},
    {name:"large-phone",width:430,height:932,touch:true},
    {name:"landscape",width:844,height:390,touch:true},
    {name:"short-landscape",width:667,height:375,touch:true},
  ]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({
      viewport:{width:profile.width,height:profile.height}, hasTouch:profile.touch,
      isMobile:profile.touch && engine !== "firefox", colorScheme,
      reducedMotion:profile.name === "small-phone" ? "reduce" : "no-preference",
    });
    await page.addInitScript(mode => localStorage.setItem("wa-theme", localStorage.getItem("wa-theme") || mode), colorScheme);
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push(request.url()));
    const response = await page.goto(base + "/rack/",{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200);
    await page.waitForFunction(() => [...document.querySelectorAll(".garment img")].length === 12 &&
      [...document.querySelectorAll(".garment img")].every(image => image.complete && image.naturalWidth > 0));
    const piece = () => page.locator("#piece-title").textContent();
    assert.equal(await piece(), "The Studio Shirt");
    assert.equal(await page.locator("html").getAttribute("data-theme"), colorScheme);
    const noOverflow = () => page.evaluate(width => document.documentElement.scrollWidth <= width + 1, profile.width);
    assert.ok(await noOverflow(), "Initial horizontal overflow");
    assert.equal(await page.locator("header.site-header").count(),1);
    assert.equal(await page.locator("footer.site-footer").count(),1);
    assert.equal(await page.locator("#stage .rack-details").count(),1);
    assert.equal(await page.locator("#piece-price").textContent(),"PKR 6,200");
    assert.equal(await page.locator(".hero-clean").count(),0);
    assert.equal(await page.getByRole("link", {name:"Shop the collection",exact:true}).getAttribute("href"),"/?store=pk#shop");
    assert.equal(await page.locator("#lookbook.rack-editorial-ready").count(),0);
    assert.equal(await page.locator(".rack-editorial-product").count(),3);
    assert.equal(await page.locator(".rack-editorial-product button").count(),3);
    assert.equal(await page.locator("#story h2").innerText().then(text => text.replace(/\s+/g," ")), "PEOPLE NOT TRENDS.");
    assert.ok(!requests.some(url => url.includes("/showroom.webp")));
    assert.equal(await page.locator("meta[name=robots]").getAttribute("content"),"noindex,nofollow");
    async function controlsFit() {
      const issues = await page.locator("#stage").evaluate(stage => {
        const details = stage.querySelector(".rack-details").getBoundingClientRect();
        const zone = stage.querySelector(".rack-rail-zone").getBoundingClientRect();
        if (!(zone.right <= details.left + 1 || zone.bottom <= details.top + 1)) return ["Rail obscures product controls"];
        const bounds = stage.getBoundingClientRect();
        const controls = [...stage.querySelectorAll("button:not(.garment):not([hidden]),a.rack-below")].map(node => ({
          label:node.getAttribute("aria-label") || node.textContent.trim() || node.id,
          rect:node.getBoundingClientRect(),
        }));
        // Account for fractional CSS grid coordinates at adjoining edges.
        const tolerance = .05;
        return controls.flatMap(({rect,label},i) => {
          const errors = [];
          if (rect.height + tolerance < 44 || rect.width + tolerance < 44) errors.push(`${label} is ${rect.width}×${rect.height}`);
          if (rect.left < bounds.left - tolerance || rect.right > bounds.right + tolerance ||
              rect.bottom > bounds.bottom + tolerance) errors.push(`${label} exceeds the hero`);
          for (const other of controls.slice(i+1)) {
            const r = other.rect;
            const overlap = Math.min(rect.right,r.right)-Math.max(rect.left,r.left) > tolerance &&
              Math.min(rect.bottom,r.bottom)-Math.max(rect.top,r.top) > tolerance;
            if (overlap) errors.push(`${label} overlaps ${other.label}`);
          }
          return errors;
        });
      });
      assert.deepEqual(issues,[],"Hero geometry or control sizing");
    }
    await controlsFit();
    async function capture(state) {
      if (screenshotDir && engine === "chromium" && ["desktop","phone","landscape"].includes(profile.name)) {
        if (profile.name === "landscape" && state === "rack") {
          await page.locator("#stage").screenshot({path:`${screenshotDir}/wa-rack-landscape-${colorScheme}-full-hero.png`,animations:"disabled"});
          await page.evaluate(() => scrollTo({top:0,behavior:"instant"}));
        }
        await page.screenshot({path:`${screenshotDir}/wa-rack-${profile.name}-${colorScheme}-${state}.png`,animations:"disabled"});
      }
    }
    if (profile.width <= 700) {
      assert.ok(await page.locator("#bagOpen svg").isVisible());
      assert.ok(await page.locator(".mobile-app-nav").isVisible());
      await page.getByRole("button",{name:"Open menu",exact:true}).click();
      assert.ok(await page.locator("#mobileMenu").getByRole("link",{name:"Women",exact:true}).isVisible());
      await page.getByRole("button",{name:"Close menu",exact:true}).press("Escape");
      assert.equal(await page.locator("#menuToggle").getAttribute("aria-expanded"),"false");
    }
    await page.waitForFunction(() => document.querySelector("#arc").hasAttribute("d"));
    const hookError = await page.evaluate(() => {
      const zone = document.querySelector(".rack-rail-zone").getBoundingClientRect();
      const arc = document.querySelector("#arc");
      const active = document.querySelector(".garment[aria-current=true]").getBoundingClientRect();
      const crown = arc.getPointAtLength(arc.getTotalLength()/2);
      return Math.abs(active.top + active.height * 11/512 - zone.top + 6 - crown.y);
    });
    assert.ok(hookError < 2, "Studio Shirt hook displaced from rail: " + hookError);
    if (profile.name === "phone") {
      await page.locator("#details").click();
      const options = page.locator("#direct-options");
      await options.getByRole("button",{name:"XL",exact:true}).click();
      await options.getByRole("button",{name:"Sand",exact:true}).click();
      await page.locator(".rack-dialog-close").click();
      await page.locator("#sample-dialog").waitFor({state:"hidden"});
      assert.equal(await page.locator("#sizes [aria-pressed=true]").textContent(),"XL");
      assert.equal(await page.locator("#colour-name").textContent(),"Sand");
      await page.locator("#sizes").getByText("M",{exact:true}).click();
      await page.locator("#colours button").first().click();
    }
    await capture("rack");
    await page.locator(".garment[aria-current=true]").focus();
    await page.keyboard.press("Home");
    await page.getByRole("button", {name:"Next garment"}).click();
    await page.waitForFunction(() => document.querySelector("#stage").dataset.motion === "rest");
    assert.equal(await piece(), "The Studio Shirt");
    const hero = page.getByRole("button", {name:"The Studio Shirt",exact:true});
    const separation = () => page.evaluate(() => {
      const active = document.querySelector(".garment[aria-current=true]");
      const centre = el => { const b = el.getBoundingClientRect(); return b.x+b.width/2; };
      const m = new DOMMatrix(getComputedStyle(active).transform);
      return [512*Math.hypot(m.a,m.b),centre(active.nextElementSibling)-centre(active)];
    });
    const waitForPull = target => page.waitForFunction(value =>
      Number(document.querySelector("#stage").style.getPropertyValue("--pull")) === value,target);
    await waitForPull(0);
    const resting = await separation();
    await hero.click();
    await waitForPull(1);
    const drawn = await separation();
    assert.ok(drawn[0] > resting[0]*1.1 && drawn[1] > resting[1],"Inspection brings the shirt forward and parts adjacent hangers");
    assert.equal(await page.locator(".garment .hook path:first-child[d]").count(),6);
    await page.getByRole("button", {name:"Show back"}).click();
    assert.match(await hero.getAttribute("class"), /\bback\b/);
    await page.getByRole("button", {name:"Show front"}).click();
    assert.doesNotMatch(await hero.getAttribute("class"), /\bback\b/);
    await page.getByRole("button", {name:"Sand"}).click();
    assert.equal(await page.locator("#colour-name").textContent(), "Sand");
    await page.getByRole("button", {name:"XL",exact:true}).click();
    assert.equal(await page.getByRole("button", {name:"XL",exact:true}).getAttribute("aria-pressed"), "true");
    assert.ok(await noOverflow(), "Selected horizontal overflow");
    await controlsFit();
    await page.locator("#return").scrollIntoViewIfNeeded();
    await capture("selected");
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("button", {name:"Return to rack"}).count(), 0);
    assert.equal(await hero.evaluate(node => node === document.activeElement), true);
    await waitForPull(0);
    assert.ok(Math.abs((await separation())[0]-resting[0])<1,"Return restores browsing scale");
    await page.keyboard.press("Home");
    assert.equal(await piece(), "The Club Polo");
    const zone = page.locator(".rack-rail-zone");
    await zone.scrollIntoViewIfNeeded();
    const stage = page.locator("#stage");
    const box = await zone.boundingBox();
    const pitch = Math.min(245, Math.max(70, box.width * .235));
    const start = box.x + box.width * .66, y = box.y + box.height * .53;
    const send = (type, x, clientY = y) => stage.evaluate((node, args) => {
      const target = node.querySelector(".garment[aria-current=true]");
      target.dispatchEvent(new PointerEvent(args.type,{bubbles:true,pointerType:"touch",button:0,
        isPrimary:true,pointerId:33,clientX:args.x,clientY:args.clientY}));
    },{type,x,clientY});
    const rest = () => page.waitForFunction(() => document.querySelector("#stage").dataset.motion === "rest");
    const transform = () => page.locator(".garment").first().evaluate(node => getComputedStyle(node).transform);
    const initial = await transform();
    if (profile.name === "desktop") await capture("interaction-01-ready");
    if (profile.touch) await send("pointerdown",start);
    else { await page.mouse.move(start,y); await page.mouse.down(); }
    const drag = x => profile.touch ? send("pointermove",x) : page.mouse.move(x,y);
    await drag(start - pitch * .25);
    await page.waitForFunction(t => getComputedStyle(document.querySelector(".garment")).transform !== t,initial);
    assert.equal(await piece(),"The Club Polo");
    await drag(start - pitch * .75);
    assert.equal(await piece(),"The Studio Shirt");
    if (profile.name === "desktop") await capture("interaction-02-held");
    assert.match(await page.locator("#piece-description").innerText(),/button-through/);
    assert.equal(await page.locator("#colour-name").textContent(),"Sand");
    assert.equal(await page.locator("#piece-price").innerText(),"PKR 6,200");
    assert.equal(await page.getByRole("button", {name:"XL",exact:true}).getAttribute("aria-pressed"),"true");
    assert.match(await page.locator("#rack-status").innerText(),/Club Polo/);
    await drag(start - pitch * 2.1);
    assert.equal(await piece(),"The After Hours Crew");
    await page.waitForTimeout(120);
    if (profile.touch) await send("pointerup",start-pitch*2.1);
    else await page.mouse.up();
    await rest();
    assert.ok(await page.locator("#view").isVisible(),"Dragging opened inspection");
    if (profile.name === "desktop") await capture("interaction-03-snapped");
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
    await page.locator(".garment[aria-current=true]").focus();
    await page.keyboard.press("Home");
    // Interrupt a horizontal wheel settle from the empty rail area.
    await zone.evaluate(node => node.dispatchEvent(new WheelEvent("wheel",{bubbles:true,deltaX:42,deltaY:0})));
    await stage.evaluate(node => {
      const zone = node.querySelector(".rack-rail-zone");
      const event = (type,x) => new PointerEvent(type,{bubbles:true,isPrimary:true,pointerId:81,button:0,clientX:x,clientY:110});
      zone.dispatchEvent(event("pointerdown",240));
      zone.dispatchEvent(event("pointermove",50));
      zone.dispatchEvent(event("pointercancel",50));
    });
    await rest();
    assert.notEqual(await piece(),"The Club Polo");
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
    await page.keyboard.press("ArrowLeft");
    assert.equal(await piece(),"The Pleat Trouser");
    await page.locator("#view").click();
    assert.ok(await page.locator("#rotate").isVisible(), "Inspect button must open the trouser after cancellation on " + profile.name);
    await waitForPull(1);
    await capture("trouser");
    await page.waitForFunction(() => {
      const zone = document.querySelector(".rack-rail-zone").getBoundingClientRect();
      const piece = document.querySelector(".garment[aria-current=true]").getBoundingClientRect();
      return piece.height > 0 && piece.top + piece.height * (498/512) <= zone.bottom - 2;
    });
    await page.keyboard.press("Escape");
    await zone.scrollIntoViewIfNeeded();
    await page.keyboard.press("Home");
    if (!profile.touch) {
      await page.mouse.move(start,y);
      await page.mouse.wheel(pitch*1.2,0);
      await page.waitForFunction(() => document.querySelector("#piece-title").textContent === "The Studio Shirt");
      await rest();
      const before = await piece();
      const scrollStart = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0,box.height*.75);
      await page.waitForFunction(scrollStart => scrollY > scrollStart + 30,scrollStart);
      assert.equal(await piece(),before);
      assert.ok(await page.locator("#view").isVisible());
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

      const before = await piece();
      const scrollStart = await page.evaluate(() => scrollY);
      await touch("touchStart",start,y);
      await touch("touchMove",start,y-40);
      await touch("touchMove",start,y-140);
      await touch("touchEnd",0,0);
      await page.waitForFunction(scrollStart => scrollY > scrollStart + 20,scrollStart);
      assert.equal(await piece(),before);
    }
    if (["desktop","tablet","phone"].includes(profile.name)) {
      const filters = page.locator(".rack-filter-panel summary");
      await filters.click();
      await page.locator("#sample-search").fill("missing piece");
      assert.match(await page.locator("#sample-results").innerText(),/No samples/);
      await page.locator("#sample-reset").click();
      assert.equal(await page.locator("#sample-grid article").count(),3);
      if (profile.name === "phone") {
        assert.equal(await page.locator(".mobile-app-nav .app-nav-item").count(),5);
        assert.ok(await page.locator("#sample-grid .reverse-study").isVisible());
      }
      await page.locator("#sample-sort").selectOption("high");
      assert.match(await page.locator("#sample-grid article").first().innerText(),/Pleat Trouser/);
      await page.locator("#sample-colour").selectOption("Cream");
      assert.equal(await page.locator("#sample-grid article").count(),1);
      const sample = page.getByRole("button",{name:"Explore sample The Studio Shirt"});
      await sample.click();
      assert.ok(await page.locator("#sample-dialog").isVisible());
      assert.deepEqual(await page.locator("#sample-detail-size option").allTextContents(),["S","M","L","XL"]);
      assert.equal(await page.locator("#sample-search").evaluate(input => getComputedStyle(input).fontSize),"16px");
      assert.ok(await noOverflow());
      assert.ok(await page.locator("#sample-dialog").evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth + 1));
      await page.locator("#sample-flip").click();
      assert.match(await page.locator("#sample-photo").getAttribute("src"),/shirt-back/);
      assert.match(await page.locator("#study-view").textContent(), /Back/);
      await page.locator("#study-zoom").click();
      assert.ok(await page.locator(".study-image").evaluate(el => el.scrollWidth > el.clientWidth));
      await page.locator("#study-zoom").click();
      assert.equal(await page.locator("#study-zoom").getAttribute("aria-pressed"),"false");
      if (screenshotDir && engine === "chromium") {
        await page.screenshot({path:`${screenshotDir}/product-${profile.name}-${colorScheme}.png`,animations:"disabled"});
      }
      await page.keyboard.press("Escape");
      // Dialog close and focus restoration can finish after key dispatch.
      await page.locator("#sample-dialog").waitFor({state:"hidden",timeout:4000});
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Explore sample The Studio Shirt", null, {timeout:4000});
      await page.locator("#sample-reset").click();
      await filters.click();
    }
    await page.locator("#explore").evaluate(section => scrollTo(0, section.offsetTop - innerHeight * .34));
    await page.waitForFunction(() => document.querySelector("#explore").getBoundingClientRect().top < innerHeight / 2);
    await capture("scroll");
    const alternate = colorScheme === "light" ? "Switch to dark mode" : "Switch to light mode";
    await page.getByRole("button", {name:alternate,exact:true}).click();
    const changed = colorScheme === "light" ? "dark" : "light";
    assert.equal(await page.locator("html").getAttribute("data-theme"), changed);
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), changed);
    if (profile.name === "small-phone") {
      assert.equal(await page.locator(".garment").first().evaluate(item => getComputedStyle(item).transitionDuration), "0s");
    }
    assert.deepEqual(errors, []);
    assert.ok(requests.every(url => !url.includes("/api/") &&
      !/\/(script|account)\.js[?]/.test(url) &&
      [base,"https://fonts.googleapis.com","https://fonts.gstatic.com","https://images.unsplash.com"].some(origin => url.startsWith(origin+"/"))));
    console.log(`${engine} ${profile.name} ${colorScheme} passed`);
    await page.close();
  }

  if (screenshotDir && process.env.WA_RACK_BASELINE) {
    for (const [profile,width,height] of [["desktop",1440,900],["tablet",768,1024],["mobile",390,844]]) {
      for (const mode of ["light","dark"]) {
        for (const [state,path] of [["before","/before/rack/"],["after","/rack/"]]) {
          const page = await browser.newPage({viewport:{width,height},reducedMotion:"reduce",hasTouch:profile!=="desktop"});
          await page.addInitScript(mode => localStorage.setItem("wa-theme",mode),mode);
          await page.goto(base+path,{waitUntil:"domcontentloaded"});
          await page.locator("#piece-title").waitFor({state:"visible"});
          await page.locator("#siteFooter").scrollIntoViewIfNeeded();
          await page.locator("#explore").scrollIntoViewIfNeeded();
          if (state === "after") {
            await page.waitForFunction(() => getComputedStyle(document.querySelector("#menswear")).backgroundImage.startsWith("url("));
          }
          await page.locator("#lookbook").scrollIntoViewIfNeeded();
          await page.waitForFunction(() => document.querySelector("#lookbook").classList.contains("rack-editorial-ready"));
          await page.waitForLoadState("load");
          await page.evaluate(async () => {
            const backgrounds = [...document.querySelectorAll(".category-tile,.look-frame")].map(node =>
              getComputedStyle(node,node.matches(".look-frame") ? "::before" : null).backgroundImage);
            const images = backgrounds.map(value => value.match(/^url\("(.*?)"\)$/)?.[1]).filter(Boolean);
            await Promise.race([Promise.allSettled(images.map(url => {
              const img = new Image();
              img.src = url;
              return img.decode();
            })),new Promise(resolve => setTimeout(resolve,5000))]);
          });
          await page.evaluate(() => scrollTo(0,0));
          await page.screenshot({path:`${screenshotDir}/full-${profile}-${mode}-${state}.png`,fullPage:true,animations:"disabled"});
          await page.close();
        }
      }
    }
  }
} finally {
  await browser?.close();
  server.close();
}
