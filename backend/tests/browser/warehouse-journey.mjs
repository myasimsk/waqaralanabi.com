import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

export async function warehouseJourney({page,polo,test,open,check}){
  assert.equal(new URL(page.url()).hostname,"127.0.0.1");
  const by=s=>page.locator(s);
  const tab=t=>by("[data-tab-wh="+t+"]").click();
  const submit=async(action,fields={},parent=page)=>{
    const form=parent.locator('[data-task="'+action+'"]');
    for(const [k,value] of Object.entries(fields))await form.locator("[name="+k+"]").fill(String(value));
    for(const box of await form.locator("input[type=checkbox]").all())await box.check();
    page.once("dialog",d=>d.accept());
    const response=page.waitForResponse(r=>["POST","PATCH"].includes(r.request().method())&&r.url().includes("/api/admin/"));
    await form.locator("[type=submit]").click();
    const res=await response;
    assert.equal(res.status(),200,action+" "+(res.status()===200?"":await res.text()));
    await form.waitFor({state:"detached"});
    await by("#whMessage").filter({hasText:"Saved"}).waitFor();
  };
  await open("warehouse");
  await tab("supply");
  await page.getByText("New supplier or manufacturer").first().click();
  await submit("supplier",{name:"Test mill",contact:"Fixture only"});
  await page.getByText("New purchase order",{exact:true}).click();
  await by("#whLines select").selectOption(polo.variants[0].id);
  await submit("purchase",{reference:"PO-TEST",quantity:4,cost:1500});
  await page.getByText("Receive delivery",{exact:true}).click();
  await check("receiving");
  await submit("receive",{reference:"GR-TEST",quantity:3,damaged:1,note:"One seam damaged"});
  await by("#whWorkspace").getByText(/3 of 4 units received/).waitFor();
  await tab("stock");
  await by("#whSearch").fill(polo.variants[0].sku||polo.name);
  const slot=by(".wh-slot:visible").filter({hasText:"Damaged 1"}).first();
  await slot.locator(":scope > summary").click();
  await submit("store",{bin:"Test aisle 1"},slot);
  await tab("history");
  await by("#whEvents").getByText(/GR-TEST/).waitFor();
  const result=await test("POST","/checkout/orders",{email:"dispatch@example.test",fullName:"Test Order",phone:"03000000000",
    addressLine1:"123 Sample Street",city:"Test City",countryCode:"PK",paymentMethod:"cod",idempotencyKey:randomUUID(),
    items:[{variantId:polo.variants[0].id,quantity:1}]});
  const number=result.json().order.orderNumber;
  await tab("queue");await by("#whRefresh").click();
  const parcel=by(".wh-record").filter({hasText:number});
  await parcel.waitFor();
  await by("#whSearch").fill(number);
  const note="Synthetic fulfilment";
  await submit("processing",{note},parcel);
  await check("pick");
  await submit("pick",{note},parcel);
  await submit("pack",{note},parcel);
  await submit("shipped",{note,courier:"Sample Courier",tracking:"TEST-01"},parcel);
  await parcel.getByText(/Sample Courier/).waitFor();
  await submit("delivered",{note},parcel);
  assert.equal(await parcel.count(),0);
  console.log("Warehouse UI passed · procurement, partial receipt, damage, bin, movements, pick, pack, dispatch and delivery");
}
