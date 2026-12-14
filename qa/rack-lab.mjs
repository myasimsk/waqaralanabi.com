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
  if (!(path.startsWith("/lab/") || path.startsWith("/rack/") || ["/logo.svg", "/logo-white.svg", "/favicon.svg", "/", "/index.html", "/style.css", "/redesign.css", "/account.css", "/mobile-responsive-fix.css", "/storefront.css", "/returns.css"].includes(path))) {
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
try {
  browser=await ({chromium,firefox,webkit})[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-gpu']}:{});
  for(const room of ['orbit','gallery','private']){
    // Keep mouse drag independent of touch emulation and compatibility mouse events.
    const profile={viewport:{width:390,height:844},colorScheme:'light'};
    const mouse=await browser.newPage(profile);
    const page=await browser.newPage({...profile,hasTouch:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(!r.url().startsWith(base+'/')||r.url().includes('/api/'))errors.push(r.url())});
    mouse.on('pageerror',err=>errors.push(err.message));
    await mouse.goto(base+'/lab/'+room+'/');
    await mouse.waitForFunction(()=>performance.getEntriesByName('first-piece').length);
    const initial=await mouse.textContent('h2');
    await mouse.mouse.move(315,270);await mouse.mouse.down();
    await mouse.mouse.move(180,270,{steps:9});
    await mouse.waitForFunction(title=>document.querySelector('h2').textContent!==title,initial,{timeout:3000});
    assert.equal(await mouse.textContent('h2'),room==='gallery'?'The After Hours Crew':'The Studio Shirt');
    await mouse.mouse.move(55,270,{steps:6});
    await mouse.waitForFunction(title=>document.querySelector('h2').textContent===title,room==='gallery'?'The Field Overshirt':'The After Hours Crew');
    await mouse.waitForTimeout(160);await mouse.mouse.up();
    await mouse.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-busy')==='false');
    assert.equal(await mouse.textContent('#inspect'),'Inspect piece');
    assert.equal(await mouse.textContent('h2'),room==='gallery'?'The Field Overshirt':'The After Hours Crew');
    await mouse.close();
    console.log(engine,room,'mouse passed');
    await page.goto(base+'/lab/'+room+'/');
    await page.waitForFunction(()=>performance.getEntriesByName('first-piece').length);
    await page.waitForFunction(()=>performance.getEntriesByType("resource").filter(e=>e.name.includes("-front.webp")).length===6);
    const title=()=>page.textContent('h2');
    const stage=page.locator("canvas");

    if(room==="private"){
      await page.touchscreen.tap(289,174);await page.waitForFunction(()=>document.querySelector("h2").textContent==="The Pleat Trouser");
      await stage.press("Home");await page.waitForFunction(()=>document.querySelector("canvas").getAttribute("aria-busy")==="false");
    }
    const rest=()=>page.waitForFunction(()=>document.querySelector('canvas').getAttribute('aria-busy')==='false');
    await stage.press('End');await rest();await stage.press('ArrowLeft');await rest();
    assert.equal(await title(),'The Pleat Trouser');
    await page.locator('#colours button').last().tap();await page.locator('#sizes button').nth(1).tap();
    await page.tap('#inspect');await page.tap('#flip');
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('pleat-back.webp')));
    assert.equal(await page.textContent('#mode'),'Back view');
    await page.keyboard.press('Escape');
    await page.click('#next');await rest();await page.click('#prev');await rest();
    assert.equal(await page.textContent('#sizes [aria-pressed=true]'),'M');
    assert.equal(await page.textContent('#colours span'),'Slate');
    await page.emulateMedia({reducedMotion:'reduce'});
    for(const [width,height] of [[320,568],[375,667],[430,932],[844,390],[768,1024],[1440,900]]){
      await page.setViewportSize({width,height});
      for(let j=0;j<2;j++){
        await page.click('#theme');
        assert.equal(await page.evaluate(()=>document.body.classList.contains('dark')),!j);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&(document.querySelector('#colours').getBoundingClientRect().right<=document.querySelector('#sizes').getBoundingClientRect().left+1||document.querySelector('#colours').getBoundingClientRect().bottom<=document.querySelector('#sizes').getBoundingClientRect().top)),room+' '+width);
      }
    }
    await stage.press('Home');await rest();await stage.press('Enter');assert.equal(await page.textContent('#mode'),'Front view');
    await stage.press('Escape');await stage.press('ArrowLeft');await rest();
    assert.equal(await title(),room==='orbit'?'The Day Tee':'The Club Polo');
    if(engine==='chromium'){
      await page.setViewportSize({width:390,height:740});await page.evaluate(()=>scrollTo(0,0));
      const cdp=await page.context().newCDPSession(page);
      const send=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await send('touchStart',{x:310,y:290});await send('touchMove',{x:165,y:290});await send('touchEnd');await rest();
      assert.equal(await title(),room==='orbit'?'The Club Polo':'The Studio Shirt');
      const item=await title();
      await send('touchStart',{x:200,y:320});await send('touchMove',{x:200,y:250});await send('touchMove',{x:200,y:120});await send('touchEnd');
      await page.waitForFunction(()=>scrollY>20);assert.equal(await title(),item);assert.equal(await page.textContent('#inspect'),'Inspect piece');
    }
    assert.deepEqual(errors,[]);console.log(engine,room,'passed');await page.close();
  }
}finally{await browser?.close();server.close()}
