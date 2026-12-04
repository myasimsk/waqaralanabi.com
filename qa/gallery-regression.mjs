import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const engines=await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine=process.env.WA_BROWSER||"chromium";
const browser=await engines[engine].launch(engine==="chromium"?{args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{});
const id='cb3dcc98-dc76-48fa-badb-74ae737d03d7';
const product={id,name:'Test Wishlist Shirt',category:'Unisex',price_minor:780000,currency:'PKR',available:true,is_active:true,uploaded_photos:[{id:'black',colour:'Black',alt_text:'Black synthetic photo'},{id:'burgundy',colour:'Burgundy',alt_text:'Burgundy synthetic photo'},{id:'burgundy-back',colour:'Burgundy',alt_text:'Burgundy back synthetic photo'}],variants:['Black','Burgundy','Cream'].map(colour=>({colour,size:'M',available:true}))};
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390&&engine!=="firefox"});
  let saved=false;
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin==='https://waqar-al-anabi-preview.pages.dev'&&!u.pathname.startsWith('/api/')){
    const file=u.pathname==='/'?'index.html':u.pathname.slice(1);
    const type=file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream';
    try{return await route.fulfill({contentType:type,body:await readFile(new URL('../'+file,import.meta.url))});}
    catch{return route.abort();}
   }
   u.pathname=u.pathname.replace(/^\/api\//,'/');
   const customer={fullName:'Synthetic Customer',email:'preview@example.test'};
   if(u.pathname==='/checkout/config')return route.fulfill({json:{previewOrdersEnabled:true}});
   if(u.pathname==='/catalog')return route.fulfill({json:{products:[product]}});
   if(['/auth/me','/account/profile'].includes(u.pathname))return route.fulfill({json:{customer}});
   if(u.pathname==='/account/orders')return route.fulfill({json:{orders:[]}});
   if(u.pathname==='/account/addresses')return route.fulfill({json:{addresses:[]}});
   if(u.pathname==='/account/loyalty')return route.fulfill({json:{loyalty:{}}});
   if(u.pathname==='/account/wishlist/'+id){
    saved=route.request().method()==='POST';
    return route.fulfill({json:{saved}});
   }
   if(u.pathname==='/account/wishlist')return route.fulfill({json:{products:saved?[product]:[]}});
   return route.abort();
  });
  await page.goto('https://waqar-al-anabi-preview.pages.dev/?store=pk');
  await page.getByRole('button',{name:'View Test Wishlist Shirt details'}).click();
  assert.match(await page.locator('#activeProductImage').getAttribute('src'),/black$/);
  await page.locator('[data-option-color="Burgundy"]').click();
  assert.match(await page.locator('#activeProductImage').getAttribute('src'),/burgundy$/);
  await page.locator('.product-zoom-trigger').click();
  assert.match(await page.locator('#productViewerImage').getAttribute('src'),/burgundy$/);
  assert.equal(await page.locator('#productPhotoViewer').evaluate(dialog=>dialog.open&&dialog.contains(document.activeElement)),true);
  assert.equal(await page.locator('#productViewerImage').getAttribute('alt'),'Burgundy synthetic photo');
  if(width===390){
   const stage=page.locator('#productViewerImage').locator('..');
   const gesture=(type,touches,changedTouches=[])=>stage.evaluate((target,{type,touches,changedTouches})=>{
    const points=xs=>xs.map(clientX=>({clientX,clientY:160}));
    const event=new Event(type,{bubbles:true,cancelable:true});
    Object.defineProperties(event,{touches:{value:points(touches)},changedTouches:{value:points(changedTouches)}});
    target.dispatchEvent(event);
   },{type,touches,changedTouches});
   await gesture('touchstart',[240]);
   await gesture('touchmove',[130]);
   await gesture('touchend',[],[130]);
   assert.match(await page.locator('#productViewerImage').getAttribute('src'),/burgundy-back$/);
   await gesture('touchstart',[120,160]);
   await gesture('touchmove',[100,180]);
   assert.equal(await page.locator('#productViewerZoom').getAttribute('aria-pressed'),'true');
   await gesture('touchend',[],[100,180]);
   await page.locator('#productViewerZoom').click();
   for(let tap=0;tap<2;tap++){
    await gesture('touchstart',[140]);
    await gesture('touchend',[],[140]);
   }
  }else await page.locator('#productViewerZoom').click();
  assert.equal(await page.locator('#productViewerZoom').getAttribute('aria-pressed'),'true');
  await page.locator('#productPhotoViewer').getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await page.locator('#productPhotoViewer').evaluate(dialog=>dialog.open),false);
  await page.locator('[data-option-color="Cream"]').click();
  await page.getByText('Photos for Cream are coming soon.').waitFor();
  assert.equal(await page.locator('#activeProductImage').count(),0);
  await page.locator('[data-option-color="Burgundy"]').click();
  await page.locator('#confirmAddToBag').click();
  assert.match(await page.locator('.bag-line img').getAttribute('src'),/burgundy$/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(engine+' '+width+'px colour galleries, zoom, missing photo and bag image passed');
 }
}finally{await browser.close();}
