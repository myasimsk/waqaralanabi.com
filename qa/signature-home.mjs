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
  if (!(path.startsWith("/signature/") || path.startsWith("/lab/") || path.startsWith("/rack/") || ["/script.js","/account.js","/product-photo-pending.svg","/logo.svg", "/logo-white.svg", "/favicon.svg", "/", "/index.html", "/style.css", "/redesign.css", "/account.css", "/mobile-responsive-fix.css", "/storefront.css", "/returns.css"].includes(path))) {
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
  browser=await ({chromium,firefox,webkit})[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args}:engine==='firefox'?{headless:process.env.WA_HEADLESS_FIREFOX==='1',firefoxUserPrefs:{'webgl.force-enabled':true}}:{});
  const products=['polo','pleated-trousers'].map((slug,i)=>({
    id:'test-'+slug,slug,name:i?'Relaxed Pleated Trousers':'Signature Polo Shirt',category:'Men',
    price_minor:i?890000:650000,
    variants:(i?['Brown','Beige','Charcoal','Black']:['Black','Burgundy','White']).flatMap(colour=>
      ['L','S','XL','M'].map(size=>({id:slug+colour+size,colour,size,available:!(colour==='White'&&size==='S'),
       price_minor:i?890000:size==='XL'?660000:650000})))
  }));
  let saved='',mesh=0;
  const errors=[];
  async function visit(width,height,theme='light',path='/?store=pk',fallback=false,missingPhotos=false){
    const page=await browser.newPage({viewport:{width,height},hasTouch:fallback,colorScheme:theme});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({theme,fallback})=>{
      localStorage.setItem('wa-theme',theme);localStorage.setItem('signature-theme',theme);
      window.WA_API_BASE='/api';
      if(fallback)HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{
       apply(target,self,args){return args[0].startsWith('webgl')?null:Reflect.apply(target,self,args)}
      });
    },{theme,fallback});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),p=url.pathname;
      if(url.origin!==base)return route.abort();
      if(p==='/signature/home.css'&&path.endsWith('#shop')){
        // Let the browser navigate to the fragment before the Rack is styled.
        return new Promise(resolve=>setTimeout(resolve,350)).then(()=>route.continue());
      }
      if(p.endsWith('mesh.js'))mesh++;
      if(missingPhotos&&p==='/rack/media/polo-front.webp')return route.abort();
      if(missingPhotos&&p==='/rack/media/pleat-back.webp')return route.abort();
      if(!p.startsWith('/api/'))return route.continue();
      if(p.includes('/wishlist/')&&route.request().method()==='POST')saved=p;
      return route.fulfill({json:p==='/api/catalog'?{products}:p==='/api/checkout/config'?{previewOrdersEnabled:true}:{}});
    });
    await page.goto(base+path);
    if(path==='/?store=pk')await page.locator('wa-rack #sizes button').first().waitFor();
    return page;
  }
  const collection=await visit(390,844,'dark','/?store=pk&category=Men#shop');
  await collection.locator('wa-rack #sizes button').first().waitFor();
  await collection.locator('.product-title a').first().waitFor();
  await collection.waitForFunction(()=>{
    const top=document.querySelector('#collectionTitle').getBoundingClientRect().top;
    return top>=document.querySelector('.site-header').getBoundingClientRect().bottom&&top<innerHeight/2;
  });
  assert.equal(await collection.locator('#filters [data-filter=Men]').getAttribute('aria-pressed'),'true');
  await collection.close();
  console.log(engine,'Delayed Rack styles keep the collection heading in view');
  const page=await visit(390,844);
  const rack=page.locator('wa-rack'),el=s=>rack.locator(s);
  const stage=el('#stage'),wait=ms=>page.waitForTimeout(ms);
  const click=async s=>el(s).click();
  const attr=(s,key='aria-pressed')=>el(s).getAttribute(key);
  assert.equal(mesh,0);
  await page.waitForFunction(()=>performance.getEntriesByName('first-piece').length);
  console.log(engine,'Rack local first photo baseline',JSON.stringify(await page.evaluate(()=>{
    const entries=performance.getEntriesByType('resource').filter(r=>r.name.includes('/rack/media/')||r.name.includes('/signature/'));
    return {firstPieceMs:Math.round(performance.getEntriesByName('first-piece')[0].startTime),rackResources:entries.length,transferBytes:entries.reduce((n,r)=>n+r.transferSize,0)};
  })));
  assert.equal(await el('#price').innerText(),'PKR 6,500');
  await click('#swatches [value=White]');
  assert(await el('#sizes [value=S]').isDisabled());
  await click('#sizes [value=XL]');
  assert.equal(await el('#price').innerText(),'PKR 6,600');
  await stage.scrollIntoViewIfNeeded();
  const box=await stage.boundingBox(),y=box.y+box.height/2;
  const hit=await stage.evaluate((node,y)=>[300,140].map(x=>node.contains(node.getRootNode().elementFromPoint(x,y))),y);
  assert.deepEqual(hit,[true,true],JSON.stringify({box,hit}));
  await page.mouse.move(300,y);await page.mouse.down();
  await page.mouse.move(140,y,{steps:10});
  // Both headings
  // must appear during one captured drag, before release or any snap.
  await el('h2').filter({hasText:'Relaxed Pleated Trousers'}).waitFor({timeout:1200});
  assert.match(await el('h2').innerText(),/Trousers/i);
  await page.mouse.move(299,y,{steps:9});
  await el('h2').filter({hasText:'Signature Polo Shirt'}).waitFor({timeout:1200});
  await wait(140);await page.mouse.up();
  assert.equal(await attr('#sizes [value=XL]'),'true');
  assert.equal(await attr('#swatches [value=White]'),'true');
  assert.equal(await attr('#inspect'),'false');
  await stage.press('ArrowRight');await wait(900);
  await click('#inspect');await click('#flip');await wait(850);
  assert.equal(await el('#flip span').textContent(),'Show front');
  assert.equal(mesh,0);
  await click('#model');await page.waitForFunction(()=>document.querySelector("wa-rack").shadowRoot.querySelector("#model").textContent!=="Loading…");await wait(700);
  const mode=await attr('#stage','data-renderer');
  assert.equal(mesh,1);
  if(mode==='mesh'){
    await stage.press('ArrowRight');await wait(800);
    assert.notEqual(Number(await attr('#stage','data-angle'))%180,0);
    await click('#model');
  }else assert(await el('#model').isDisabled());
  await stage.press('Escape');assert.equal(await attr('#inspect'),'false');
  await stage.press('ArrowLeft');await wait(850);
  await click('#save');await wait(350);
  assert.equal(saved,'/api/account/wishlist/test-polo');
  await click('#details');
  assert.equal(await page.locator('[data-option-size=XL]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-option-size=L]').click();
  const href=await page.locator('a.product-page-link').getAttribute('href');
  assert.match(href,/colour=White&size=L/);
  await page.keyboard.press('Escape');await wait(400);
  assert.equal(await attr('#sizes [value=L]'),'true');
  await click('#add');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('wa-preview-bag'))),[{id:'test-polo',color:'White',size:'L',qty:1}]);
  await page.goto(new URL(href,base).href);
  await page.locator('[data-option-size=L]').waitFor();
  assert.equal(await page.locator('[data-option-size=L]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-option-color=White]').getAttribute('aria-pressed'),'true');
  assert.equal(await rack.count(),0);
  await page.close();
  const phone=await visit(375,760,'dark','/?store=pk',true);
  const touchStage=phone.locator('wa-rack #stage');
  await touchStage.tap({position:{x:186,y:145}});
  assert.equal(await phone.locator('wa-rack #inspect').getAttribute('aria-pressed'),'true');
  await phone.locator('wa-rack #inspect').tap();
  if(engine==='chromium'){
    const cdp=await phone.context().newCDPSession(phone);
    const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y}]});
    await touch('touchStart',300,278);await touch('touchMove',135,280);await touch('touchEnd');
    await phone.locator('wa-rack h2').filter({hasText:'Trousers'}).waitFor();
    await touch('touchStart',151,335);await touch('touchMove',149,160);await touch('touchEnd');
    await phone.waitForFunction(()=>scrollY>10);
    assert.equal(await phone.locator('wa-rack #inspect').getAttribute('aria-pressed'),'false');
    await phone.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  }
  await phone.emulateMedia({reducedMotion:'reduce'});
  await phone.locator('wa-rack #model').click();
  await phone.locator('wa-rack #model:disabled').waitFor();
  await phone.locator("wa-rack #note").filter({hasText:"3D unavailable"}).waitFor();
  assert.equal(await phone.locator('wa-rack #stage').getAttribute('data-renderer'),'photographs');
  assert.match(await phone.locator('wa-rack #note').textContent(),/unavailable/);
  await phone.locator('wa-rack #inspect').click();
  const layouts=[[320,660],[360,780],[375,812],[390,844],[393,852],[414,896],[430,932],[480,840],[600,900],[768,1024],[820,1180],[1024,768],[1280,900],[1440,900],[1536,900],[1920,1080],[844,390],[915,412]];
  for(const [width,height] of layouts){
    await phone.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      await phone.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
      await phone.locator('wa-rack #next').click();
      await phone.waitForTimeout(115);
      const result=await phone.locator('wa-rack').evaluate(host=>{
        const root=host.shadowRoot;
        const buttons=Array.from(root.querySelectorAll('button')).filter(b=>b.offsetWidth);
        return {dark:root.querySelector('.room').classList.contains('dark'),
          overflow:document.documentElement.scrollWidth>innerWidth+1,
          clipped:buttons.filter(b=>b.getBoundingClientRect().right>innerWidth+1||b.getBoundingClientRect().left< -1||b.offsetHeight<40).map(b=>b.id||b.value)};
      });
      assert.deepEqual(result,{dark:theme==='dark',overflow:false,clipped:[]},width+' '+JSON.stringify(result));
    }
  }
  await phone.close();
  const failures=await visit(390,844,'light','/?store=pk',true,true);
  const failureRack=failures.locator('wa-rack');
  await failureRack.locator('#photo-status').filter({hasText:'Garment photo unavailable'}).waitFor();
  assert.match(await failureRack.locator('#help').textContent(),/Use left and right arrows/);
  // Two rapid next actions must advance two slots, even before the snap frame.
  await failureRack.locator('#next').evaluate(button=>{button.click();button.click()});
  await failures.waitForFunction(()=>document.querySelector('wa-rack').shadowRoot.querySelector('#stage').getAttribute('aria-busy')==='false');
  assert.match(await failureRack.locator('h2').textContent(),/Polo/);
  await failureRack.locator('#next').click();
  await failureRack.locator('h2').filter({hasText:'Trousers'}).waitFor();
  await failureRack.locator('#flip').click();
  await failureRack.locator('#photo-status').filter({hasText:'Back photo unavailable · Showing front'}).waitFor();
  assert.equal(await failureRack.locator('#details').isEnabled(),true);
  await failureRack.locator('#flip').click();
  await failureRack.locator('#photo-status').waitFor({state:'hidden'});
  await failures.close();
  console.log(engine,'Missing front/back photos, stable help, and rapid navigation passed');
  assert.deepEqual(errors,[]);
  console.log(engine,'Signature homepage passed. Requested 3D:',mode,'and forced fallback, exact bag, wishlist, details, reversal, keyboard,',layouts.length*2,'layouts');
}finally{await browser?.close();server.close()}
