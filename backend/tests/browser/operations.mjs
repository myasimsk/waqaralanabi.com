import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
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
  testAddress="192.0.2.181";
  const page=await browser.newPage({viewport:{width:390,height:840}});
  page.setDefaultTimeout(9000);
  await page.addInitScript(()=>{window.WA_API_BASE="/api";});
  await page.route("**/*",r=>new URL(r.request().url()).origin===localOrigin?r.continue():r.abort());
  await page.goto(localOrigin+"/admin.html");
  const by=s=>page.locator(s),accept=()=>page.once("dialog",d=>d.accept());
  await by("#loginEmail").fill("admin@example.test");
  await by("#loginPassword").fill(adminPass);
  await by(".login-submit").click();
  await by("#overviewBody").waitFor();
  const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const width=engine==="chromium"?1440:engine==="firefox"?768:320;
  const guard=async label=>{
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,label);
    assert.deepEqual(faults,[]);
    if(process.env.WA_AXE_PATH){
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:process.env.WA_AXE_PATH});
      const violations=await page.evaluate(async()=> (await window.axe.run("#view-operations",{runOnly:["wcag2a","wcag2aa","wcag21aa"]})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
      assert.deepEqual(violations,[],label);
    }
  };
  await page.setViewportSize({width,height:920});
  const open=name=>width<=720?by("#mobileWorkspace").selectOption(name):by('[data-view="'+name+'"]').click();
  await db.query("INSERT INTO preview_expenses(id,description,category,expense_date,amount_minor) VALUES($1,'Synthetic receipt','supplies',current_date,1000)",[randomUUID()]);
  await open("operations");
  await by("#opsFeedback").filter({hasText:"Updated from preview records"}).waitFor();
  await guard("Operations light");
  const rule=by('[data-rule="orders"]');
  await rule.locator("[name=hours]").fill("17");
  await Promise.all([page.waitForResponse(r=>r.url().endsWith("/admin/operations/rule")&&r.status()===200),rule.locator("button").click()]);
  await by("#opsFeedback").filter({hasText:"Updated from preview records"}).waitFor();
  await rule.locator("[name=hours]").waitFor();
  assert.equal((await db.query("SELECT hours FROM preview_operation_rules WHERE key='orders'")).rows[0].hours,17);
  await by("#opsScan").click();
  await by("#opsHistory").getByText("success",{exact:true}).waitFor();
  const f=by("#opsTaskForm");
  await f.locator("[name=reference]").fill("TEST-001");
  await f.locator("[name=note]").fill("Pack synthetic garment");
  await f.locator("[name=due]").fill("2099-01-01T12:00");
  await f.locator("button").click();
  await by("#opsTasks").getByText("Pack synthetic garment").waitFor();
  await by("#opsTasks input").fill("Synthetic task done");
  await by("#opsTasks form button").click();
  await by("#opsTasks").getByText("Synthetic task done").waitFor();
  // Task rows update before the parallel finance panel finishes refreshing.
  // Wait for the final render before attaching a file to that panel.
  await by("#opsFeedback").filter({hasText:"Updated from preview records"}).waitFor();
  await by("#opsEvidence input").setInputFiles({name:"test.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4 synthetic")});
  assert.equal(await by("#opsEvidence input").evaluate(input=>input.files.length),1);
  const [upload]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/admin/operations/document")&&r.request().method()==="POST"),by("#opsEvidence form button").click()]);
  assert.equal(upload.status(),200,"Synthetic attachment was accepted");
  await by("#opsEvidence").getByRole("link",{name:"Download"}).waitFor();
  await by("#adminTheme").click();
  await guard("Operations dark");

  console.log("Operations browser journeys passed",engine,width);
  // The campaign editor is not part of the inventory/CMS draft snapshot.
  // Declining sign-out must retain its unsaved changes and the active session.
  await open("marketing");
  await by("#campaignEditor summary").click();
  await by("#campaignEditor [name=title]").fill("Unsaved synthetic campaign");
  page.once("dialog",d=>d.dismiss());
  await by("#logoutButton").click();
  assert.equal(await by("#campaignEditor [name=title]").inputValue(),"Unsaved synthetic campaign");
  assert.equal((await page.request.get(localOrigin+"/api/admin/me")).status(),200);
  const ownerLogin=await test("POST","/admin/login",{email:"admin@example.test",password:adminPass});
  const ownerCookies=Object.fromEntries(ownerLogin.cookies.map(c=>[c.name,c.value]));
  const allowed={
    overview:["owner","manager","support","fulfilment"],
    operations:["owner","manager","support","fulfilment"],
    customers:["owner","manager","support"],
    inventory:["owner","manager","support","fulfilment"],
    warehouse:["owner","manager","fulfilment"],
    orders:["owner","manager","support","fulfilment"],
    returns:["owner","manager","support"],support:["owner","manager","support"],
    circle:["owner"],marketing:["owner","manager"],commercial:["owner"],content:["owner","manager"],
    finance:["owner","manager"],staff:["owner"],activity:["owner","manager"],newsletter:["owner","manager"]
  };
  const range="?from=2026-01-01&to=2026-01-31";
  const endpoints={marketing:"marketing"+range,finance:"finance"+range,content:"storefront/content",activity:"audit-logs"};
  const verifyRole=async(role,tab)=>{
    const links=await tab.locator("#mobileWorkspace option").evaluateAll(options=>options.map(o=>o.value));
    assert.deepEqual(links,Object.keys(allowed).filter(k=>allowed[k].includes(role)),role+" navigation");
    for(const [name,roles] of Object.entries(allowed)){
      const res=await tab.request.get(localOrigin+"/api/admin/"+(endpoints[name]||name));
      assert.equal(res.status(),roles.includes(role)?200:403,role+" "+name);
    }
    const overview=await (await tab.request.get(localOrigin+"/api/admin/overview")).json();
    assert.equal(Boolean(overview.revenue),["owner","manager"].includes(role));
    if(role!=="owner"){
      assert.equal((await tab.request.post(localOrigin+"/api/admin/staff",{data:{email:"forbidden@example.test",password:randomUUID(),role:"manager"}})).status(),403);
      assert.equal((await tab.request.patch(localOrigin+"/api/admin/circle",{data:{}})).status(),403);
    }
    console.log(engine,role,"role navigation and 16 real API permission decisions passed");
  };
  await verifyRole("owner",page);
  page.once("dialog",d=>d.accept());
  await by("#logoutButton").click();
  await by("#loginEmail").waitFor();
  assert.equal((await page.request.get(localOrigin+"/api/admin/me")).status(),401);
  await page.close();
  for(const [i,role] of ["manager","support","fulfilment"].entries()){
    const email="master-"+role+"@example.test",password=randomUUID();
    const created=await test("POST","/admin/staff",{email,password,role},ownerCookies);
    const id=created.json().id;
    testAddress="192.0.2."+(190+i);
    const tab=await browser.newPage({viewport:{width,height:920}});
    try{
      await tab.addInitScript(()=>{window.WA_API_BASE="/api";});
      await tab.route("**/*",r=>new URL(r.request().url()).origin===localOrigin?r.continue():r.abort());
      await tab.goto(localOrigin+"/admin.html");
      await tab.locator("#loginEmail").fill(email);await tab.locator("#loginPassword").fill(password);
      await tab.locator(".login-submit").click();await tab.locator("#overviewBody").waitFor();
      await verifyRole(role,tab);
      // Owner revokes this exact synthetic staff session; the next protected call fails.
      await test("PATCH","/admin/staff/"+id,{role,active:false,reason:"Master audit session revocation"},ownerCookies);
      assert.equal((await tab.request.get(localOrigin+"/api/admin/me")).status(),401);
    }finally{await tab.close();}
  }
}finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));await app.close();await db.end();
  await pool.query('DROP SCHEMA "'+schema+'" CASCADE');await pool.end();
}
