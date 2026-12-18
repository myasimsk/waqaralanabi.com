import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import test from "node:test";
import pg from "pg";
import {pack} from "./packing.mjs";

test("Campaign attribution, audience limits, consent and private CRM", {skip:!process.env.TEST_DATABASE_URL},async()=>{
  const target=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(["localhost","127.0.0.1"].includes(target.hostname));
  const setup=new pg.Pool({connectionString:target.href});
  const schema="marketing_"+randomUUID().replaceAll("-","");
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
    for(const role of ["support","fulfilment","manager"])await call("/admin/staff",owner,{role,email:role+"@example.test",password},201);
    const staff=await login("fulfilment@example.test"),support=await login("support@example.test");
    const manager=await login("manager@example.test");
    const member=async email=>{
      const token=randomUUID();
      const id=(await db.query("INSERT INTO customers(email,full_name,account_activated_at) VALUES($1,'Synthetic member',now()) RETURNING id",[email])).rows[0].id;
      await db.query("INSERT INTO customer_sessions(customer_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour')",
        [id,createHash("sha256").update(token).digest("hex")]);
      return {id,cookies:{wa_customer_session:token}};
    };
    const email="member@example.test",a=await member(email),b=await member("second@example.test");
    const report="/admin/marketing?from=2020-01-01&to=2099-01-01",prefs="/account/preferences",signal="/account/checkout-interest";
    const read=async(path=report,actor=manager)=>(await call(path,actor)).json();
    for(const who of [staff,support])await call(report,who,undefined,403);
    await call(report,a.cookies,undefined,401);
    await call(prefs,undefined,undefined,401);
    await call("/admin/customers",staff,undefined,403);
    await call("/admin/newsletter",support,undefined,403);
    const activity=()=>db.query("SELECT * FROM preview_checkout_interest").then(r=>r.rowCount);
    await call(signal,a.cookies,{},204);
    assert.equal(await activity(),0);
    const signup={email,consent:true};
    const token=(await call("/newsletter",undefined,signup,201)).json().unsubscribeToken;
    await call("/newsletter/unsubscribe",undefined,{token});
    await call("/newsletter",undefined,signup,201);
    assert.equal((await read(prefs,a.cookies)).active,false);
    const choices={active:true,wishlist:true,restock:true,followup:true,checkout:true,revision:2};
    await call(prefs,a.cookies,{...choices,customerId:b.id},400,"PUT");
    await call(prefs,a.cookies,choices,200,"PUT");await call(prefs,a.cookies,choices,409,"PUT");
    assert.equal((await read(prefs,b.cookies)).active,false);
    await call(signal,a.cookies,{},204);
    const {purgeCheckoutInterest}=await import("../src/routes/marketing.ts");
    await db.query("UPDATE preview_checkout_interest SET opened_at=now()-interval '8 days'");
    assert.equal((await purgeCheckoutInterest()).rowCount,1);
    await call(signal,a.cookies,{},204);
    await db.query("UPDATE preview_checkout_interest SET opened_at=now()-interval '2 hours'");
    assert.equal((await purgeCheckoutInterest()).rowCount,0);
    const item=(await db.query(`SELECT v.id,p.id AS product,p.category,coalesce(v.price_minor,p.price_minor)::int AS price
      FROM product_variants v JOIN catalog_products p ON p.id=v.product_id WHERE v.is_active AND p.is_active AND v.stock_on_hand>1 LIMIT 1`)).rows[0];
    await db.query("INSERT INTO customer_wishlist(customer_id,product_id) VALUES($1,$2)",[a.id,item.product]);
    await db.query("UPDATE product_variants SET stock_on_hand=0 WHERE id=$1",[item.id]);
    await db.query("UPDATE product_variants SET stock_on_hand=10 WHERE id=$1",[item.id]);
    const reminders=(await read()).reminders;
    for(const k of ["restock","checkout","wishlist"])assert.equal(reminders[k],1,k);
    const note={id:randomUUID(),note:"Fixture service note"},profile="/admin/customers/"+a.id;
    await call(profile+"/notes",support,note,403);
    await call(profile+"/notes",manager,note,201);
    await call(profile+"/notes",manager,note,409);
    assert.equal((await read(profile,support)).notes,undefined);
    assert.equal((await read(profile)).notes.length,1);
    const rule={code:"WA-FIRST",kind:"percent",amount:1000,minimum:0,starts:"2020-01-01",ends:"2099-12-31",
      maxUses:3,collection:null,productIds:[],audience:"first",enabled:true,revision:0};
    const discount="/admin/commercial/discount";
    await call(discount,owner,rule,200,"PUT");
    await call(discount,owner,{...rule,amount:10001},400,"PUT");
    const items=[{variantId:item.id,quantity:1}],quote={code:rule.code,region:"Punjab",items};
    await call("/checkout/quote",undefined,quote,409);
    const saving=(await call("/checkout/quote",a.cookies,quote)).json().discount;
    assert.equal(saving,Math.floor(item.price/10));
    await call(discount,owner,{...rule,code:"CAP",kind:"fixed",amount:100000000,audience:"all"},200,"PUT");
    assert.equal((await call("/checkout/quote",undefined,{...quote,code:"CAP"})).json().discount,item.price);
    const campaign={id:randomUUID(),revision:0,title:"Test capsule",banner:"Sample only",collection:item.category,
      code:rule.code,product:item.product,starts:rule.starts,ends:rule.ends,enabled:true};
    const schedule="/admin/marketing/campaign";
    await call(schedule,manager,campaign,403,"PUT");
    await call(schedule,owner,campaign,200,"PUT");
    await call(schedule,owner,{...campaign,id:randomUUID()},409,"PUT");
    assert.equal((await read("/storefront/content")).content.editorial.featured,item.product);
    const payload={email,fullName:"Test Member",phone:"03000000000",addressLine1:"123 Test Street",city:"Test City",
      countryCode:"PK",paymentMethod:"cod",discountCode:rule.code,expectedDiscountMinor:saving,items};
    const pair=await Promise.all([1,2].map(()=>app.inject({method:"POST",url:"/checkout/orders",cookies:a.cookies,
      payload:{...payload,idempotencyKey:randomUUID()}})));
    assert.deepEqual(pair.map(r=>r.statusCode).sort(),[201,409]);
    assert.equal(await activity(),0);
    const number=pair.find(r=>r.statusCode===201).json().order.orderNumber;
    assert.equal((await read()).summary.orders,0);
    const advance=status=>call("/admin/orders/"+number+"/status",staff,{status,reason:"Simulated dispatch",
      tracking:status==="shipped"?{courier:"Sample",number:"QA-123"}:undefined},200,"PATCH");
    await advance("processing");await pack(app,staff,number);await advance("shipped");await advance("delivered");
    const results=await read();
    assert.equal(results.summary.new_buyers,1);
    assert.equal(results.reminders.followup,1);
    assert.equal(results.categories[0].category,item.category);
    assert.equal(results.codes.find(c=>c.code===rule.code).uses,1);
    assert.equal(results.campaigns[0].sales,String(item.price-saving));
    assert.equal(results.summary.average,results.campaigns[0].sales);
    assert.equal((await read("/admin/customers?segment=new")).customers[0].lifetime_order_value_minor,results.summary.average);
    await call(schedule,owner,{...campaign,revision:1,enabled:false},200,"PUT");
    assert.equal((await read("/storefront/content")).content.editorial.featured,undefined);
    await call(signal,a.cookies,{},204);
    await call(prefs,a.cookies,{...choices,revision:3,active:false},200,"PUT");
    assert.equal(await activity(),0);
    await call("/newsletter",undefined,signup,201);
    assert.equal((await read()).reminders.subscribers,0);
    assert.equal((await read()).reminders.wishlist,0);
    assert.equal((await read()).reminders.followup,0);
    assert.equal((await read()).reminders.restock,0);
    const free=(await call("/checkout/orders",a.cookies,{...payload,idempotencyKey:randomUUID(),
      paymentMethod:"bank_transfer",discountCode:"CAP",expectedDiscountMinor:item.price},201)).json().order;
    assert.equal(free.paymentMethod,"cod");assert.equal(free.totalMinor,"0");
    assert.equal((await read()).summary.orders,1);
    const settings=await read("/admin/circle",owner);
    await call("/admin/circle",manager,{tiers:[],revision:settings.revision},403,"PATCH");
    const policy=await call("/admin/circle",owner,{tiers:[],revision:settings.revision},200,"PATCH");
    assert.equal(policy.json().earningEnabled,false);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM admin_audit_logs WHERE action='circle.settings_saved'")).rows[0].n,1);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM preview_preference_history")).rows[0].n,4);
  }finally{
    await app.close();await db.end();await setup.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE");await setup.end();
  }
});
