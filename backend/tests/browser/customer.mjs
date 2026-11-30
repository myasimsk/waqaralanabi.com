import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import pg from "pg";
import {createServer} from "node:http";

const target=new URL(process.env.TEST_DATABASE_URL);
assert.ok(["localhost","127.0.0.1"].includes(target.hostname),"Use a local test database");
const pool=new pg.Pool({connectionString:target.href});
const schema="wa_browser_"+randomUUID().replaceAll("-","");
target.searchParams.set("options","-c search_path="+schema+",public");
const origin="https://waqar-al-anabi-preview.pages.dev";
Object.assign(process.env,{DATABASE_URL:target.href,DATABASE_SSL:"false",NODE_ENV:"test",LOG_LEVEL:"error",
  PREVIEW_CHECKOUT_ENABLED:"true",COMMERCE_LAUNCH_READY:"false",STOREFRONT_ORIGIN:origin});
const {buildApp}=await import("../../src/app.ts");
const {db}=await import("../../src/db/pool.ts");
const {initializePreviewDatabase}=await import("../../src/db/initialize-preview.ts");
const engines=await import(process.env.WA_PLAYWRIGHT_MODULE||"playwright-core");
const app=await buildApp();
const engine=process.env.WA_BROWSER || "chromium";
assert.ok(["chromium","firefox","webkit"].includes(engine));
const browser=await engines[engine].launch(engine==="chromium"?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"]}:{});
const mime={html:"text/html",js:"application/javascript",css:"text/css",svg:"image/svg+xml",webp:"image/webp",png:"image/png"};
// Serve real HTTP responses so each engine processes session cookies itself.
let testAddress;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost");
    if(url.pathname.startsWith("/api/")){
      const chunks=[];
      for await(const chunk of req)chunks.push(chunk);
      const headers={...req.headers};
      // Model the same-origin Pages proxy while the app retains its staging-only guard.
      if(headers.origin===localOrigin)headers.origin=origin;
      const result=await app.inject({method:req.method,url:url.pathname.slice(4)+url.search,
        headers,remoteAddress:testAddress,payload:chunks.length?Buffer.concat(chunks):undefined});
      res.writeHead(result.statusCode,result.headers);res.end(result.rawPayload);return;
    }
    const name=basename(url.pathname)||"index.html";
    if(!Object.hasOwn(mime,name.split(".").at(-1))){res.writeHead(404).end();return;}
    const data=await readFile(new URL("../../../"+name,import.meta.url));
    res.writeHead(200,{"Content-Type":mime[name.split(".").at(-1)]});res.end(data);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const localOrigin="http://127.0.0.1:"+server.address().port;
try{
  await pool.query('CREATE SCHEMA "'+schema+'"');
  await initializePreviewDatabase();
  for(const width of [390,768,1440]){
    testAddress="192.0.2."+Math.floor(width/10);
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1000,reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    const faults=[];
    page.on("pageerror",error=>faults.push(error.message));
    await page.addInitScript(()=>{window.WA_API_BASE="/api";});
    await page.route("**/*",route=>new URL(route.request().url()).origin===localOrigin?route.continue():route.abort());
    await page.goto(localOrigin+"/?store=pk");
    await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).click();
    const modal=await page.locator("#productOptionsModal").boundingBox();
    assert.ok(modal && modal.x>=0 && modal.y>=0 && modal.x+modal.width<=width+1 && modal.y+modal.height<=901,
      "The product selector must fit the viewport with reduced motion");
    await page.locator("#confirmAddToBag").click();
    await page.locator("#checkoutButton").click();
    const form=page.locator("#waCheckoutForm");
    const email="circle-"+randomUUID()+"@example.test";
    for(const [name,value] of Object.entries({fullName:"Synthetic Customer",email,phone:"03000000000",addressLine1:"123 Example Street",city:"Test City"})){
      await form.locator('[name="'+name+'"]').fill(value);
    }
    await form.locator('[name="region"]').selectOption("Punjab");
    await page.locator("#waReviewQuote").click();
    await page.getByText("Delivery and discount reviewed.").waitFor();
    await page.locator("#waPlaceOrder").click();
    await page.getByRole("button",{name:"Create preview account"}).click();
    const register=page.locator("#waPreviewRegisterForm");
    await register.locator('[name="fullName"]').fill("Synthetic Circle");
    await register.locator('[name="password"]').fill(randomUUID());
    await register.locator('button[type="submit"]').click();
    const content=page.locator("#waAccountContent");
    await content.getByText("Download invoice").waitFor();
    const order=await db.query("SELECT order_number,total_minor,shipping_minor FROM orders WHERE guest_email=$1 AND customer_id IS NOT NULL",[email]);
    assert.equal(order.rowCount,1);
    assert.equal(order.rows[0].shipping_minor,"0");
    await content.getByText(order.rows[0].order_number,{exact:true}).waitFor();
    const invoice=content.getByRole("link",{name:"Download invoice"});
    const invoicePath=await invoice.getAttribute("href");
    const invoiceResult=await page.evaluate(async path=>{
      const response=await fetch(path);return {status:response.status,text:await response.text()};
    },invoicePath);
    assert.equal(invoiceResult.status,200);
    assert.ok(invoiceResult.text.includes(order.rows[0].order_number));
    const tab=name=>page.locator('#waAccountTabs [data-tab="'+name+'"]').click();
    await tab("profile");
    const profile=page.locator("#waProfileForm");
    await profile.locator('[name="fullName"]').fill("Updated QA Customer");
    await profile.locator('button[type="submit"]').click();
    await content.getByText("Your details have been updated.").waitFor();
    await tab("addresses");
    const address=page.locator("#waAddressForm");
    for(const [name,value] of Object.entries({recipientName:"Synthetic QA",phone:"03000000000",addressLine1:"24 Test Street",city:"Test City"})){
      await address.locator('[name="'+name+'"]').fill(value);
    }
    await address.locator('button[type="submit"]').click();
    await content.getByRole("button",{name:"Edit",exact:true}).click();
    await address.locator('[name="city"]').fill("Updated City");
    await address.getByRole("button",{name:"Save address changes"}).click();
    await content.locator(".wa-address-card").getByText(/Updated City/).waitFor();
    await tab("loyalty");
    await content.getByText("No points transactions yet.").waitFor();
    await content.getByText("Simulated store credit is currently disabled.").waitFor();
    await tab("returns");await content.getByText("No delivered, paid orders are eligible right now.").waitFor();
    await tab("wishlist");await content.getByText(/Save a piece from its product options/).waitFor();
    await tab("support");
    await content.getByLabel("Subject").fill("Synthetic delivery check");
    await content.getByLabel("Message").fill("Please confirm the preview order.");
    await content.getByRole("button",{name:"Send to Client Services"}).click();
    await content.getByText("Please confirm the preview order.").waitFor();
    await tab("updates");await content.locator("#waAccountFeedback").waitFor({state:"attached"});
    await page.getByRole("button",{name:"Close account"}).click();
    await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).click();
    await page.getByRole("button",{name:"Save to wishlist"}).click();
    await page.getByRole("button",{name:"Saved to wishlist"}).waitFor();
    await page.locator("#productOptionsClose").click();
    await page.locator(".wa-account-trigger:visible, .wa-mobile-account:visible").first().click();
    await tab("wishlist");
    await content.getByRole("button",{name:"Remove"}).click();
    await content.getByText(/Save a piece from its product options/).waitFor();
    await page.route("**/api/auth/logout",route=>route.fulfill({status:503,json:{message:"Synthetic interruption"}}),{times:1});
    await page.getByRole("button",{name:"Sign out"}).click();
    await content.getByText("Sign-out could not be confirmed. Please try again.").waitFor();
    await page.getByRole("button",{name:"Sign out"}).click();
    await page.locator("#waLoginForm").waitFor();
    assert.equal(await page.evaluate(async path=>(await fetch(path)).status,invoicePath),401);
    assert.deepEqual(faults,[]);
    console.log(width+"px database-backed checkout, registration, order, profile, address edit, loyalty, wallet, support and account tabs passed");
    await page.close();
  }
}finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));await app.close();await db.end();
  await pool.query('DROP SCHEMA "'+schema+'" CASCADE');await pool.end();
}
