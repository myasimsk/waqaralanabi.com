import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import pg from "pg";
import {pack} from "./packing.mjs";

test("Warehouse receiving, segregation, dispatch and return to origin are atomic", {skip:!process.env.TEST_DATABASE_URL},async()=>{
  const target=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(["localhost","127.0.0.1"].includes(target.hostname));
  const setup=new pg.Pool({connectionString:target.href});
  const schema="warehouse_"+randomUUID().replaceAll("-","");
  target.searchParams.set("options","-c search_path="+schema+",public");
  Object.assign(process.env,{DATABASE_URL:target.href,DATABASE_SSL:"false",NODE_ENV:"test",LOG_LEVEL:"error",
    PREVIEW_CHECKOUT_ENABLED:"true",COMMERCE_LAUNCH_READY:"false",STOREFRONT_ORIGIN:"https://waqar-al-anabi-preview.pages.dev"});
  const {buildApp}=await import("../src/app.ts");
  const {db}=await import("../src/db/pool.ts");
  const {initializePreviewAdmin,initializePreviewDatabase}=await import("../src/db/initialize-preview.ts");
  const app=await buildApp();
  try{
    await setup.query("CREATE SCHEMA "+schema);
    await initializePreviewDatabase();
    const password=randomUUID();
    process.env.PREVIEW_ADMIN_PASSWORD=password;
    await initializePreviewAdmin();
    delete process.env.PREVIEW_ADMIN_PASSWORD;
    const call=async(url,cookies,payload,expected=200,method=payload?"POST":"GET")=>{
      const r=await app.inject({url,cookies,payload,method});
      assert.equal(r.statusCode,expected,url+" "+(r.statusCode===expected?"":r.body.slice(0,110)));
      return r;
    };
    const login=async email=>Object.fromEntries((await call("/admin/login",undefined,{email,password})).cookies.map(c=>[c.name,c.value]));
    const owner=await login("admin@example.test");
    for(const role of ["support","fulfilment"])await call("/admin/staff",owner,{role,email:role+"@example.test",password},201);
    const staff=await login("fulfilment@example.test"),support=await login("support@example.test");
    const url="/admin/warehouse", read=async(c=owner)=>(await call(url,c)).json();
    const post=(body,c=owner,expected=200)=>call(url,c,{id:randomUUID(),...body},expected);
    await call(url,undefined,undefined,401);
    await call(url,support,undefined,403);
    const variant=(await read()).stock[0].id;
    const row=async()=>(await read()).stock.find(v=>v.id===variant);
    const supplier=randomUUID(),purchase=randomUUID(),note="Inspected sample units";
    await post({action:"supplier",id:supplier,name:"Sample Mill",kind:"manufacturer",contact:"Test"});
    const order={action:"purchase",id:purchase,supplier,reference:"PO-101",lines:[{variant,cost:250000,quantity:6}]};
    await post(order,staff,403);await post(order);await post({...order,id:randomUUID()},owner,409);
    assert.equal((await read(staff)).lines[0].cost,null);
    const stored=await row();
    await post({action:"store",variant,bin:"North / 1",revision:stored.revision},staff);
    const receipt={action:"receive",purchase,variant,note,expected:0,reference:"GR-1",quantity:4,damaged:1};
    const race=async(payload,c)=>Promise.all([1,2].map(()=>app.inject({url,method:"POST",cookies:c,payload:{...payload,id:randomUUID()}})))
      .then(rr=>assert.deepEqual(rr.map(r=>r.statusCode).sort(),[200,409]));
    await race(receipt,staff);
    await post({...receipt,quantity:1,expected:4},owner,409);
    await post({...receipt,reference:"GR-2",expected:4},owner,409);
    await post({...receipt,reference:"GR-2",quantity:1,damaged:0,expected:4},owner);
    await post({action:"close",purchase,note:"One unit short"});
    await post({...receipt,reference:"GR-3",quantity:1,expected:5},owner,409);
    const received=await row();
    assert.deepEqual([received.hand,received.damaged,received.bin],[14,1,"North / 1"]);
    const damage={action:"damage",variant,quantity:1,note,revision:received.revision};
    await post(damage,staff,403);
    await post(damage);
    await post(damage,owner,409);
    await call("/admin/inventory/variants/"+variant+"/stock",owner,{reason:note,stockOnHand:20,expectedStockOnHand:14},409,"PATCH");
    const payload={email:"qa@example.test",fullName:"Test Member",phone:"03000000000",addressLine1:"123 Test Street",
      city:"Test City",countryCode:"PK",paymentMethod:"cod",idempotencyKey:randomUUID(),items:[{variantId:variant,quantity:2}]};
    const number=(await call("/checkout/orders",undefined,payload,201)).json().order.orderNumber;
    assert.equal((await row()).held,2);
    await post({...damage,quantity:12,revision:(await row()).revision},owner,409);
    const status=(status,expected=200)=>call("/admin/orders/"+number+"/status",staff,
      {status,reason:note,tracking:status==="shipped"?{courier:"Simulated",number:"TEST-1234"}:undefined},expected,"PATCH");
    await status("processing");await status("shipped",409);
    const lines=(await read()).queue.find(o=>o.number===number).lines.map(({id,quantity})=>({id,quantity}));
    await post({action:"pack",number,lines,note},staff,409);
    await post({action:"pick",number,lines:[{...lines[0],quantity:1}],note},staff,409);
    await post({action:"pick",number,lines,note},support,403);
    await pack(app,staff,number);
    await status("shipped");
    assert.equal((await row()).hand,11);
    const flow=action=>post({action,number,note},staff);
    await flow("fail");await status("delivered",409);await flow("retry");await flow("fail");await flow("rto");
    const inspect={action:"inspect",number,note,lines:lines.map(l=>({...l,damaged:1}))};
    await post(inspect,staff,403);await race(inspect,owner);
    await status("delivered",409);
    const final=await row();
    assert.deepEqual([final.hand,final.held,final.damaged],[12,0,3]);
    assert.equal((await db.query("SELECT status FROM payments")).rows[0].status,"failed");
    assert.equal((await db.query("SELECT count(*)::int AS n FROM admin_audit_logs WHERE action='warehouse.inspect'")).rows[0].n,1);
    assert.equal((await read()).receipts.length,2);
    await call(url+"/movements",staff,undefined,403);
    const moves=(await call(url+"/movements?variant="+variant,owner)).json().movements;
    assert.equal(moves.reduce((sum,m)=>sum+m.on_hand_delta,0),final.hand);
    assert.equal(moves.reduce((sum,m)=>sum+m.damaged_delta,0),final.damaged);
  }finally{
    await app.close();await db.end();await setup.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE");await setup.end();
  }
});
