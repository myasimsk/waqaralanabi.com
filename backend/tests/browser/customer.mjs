import {verifyReturnJourney} from "./return-journey.mjs";
import {verifyCustomerJourney} from "./customer-journey.mjs";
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
    const name=/^[/]signature[/][a-z]+[.](js|css)$/.test(url.pathname)
      ? url.pathname.slice(1) : basename(url.pathname)||"index.html";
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
  const accounts=[];
  for(const width of [390,768,1440]){
    testAddress="192.0.2."+Math.floor(width/10);
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1000,reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    const faults=[];
    page.on("pageerror",error=>faults.push(error.message));
    await page.addInitScript(()=>{window.WA_API_BASE="/api";});
    await page.route("**/*",route=>new URL(route.request().url()).origin===localOrigin?route.continue():route.abort());
    await page.goto(localOrigin+"/?store=pk");
    const account=await verifyCustomerJourney(page,width);accounts.push(account);
    const {email,number}=account;
    const order=await db.query("SELECT order_number,shipping_minor FROM orders WHERE guest_email=$1 AND customer_id IS NOT NULL",[email]);
    assert.equal(order.rowCount,1);
    assert.equal(order.rows[0].order_number,number);
    assert.equal(order.rows[0].shipping_minor,"0");
    assert.deepEqual(faults,[]);
    console.log(width+"px database-backed checkout, registration, order, profile, address edit, loyalty, wallet, support and account tabs passed");
    await page.close();
  }
  testAddress="192.0.2.180";
  await verifyReturnJourney({browser,engine,localOrigin,app});
  // Separate real sessions and records. Neither fixture may access the other.
  const sessions=[];
  for(const [i,account] of accounts.slice(0,2).entries()){
    const res=await app.inject({method:"POST",url:"/auth/login",payload:{email:account.email,password:account.password},remoteAddress:"192.0.2."+(201+i)});
    assert.equal(res.statusCode,200);
    sessions.push(Object.fromEntries(res.cookies.map(c=>[c.name,c.value])));
  }
  const invoke=(i,method,url,payload)=>app.inject({method,url,payload,cookies:sessions[i],remoteAddress:"192.0.2."+(201+i)});
  for(const i of [0,1]){
    const other=1-i,number=accounts[other].number;
    const get=async(path)=>(await invoke(other,"GET",path)).json();
    const address=(await get("/account/addresses")).addresses[0];
    const ticket=(await get("/account/support")).tickets[0];
    assert.ok(address?.id&&ticket?.id);
    for(const path of ["/account/orders/"+number,"/account/orders/"+number+"/invoice","/account/support/"+ticket.id]){
      assert.equal((await invoke(i,"GET",path)).statusCode,404,path);
    }
    assert.equal((await invoke(i,"PATCH","/account/addresses/"+address.id,{city:"Cross account attempt"})).statusCode,404);
    assert.equal((await invoke(i,"DELETE","/account/addresses/"+address.id)).statusCode,404);
    const list=(await invoke(i,"GET","/account/orders")).json();
    assert.ok(list.orders.some(o=>o.order_number===accounts[i].number));
    assert.ok(!list.orders.some(o=>o.order_number===number));
    assert.ok(!(await invoke(i,"GET","/account/addresses")).json().addresses.some(a=>a.id===address.id));
    assert.ok(!(await invoke(i,"GET","/account/support")).json().tickets.some(t=>t.id===ticket.id));
    assert.equal((await invoke(i,"GET","/admin/customers")).statusCode,401);
  }
  const notification=(await db.query("SELECT id FROM customer_notifications WHERE customer_id=(SELECT id FROM customers WHERE email='member@example.test') LIMIT 1")).rows[0];
  const photo=(await db.query("SELECT id,request_id FROM order_return_photos LIMIT 1")).rows[0];
  assert.ok(notification?.id&&photo?.id);
  assert.equal((await invoke(0,"PATCH","/account/notifications/"+notification.id)).statusCode,404);
  assert.ok(!(await invoke(0,"GET","/account/notifications")).json().notifications.some(n=>n.id===notification.id));
  assert.ok(!(await invoke(0,"GET","/account/returns")).json().requests.some(r=>r.id===photo.request_id));
  assert.equal((await invoke(0,"GET","/admin/returns/"+photo.request_id+"/photos/"+photo.id)).statusCode,401);
  assert.equal((await invoke(0,"DELETE","/account/returns/"+photo.request_id+"/bank-details")).statusCode,404);
  assert.equal((await invoke(0,"GET","/account/store-credit")).json().enabled,false);
  console.log(engine,"two real customer sessions: order, invoice, address, ticket, notification and return/photo isolation passed");
}finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));await app.close();await db.end();
  await pool.query('DROP SCHEMA "'+schema+'" CASCADE');await pool.end();
}
