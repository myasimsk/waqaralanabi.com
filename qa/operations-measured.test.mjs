import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import pg from "../backend/node_modules/pg/lib/index.js";


test("Operations measured counts, supplier evidence and recorded tax", {skip:!process.env.TEST_DATABASE_URL},async()=>{
  const target=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(["localhost","127.0.0.1"].includes(target.hostname));
  const setup=new pg.Pool({connectionString:target.href});
  const schema="operations_"+randomUUID().replaceAll("-","");
  target.searchParams.set("options","-c search_path="+schema+",public");
  Object.assign(process.env,{DATABASE_URL:target.href,DATABASE_SSL:"false",NODE_ENV:"test",LOG_LEVEL:"error",
    PREVIEW_CHECKOUT_ENABLED:"true",COMMERCE_LAUNCH_READY:"false",STOREFRONT_ORIGIN:"https://waqar-al-anabi-preview.pages.dev"});
  const {buildApp}=await import("../backend/src/app.ts");
  const {db}=await import("../backend/src/db/pool.ts");
  const {initializePreviewAdmin,initializePreviewDatabase}=await import("../backend/src/db/initialize-preview.ts");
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
    const path="/admin/operations";
    const read=async(p=path,actor=owner)=>(await call(p,actor)).json();
    const before=await read();
    const ownerId=before.staff.find(r=>r.role==="owner").id;
    const supplier=randomUUID(),po=randomUUID(),invoice=randomUUID(),paymentEntry=randomUUID(),product=randomUUID(),variation=randomUUID(),customer=randomUUID();
    await db.query("INSERT INTO warehouse_suppliers(id,name,kind) VALUES($1,'Synthetic supplier','supplier')",[supplier]);
    await db.query("INSERT INTO purchase_orders(id,supplier_id,reference) VALUES($1,$2,'TEST-PO')",[po,supplier]);
    await db.query("INSERT INTO preview_supplier_entries(id,purchase_id,supplier_id,kind,reference,amount_minor,recorded_by,recorded_at) VALUES($1,$2,$3,'invoice','TEST-INV',5000,$4,now()-interval '10 days'),($5,$2,$3,'payment','TEST-PAY',1000,$4,now())",[invoice,po,supplier,ownerId,paymentEntry]);
    await db.query("INSERT INTO catalog_products(id,name,slug,category,price_minor,is_active) VALUES($1,'Synthetic measured garment','synthetic-measure','Unisex',1000,true)",[product]);
    await db.query("INSERT INTO product_variants(id,product_id,sku,colour,size,stock_on_hand,low_stock_threshold,cost_minor) VALUES($1,$2,'SYNTH-COUNT','Black','M',1,3,400)",[variation,product]);
    await db.query("INSERT INTO customers(id,email,full_name) VALUES($1,'consented@example.test','Synthetic member')",[customer]);
    await db.query("INSERT INTO newsletter_subscribers(email,email_normalized,consented_at,checkout) VALUES('consented@example.test','consented@example.test',now(),true)");
    await db.query("INSERT INTO preview_checkout_interest(customer_id,opened_at) VALUES($1,now()-interval '2 days')",[customer]);
    const after=await read();
    const count=(d,key)=>d.rules.find(r=>r.key===key).count;
    assert.equal(count(after,"supplier")-count(before,"supplier"),1);
    assert.equal(count(after,"stock")-count(before,"stock"),1);
    assert.equal(count(after,"retention")-count(before,"retention"),1);
    await db.query("UPDATE newsletter_subscribers SET status='unsubscribed',revision=revision+1 WHERE email='consented@example.test'");
    assert.equal(count(await read(),"retention"),count(before,"retention"));
    const evidence={target:invoice,kind:"invoice",mime:"application/pdf",data:Buffer.from("%PDF-1.4 synthetic invoice").toString("base64")};
    await call(path+"/document",owner,{...evidence,target:paymentEntry},409);
    await call(path+"/document",owner,evidence);
    const q=path+"/finance?from=2020-01-01&to=2099-12-31";
    const data=await read(q);assert.ok(data.invoices.find(r=>r.id===invoice).document);
    const doc=path+"/document/"+data.invoices.find(r=>r.id===invoice).document;
    await call(doc,staff,undefined,403);await call(doc,manager);
    const order=(await db.query("INSERT INTO orders(order_number,guest_email,currency,subtotal_minor,total_minor,status,payment_status,shipping_address_snapshot,payment_method,delivered_at,tax_minor) VALUES('WAT-MEASURED','test@example.test','PKR',1000,1100,'delivered','paid','{}','bank_transfer',now(),100) RETURNING id")).rows[0];
    await db.query("INSERT INTO order_items(order_id,product_id,variant_id,product_name_snapshot,quantity,unit_price_minor,line_total_minor,unit_cost_minor) VALUES($1,$2,$3,'Synthetic measured garment',1,1000,1000,400)",[order.id,product,variation]);
    const insights=await read(path+"/insights");const row=insights.products.find(r=>r.name==="Synthetic measured garment");
    assert.equal(row.units,1);assert.equal(row.shortage,"2");assert.equal(row.gross_before_adjustments,"600");
    const tax=(await read(q)).tax;assert.equal(tax.reduce((n,r)=>n+Number(r.recorded_tax_minor),0),100);
    console.log("Verified actual low-stock, supplier and consent counts; invoice-only private evidence; recorded tax and unit contribution.");
  }finally{
    await app.close();await db.end();await setup.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE");await setup.end();
  }
});
