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
  if (!(path.startsWith("/signature/") || path.startsWith("/lab/") || path.startsWith("/rack/") || ["/logo.svg", "/logo-white.svg", "/favicon.svg", "/", "/index.html", "/style.css", "/redesign.css", "/account.css", "/mobile-responsive-fix.css", "/storefront.css", "/returns.css"].includes(path))) {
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
try{
  const args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'];
  browser=await ({chromium,firefox,webkit})[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args}:engine==='firefox'?{headless:false,firefoxUserPrefs:{'webgl.force-enabled':true}}:{});
  for(const room of ['gallery','volume','fallback']){
    const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'light'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith(base+'/')||r.url().includes('/api/'))errors.push(r.url())});
    if(room==='fallback')await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl'?null:get.call(this,kind,...args)};
    });
    await page.goto(base+'/signature/'+(room==='gallery'?room:'volume')+'/');
    const stage=page.locator('#stage');
    const wait=()=>page.waitForFunction(()=>document.querySelector('#stage').getAttribute('aria-busy')==='false');
    await wait();
    const mesh=await stage.getAttribute('data-renderer')==='mesh';
    console.log(engine,room,mesh?'mesh':'photographs');
    if(room==='volume')assert.ok(mesh);
    if(room!=='volume')assert.ok(!mesh);
    if(room!=='gallery'&&!mesh)assert.match(await page.textContent('#disclosure'),/unavailable/);
    if(room==='fallback'){await page.click('#flip');await wait();assert.equal(await page.textContent('#hint'),'Back view');assert.deepEqual(errors,[]);await page.close();continue}
    const heading=async name=>page.waitForFunction(name=>document.querySelector('h2').textContent===name,name);
    const polo='The Club Polo',pants='The Pleat Trouser';
    await page.mouse.move(310,287);await page.mouse.down();await page.mouse.move(143,287,{steps:6});await heading(pants);
    await page.mouse.move(306,287,{steps:4});await heading(polo);
    await page.mouse.move(142,287,{steps:5});await heading(pants);
    await page.waitForTimeout(165);await page.mouse.up();await wait();
    assert.equal(await page.textContent('#inspect span'),'Inspect piece');
    assert.equal(await page.textContent('h2'),pants);
    await page.click('#sizes button:nth-child(3)');await page.click('#swatches button:nth-child(2)');
    await stage.press('Enter');await wait();assert.equal(await page.textContent('#inspect span'),'Return to rail');
    if(mesh){
      assert.ok((await page.getAttribute('canvas','data-triangles')).split(',').every(x=>+x>10000));
      await stage.press('ArrowRight');await wait();assert.equal(await stage.getAttribute('data-angle'),'23');
      await page.mouse.move(90,329);await page.mouse.down();await page.mouse.move(216,328,{steps:6});await page.mouse.up();await wait();
      assert.ok(+await stage.getAttribute('data-angle')>100);
      await page.click('#flip');await wait();assert.equal(+await stage.getAttribute('data-angle')%360,0);
    }
    await page.click('#flip');await wait();
    assert.equal(await page.textContent('#flip span'),'Show front');
    if(mesh)assert.equal(Math.abs(+await stage.getAttribute('data-angle')%360),180);
    else await page.waitForFunction(()=>[...document.images].some(i=>i.src.endsWith('pleat-back.webp')&&i.naturalWidth>0));
    await page.keyboard.press('Escape');await wait();await page.click('#prev');await wait();await heading(polo);
    await page.mouse.click(353,312);await wait();await heading(pants);
    assert.equal(await page.textContent('#sizes [aria-pressed=true]'),'L');
    assert.equal(await page.textContent('#tone'),'Slate');
    await page.emulateMedia({reducedMotion:'reduce'});
    for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390],[768,1024],[1024,768],[1440,900]]){
      await page.setViewportSize({width,height});
      for(let t=0;t<2;t++){
        await page.click('#theme');
        assert.equal(await page.evaluate(()=>document.body.classList.contains('dark')),!t);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('button')].every(b=>b.offsetWidth>=44&&b.offsetHeight>=44)),room+width);
      }
    }
    if(engine==='chromium'){
      const mobile=await browser.newPage({viewport:{width:390,height:744},isMobile:true,hasTouch:true});
      await mobile.goto(base+'/signature/'+room+'/');
      await mobile.waitForFunction(()=>performance.getEntriesByName('first-piece').length);
      const session=await mobile.context().newCDPSession(mobile);
      const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',{x:316,y:256});await touch('touchMove',{x:135,y:257});await touch('touchEnd');
      await mobile.waitForFunction(()=>document.querySelector('h2').textContent==='The Pleat Trouser');
      await mobile.waitForFunction(()=>document.querySelector('#stage').getAttribute('aria-busy')==='false');
      await touch('touchStart',{x:92,y:256});
      for(let i=1;i<=5;i++)await touch('touchMove',{x:92+i*33,y:256});
      await touch('touchEnd');
      await mobile.waitForFunction(()=>document.querySelector('#stage').getAttribute('aria-busy')==='false');
      assert.equal(await mobile.textContent('h2'),polo);
      await touch('touchStart',{x:198,y:370});await touch('touchMove',{x:195,y:290});await touch('touchMove',{x:195,y:150});await touch('touchEnd');
      await mobile.waitForFunction(()=>scrollY>20);
      assert.equal(await mobile.textContent('#inspect span'),'Inspect piece');
      assert.equal(await mobile.textContent('h2'),polo);
      await mobile.close();
    }
    assert.deepEqual(errors,[]);console.log(engine,room,'passed');await page.close();
  }
}finally{await browser?.close();server.close()}
