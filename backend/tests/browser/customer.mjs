import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import pg from "pg";

const target=new URL(process.env.TEST_DATABASE_URL);
assert.ok(["localhost","127.0.0.1"].includes(target.hostname),"Use a local test database");
const pool=new pg.Pool({connectionString:target.href});
const schema="wa_browser_"+randomUUID().replaceAll("-","");
await pool.query('CREATE SCHEMA "'+schema+'"');
target.searchParams.set("options","-c search_path="+schema+",public");
const origin="https://waqar-al-anabi-preview.pages.dev";
Object.assign(process.env,{DATABASE_URL:target.href,DATABASE_SSL:"false",NODE_ENV:"test",LOG_LEVEL:"error",
  PREVIEW_CHECKOUT_ENABLED:"true",COMMERCE_LAUNCH_READY:"false",STOREFRONT_ORIGIN:origin});
const {buildApp}=await import("../../src/app.ts");
const {db}=await import("../../src/db/pool.ts");
const {initializePreviewDatabase}=await import("../../src/db/initialize-preview.ts");
const {chromium}=await import(process.env.WA_PLAYWRIGHT_MODULE||"playwright-core");
const app=await buildApp();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"]});
const mime={html:"text/html",js:"application/javascript",css:"text/css",svg:"image/svg+xml",webp:"image/webp",png:"image/png"};
try{
  await initializePreviewDatabase();
  for(const width of [390,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1000,reducedMotion:"reduce"});
    page.setDefaultTimeout(9000);
    const faults=[];
    page.on("pageerror",error=>faults.push(error.message));
    await page.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.startsWith("/api/")){
        const response=await app.inject({method:req.method(),url:url.pathname.slice(4)+url.search,
          headers:await req.allHeaders(),payload:req.postData()??undefined,remoteAddress:"192.0.2."+Math.floor(width/10)});
        const headers=Object.fromEntries(Object.entries(response.headers).map(([k,v])=>[k,String(v)]));
        delete headers["content-length"];
        return route.fulfill({status:response.statusCode,headers,body:response.rawPayload});
      }
      const name=basename(url.pathname)||"index.html";
      try{return route.fulfill({contentType:mime[name.split(".").at(-1)]||"application/octet-stream",body:await readFile(new URL("../../../"+name,import.meta.url))});}
      catch{return route.abort();}
    });
    await page.goto(origin+"/?store=pk");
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
    assert.deepEqual(faults,[]);
    console.log(width+"px database-backed checkout, registration, order, profile, address edit, loyalty, wallet, support and account tabs passed");
    await page.close();
  }
}finally{
  await browser.close();await app.close();await db.end();
  await pool.query('DROP SCHEMA "'+schema+'" CASCADE');await pool.end();
}
