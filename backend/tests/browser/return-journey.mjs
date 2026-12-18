import {pack} from "../packing.mjs";
import {verifyControlRoom} from "./control-journey.mjs";
import assert from "node:assert/strict";
import {randomUUID,randomBytes} from "node:crypto";

// Run only inside the local PostgreSQL browser harness, never on Pages.
export async function verifyReturnJourney({browser,engine,localOrigin,app}){
  assert.equal(new URL(localOrigin).hostname,"127.0.0.1");
  const adminPass=randomUUID();
  process.env.PREVIEW_ADMIN_PASSWORD=adminPass;
  process.env.REFUND_BANK_ENCRYPTION_SECRET=randomBytes(32).toString("hex");
  const {initializePreviewAdmin}=await import("../../src/db/initialize-preview.ts");
  await initializePreviewAdmin();
  delete process.env.PREVIEW_ADMIN_PASSWORD;
  const test=async (method,url,payload,cookies)=>{
    const r=await app.inject({method,url,payload,cookies});
    if(r.statusCode>=300)throw Error(url+" "+r.statusCode);
    return r;
  };
  const admin=await test("POST","/admin/login",{email:"admin@example.test",password:adminPass});
  const cookies=Object.fromEntries(admin.cookies.map(c=>[c.name,c.value]));
  const products=(await test("GET","/catalog")).json().products;
  const polo=products.find(p=>p.slug==="polo");
  const delivery=async number=>{
    for(const status of ["processing","shipped","delivered"]){
      if(status==="shipped")await pack(app,cookies,number);
      await test("PATCH","/admin/orders/"+number+"/status",{status,reason:"Synthetic fulfilment"},cookies);
    }
  };
  const email="member@example.test",fullName="Synthetic Member",password=randomUUID(),accessToken=randomBytes(32).toString("hex");
  const start=(await test("POST","/checkout/orders",{email,fullName,phone:"03000000000",addressLine1:"123 Sample Street",city:"Test City",countryCode:"PK",paymentMethod:"cod",idempotencyKey:randomUUID(),previewClaimSecret:accessToken,items:[{variantId:polo.variants[0].id,quantity:2}]})).json();
  const orderNumber=start.order.orderNumber;
  await test("POST","/auth/register/preview",{email,fullName,password,orderNumber,accessToken});
  await delivery(orderNumber);
  const width=engine==="webkit"?320:engine==="firefox"?768:1440;
  await verifyControlRoom({browser,engine,width,localOrigin,adminPass,test,polo,cookies});
  const page=await browser.newPage({viewport:{width,height:930},hasTouch:width<900,reducedMotion:"reduce"});
  page.setDefaultTimeout(9500);
  await page.addInitScript(theme=>{window.WA_API_BASE="/api";localStorage.setItem("wa-theme",theme);},width===768?"light":"dark");
  await page.route("**/*",r=>new URL(r.request().url()).origin===localOrigin?r.continue():r.abort());
  const by=s=>page.locator(s),tab=t=>by("#waAccountTabs [data-tab="+t+"]").click(),wait=t=>by("#waAccountContent").getByText(t).first().waitFor();
  const update=async t=>{await tab("orders");await tab("returns");await wait(t);};
  await page.goto(localOrigin+"/?store=pk");
  await by(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
  await by("#waLoginForm [name=email]").fill(email);await by("#waLoginForm [name=password]").fill(password);await by("#waLoginForm button").click();
  await tab("returns");
  const file=async kind=>{
    await by("[data-return-item]").selectOption("1");
    for(const input of await by("[data-side]").all())await input.setInputFiles({name:"front.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/alUAAAAASUVORK5CYII=","base64")});
    if(kind==="exchange"){
      await by("#waReturnForm [name=kind]").selectOption("exchange");
      await by("[data-product]").selectOption({label:polo.name});
      const v=polo.variants[1];
      await by("[data-colour]").selectOption(v.colour);await by("[data-size]").selectOption(v.id);
    }else await by("#waReturnForm [name=refundMethod]").selectOption("money");
    await by("#waReturnForm [name=reason]").fill("Synthetic fit test");
    await by("#waReturnForm [name=condition]").check();
    console.log(kind,await by("#waReturnEstimate").innerText());
    const posted=page.waitForResponse(r=>r.request().method()==="POST"&&r.url().endsWith("/account/returns"));
    await by("#waReturnForm [type=submit]").click();
    const response=await posted;
    assert.equal(response.status(),201,await response.text());
    const {id}=await response.json();
    await wait(/Awaiting review/);
    return async(action,bankRevision)=>{await test("PATCH","/admin/returns/"+id,{action,bankRevision,note:"Synthetic inspection",shippingMinor:action==="approve"&&kind==="exchange"?0:undefined},cookies);return id};
  };
  const exchange=await file("exchange");
  await exchange("approve");await update(/rider’s tracking/);
  await exchange("receive");await update(/Awaiting physical inspection/);
  const id=await exchange("inspect_pass");await update(/Inspection passed/);
  const replacement=(await test("GET","/admin/returns",undefined,cookies)).json().requests.find(r=>r.id===id).replacement_order_number;
  await delivery(replacement);
  await exchange("complete");await update(/Replacement status · delivered/);
  await by("#waReturnOrder").selectOption({label:orderNumber});
  const refund=await file("refund");
  for(const action of ["approve","receive","inspect_pass"])await refund(action);
  const refundId=await refund("authorize_refund");
  await update(/Refund authorized/);
  await by("[data-bank-form]").locator("..").locator("summary").click();
  for(const [k,v] of Object.entries({bank:"Example Bank",holder:"Test Member",account:"000001234567",confirmation:"000001234567"}))await by("[data-bank-form] [name="+k+"]").fill(v);
  await by("[data-bank-form] button").click();await wait(/account ending 4567/);
  const bank=await test("POST","/admin/returns/"+refundId+"/bank-details",undefined,cookies);
  await refund("complete",bank.json().revision);await update(/Refund recorded/);
  assert(await by("#waAccountContent").evaluate(x=>x.scrollWidth<=x.clientWidth+1));
  await by("#waSignOut").click();await by("#waLoginForm").waitFor();
  await page.close();
  console.log(engine,width,"exchange, inspection, delivery and simulated monetary refund passed");
}
