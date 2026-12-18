import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {basename} from "node:path";

const engines=await import(process.env.WA_PLAYWRIGHT_MODULE||"playwright-core");
const engine=process.env.WA_BROWSER||"chromium";
const browser=await engines[engine].launch(engine==="chromium"?{
  executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"],
}:{});
const origin="https://waqar-al-anabi-preview.pages.dev";
const views=["overview","operations","customers","inventory","warehouse","orders","returns","support","circle","marketing","commercial","content","finance","staff","activity","newsletter"];
const restricted={
  manager:["circle","commercial","staff"],
  support:["warehouse","circle","marketing","commercial","content","finance","staff","activity","newsletter"],
  fulfilment:["customers","returns","support","circle","marketing","commercial","content","finance","staff","activity","newsletter"],
};
const payloads={
  customers:{customers:[],pagination:{total:0}},
  orders:{orders:[],pagination:{total:0}},
  overview:{orders:{total:0},revenue:{paidMinor:0,currency:"PKR"},inventory:{availableUnits:0}},
  operations:{today:{orders:0,pending:0,packing:0},rules:[],tasks:[],staff:[],history:[]},
  inventory:{inventory:[]},
  warehouse:{stock:[],lines:[],receipts:[],suppliers:[],queue:[]},
  returns:{requests:[]},
  support:{tickets:[]},
  circle:{tiers:[],revision:1},
  marketing:{summary:{},reminders:{},products:[],campaigns:[],codes:[],trend:[],categories:[],audience:[],wishes:[]},
  commercial:{zones:[],discounts:[]},
  "storefront/content":{content:{announcement:"Synthetic announcement",editorial:{},policyDrafts:{}}},
  finance:{summary:{},expenses:[]},
  staff:{staff:[]},
  "audit-logs":{auditLogs:[{action:"Synthetic edit",reason:"QA audit reason",created_at:"2026-12-05"}]},
  newsletter:{subscribers:[],pagination:{total:0}},
  "replacement-expiry":{enabled:false,hours:24},
};
const types={html:"text/html",css:"text/css",js:"application/javascript",svg:"image/svg+xml"};
try{
  for(const width of [390,768,1440])for(const theme of ["light","dark"]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<1024,reducedMotion:"reduce"});
    await page.addInitScript(theme=>localStorage.setItem("wa-theme",theme),theme);
    let role="owner",loggedIn=true;
    const calls=[];
    let createdDraft, draftStock, zone, discount, expense;
    const mutations=new Map();
    let row={product_id:"fixture-draft",variant_id:"fixture-variant",variant_revision:1,name:"QA Draft",
      slug:"qa-draft",category:"Unisex",colour:"Burgundy",size:"M",sku:"QA-BUR-M",price_minor:650050,
      product_active:false,variant_active:true,stock_on_hand:12,available_quantity:12,reserved_quantity:0,low_stock_threshold:2};
    let fixtureStaff, reply;
    const customer={id:"qa-customer",full_name:"Synthetic Customer",email:"qa-customer@example.test",status:"active"};
    let copy={announcement:"Synthetic announcement",firstLine:"Test first line",secondLine:"Second line",accent:"QA",editorial:{},policyDrafts:{},revisedAt:"2026-12-05T00:00:00Z"};
    const ticket={id:"qa-ticket",subject:"Synthetic delivery question",full_name:"Synthetic Customer",status:"open"};
    const staffUpdates=[];
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==="/api/catalog")return route.fulfill({json:{products:[{id:"catalog-fixture",name:"Synthetic product",uploaded_photos:[{id:"hero-fixture",alt_text:"Synthetic campaign"}]}]}});
      if(url.pathname.startsWith("/api/admin/")){
        calls.push(url);
        const resource=url.pathname.slice("/api/admin/".length);
        const method=route.request().method();
        if(method!=="GET")mutations.set(resource,route.request().postDataJSON());
        if(resource==="inventory")return route.fulfill({json:{inventory:createdDraft?[row]:[]}});
        if(resource==="inventory/products/fixture-draft"&&method==="PATCH"){
          const edit=mutations.get(resource);
          row={...row,name:edit.name,description:edit.description,price_minor:edit.priceMinor,product_active:edit.isActive,specifications:edit.specifications};
          const variant=edit.variants[0];
          if(variant)row={...row,sku:variant.sku,stock_on_hand:variant.stockOnHand,variant_price_minor:variant.priceMinor,cost_minor:variant.costMinor};
          return route.fulfill({json:{}});
        }
        if(resource==="inventory/variants/fixture-variant"&&method==="PATCH"){
          const edit=mutations.get(resource);
          row={...row,sku:edit.sku,stock_on_hand:edit.stockOnHand,variant_price_minor:edit.priceMinor,cost_minor:edit.costMinor};
          return route.fulfill({json:{}});
        }
        if(resource==="inventory/variants/bulk-stock"){
          draftStock=mutations.get(resource).rows[0].stockOnHand;
          row.stock_on_hand=draftStock;
          return route.fulfill({json:{updated:1}});
        }
        if(resource==="commercial")return route.fulfill({json:{zones:zone?[zone]:[],discounts:discount?[discount]:[]}});
        if(resource==="commercial/zone"){
          const data=mutations.get(resource);
          zone={...data,free_from:data.freeFrom,revision:1};
          return route.fulfill({json:{}});
        }
        if(resource==="commercial/discount"){
          const data=mutations.get(resource);
          if(data.starts>data.ends)return route.fulfill({status:400,json:{message:"Check the rule values, dates and limits."}});
          discount={...data,max_uses:data.maxUses,product_ids:data.productIds,uses:0,revision:1};
          return route.fulfill({json:{}});
        }
        if(resource==="finance")return route.fulfill({json:{summary:{},expenses:expense&&url.searchParams.get("offset")==="0"?[expense]:[],hasMore:Boolean(expense)&&url.searchParams.get("offset")==="0"}});
        if(resource==="finance/expenses/"+expense?.id&&method==="PATCH"){
          expense={...expense,voided_at:"2026-12-05",void_reason:mutations.get(resource).reason};
          return route.fulfill({json:{}});
        }
        if(resource==="finance/expenses"){
          const data=mutations.get(resource);
          expense={id:data.id,description:data.description,category:data.category,expense_date:data.date,amount_minor:data.amountMinor};
          return route.fulfill({json:{}});
        }
        if(resource==="finance/summary.csv")return route.fulfill({contentType:"text/csv",headers:{"Content-Disposition":"attachment; filename=finance.csv"},body:"metric,value\nnet_revenue,0\n"});
        if(resource==="inventory/products"&&route.request().method()==="POST"){
          createdDraft=route.request().postDataJSON();
          return route.fulfill({json:{product:{id:"fixture-draft",variant_count:8,photo_count:0}}});
        }
        if(resource==="customers"&&url.searchParams.get("search")==="Synthetic Customer"){
          return route.fulfill({json:{customers:[customer],pagination:{total:21}}});
        }
        if(resource==="customers/qa-customer")return route.fulfill({json:{customer,orders:[]}});
        if(resource==="customers/qa-customer/store-credit")return route.fulfill({json:{balanceMinor:0,entries:[],enabled:false}});
        if(resource==="orders"&&url.searchParams.get("search")==="QA-ORDER"&&(!url.searchParams.has("status")||url.searchParams.get("status")==="pending_payment")){
          const offset=Number(url.searchParams.get("offset"));
          return route.fulfill({json:{orders:[{order_number:"QA-ORDER-"+offset,status:"pending_payment",payment_status:"pending"}],pagination:{total:21}}});
        }
        if(resource==="newsletter"&&url.searchParams.get("search")==="subscriber"){
          const offset=Number(url.searchParams.get("offset"));
          return route.fulfill({json:{subscribers:[{email:"subscriber-"+offset+"@example.test"}],pagination:{total:21}}});
        }
        if(resource==="storefront/content"){
          if(method==="PATCH"&&mutations.get(resource).announcement==="Synthetic conflict"){
            return route.fulfill({status:409,json:{message:"Synthetic revision conflict. Reload the editor."}});
          }
          if(method==="PATCH")copy={...copy,...mutations.get(resource),revisedAt:"2026-12-06T00:00:00Z"};
          return route.fulfill({json:{content:copy}});
        }
        if(resource==="support"){
          const status=url.searchParams.get("status");
          if(status==="all"){
            const second=url.searchParams.get("offset")==="50";
            return route.fulfill({json:{tickets:second?[{id:"qa-ticket-two",subject:"Second fixture"}]:[ticket],hasMore:!second}});
          }
          return route.fulfill({json:{tickets:status===ticket.status?[ticket]:[]}});
        }
        if(resource==="support/qa-ticket-two")return route.fulfill({json:{ticket:{subject:"Second fixture",status:"closed"},messages:[{author:"customer",body:"Second conversation only"}]}});
        if(resource==="support/qa-ticket"){
          if(method==="PATCH")ticket.status=mutations.get(resource).status;
          return route.fulfill({json:{ticket,messages:reply?[{author:"staff",body:reply}]:[]}});
        }
        if(resource==="support/qa-ticket/messages"){
          reply=mutations.get(resource).body;
          return route.fulfill({json:{}});
        }
        if(resource==="circle"&&method==="PATCH")return route.fulfill({json:{revision:2}});
        if(resource==="staff"){
          if(route.request().method()==="POST"){
            const {email,role}=route.request().postDataJSON();
            fixtureStaff={id:"fixture-staff",email,role,is_active:true};
            return route.fulfill({json:{}});
          }
          return route.fulfill({json:{staff:fixtureStaff?[fixtureStaff]:[]}});
        }
        if(resource==="staff/fixture-staff"&&route.request().method()==="PATCH"){
          const {role,active,password,reason}=route.request().postDataJSON();
          staffUpdates.push({role,active,passwordProvided:Boolean(password),reason});
          fixtureStaff={...fixtureStaff,role,is_active:active};
          return route.fulfill({json:{}});
        }
        if(resource==="logout"){loggedIn=false;return route.fulfill({json:{}});}
        if(resource==="me")return route.fulfill(loggedIn?{json:{admin:{id:"qa-owner",email:"owner@example.test",role}}}:{status:401,json:{}});
        return route.fulfill({json:payloads[resource]||{}});
      }
      const file=basename(url.pathname);
      try{
        await route.fulfill({contentType:types[file.split(".").at(-1)]||"application/octet-stream",
          body:await readFile(new URL("../"+file,import.meta.url))});
      }catch{await route.abort();}
    });
    const by=selector=>page.locator(selector);
    const workspace=by("#mobileWorkspace");
    async function open(view){
      if(await workspace.isVisible())await workspace.selectOption(view);
      else await by(`.side-nav [data-view="${view}"]`).click();
      await by(`#view-${view}.active`).waitFor();
      assert.equal(await workspace.inputValue(),view);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
      assert.equal(overflow,false,`${view} at ${width}px`);
    }
    await page.goto(origin+"/admin.html");
    await by("#adminEmail").getByText("owner@example.test",{exact:true}).waitFor();
    assert.equal(await by("html").getAttribute("data-theme"),theme);
    await by("#adminTheme").click();
    assert.notEqual(await by("html").getAttribute("data-theme"),theme);
    await by("#adminTheme").click();
    for(const view of views)await open(view);
    for(const shortcut of await by("#view-overview [data-go]").all()){
      await open("overview");
      const destination=await shortcut.getAttribute("data-go");
      await shortcut.click();
      await by(`#view-${destination}.active`).waitFor();
    }
    await open("activity");
    await by("#activityRows").getByText("Synthetic edit",{exact:true}).waitFor();
    await by("#activityRows").getByText("QA audit reason",{exact:true}).waitFor();
    for(const [view,field,resource] of [["customers","#customerSearch","customers"],["orders","#orderSearch","orders"],["newsletter","#newsletterSearch","newsletter"]]){
      await open(view);
      const request=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/admin/"+resource&&new URL(r.url()).searchParams.get("search")==="qa search");
      await by(field).fill("qa search");
      await by(field).press("Enter");
      await request;
    }
    await open("inventory");
    await by("#buildProductVariants").click();
    await by("#variantBuildFeedback").getByText(/Enter valid colours/).waitFor();
    await by("#newProductColours").fill("Burgundy, Cream");
    await by("#buildProductVariants").click();
    assert.equal(await by("#newVariantRows tr").count(),8);
    const draft=by("#productForm");
    for(const [field,value] of Object.entries({name:"QA Draft",slug:"qa-draft",price:"6500.50",
      description:"Synthetic description",sizeGuide:"Chest 106 cm",gsm:"240"})){
      await draft.locator(`[name="${field}"]`).fill(value);
    }
    await by("#newVariantRows [data-price]").first().fill("6600.50");
    await by("#newVariantRows [data-cost]").first().fill("1500.75");
    await by("#newVariantRows [data-stock]").first().fill("12");
    await draft.getByRole("button",{name:"Save product and variants"}).click();
    await by("#notice").getByText(/Product saved with 8 variants/).waitFor();
    assert.equal(createdDraft.isActive,false);
    assert.equal(createdDraft.priceMinor,650050);
    assert.equal(createdDraft.description,"Synthetic description");
    assert.equal(createdDraft.specifications.sizeGuide,"Chest 106 cm");
    assert.equal(createdDraft.variants[0].stockOnHand,12);
    assert.equal(createdDraft.variants[0].priceMinor,660050);
    assert.equal(createdDraft.variants[0].costMinor,150075);
    assert.equal(new Set(createdDraft.variants.map(v=>v.sku)).size,8);
    const editProduct=by("#editProductForm");
    const draftRow=by("#inventoryRows tr").filter({hasText:"QA Draft"});
    await draftRow.getByRole("button",{name:"Edit product"}).click();
    await editProduct.locator("[name=name]").fill("Discard this name");
    page.once("dialog",dialog=>dialog.dismiss());
    if(await workspace.isVisible())await workspace.selectOption("orders");
    else await by('.side-nav [data-view="orders"]').click();
    assert.equal(await workspace.inputValue(),"inventory");
    assert.equal(await editProduct.locator("[name=name]").inputValue(),"Discard this name");
    page.once("dialog",dialog=>dialog.dismiss());
    await by("#cancelProductEdit").click();
    assert.equal(await by("#productPhotoForm").isVisible(),true);
    page.once("dialog",dialog=>dialog.accept());
    await by("#cancelProductEdit").click();
    await by("#productPhotoForm").waitFor({state:"hidden"});
    await editProduct.waitFor({state:"hidden"});
    await draftRow.getByRole("button",{name:"Edit product"}).click();
    await editProduct.locator("[name=name]").fill("QA Draft Updated");
    await editProduct.locator("[name=isActive]").check();
    await editProduct.locator('[type="submit"]').click();
    await by("#inventoryRows").getByText("QA Draft Updated",{exact:true}).waitFor();
    assert.equal(mutations.get("inventory/products/fixture-draft").isActive,true);
    await by("#inventoryRows").getByRole("button",{name:"Edit product"}).click();
    assert.equal(await editProduct.locator("[name=name]").inputValue(),"QA Draft Updated");
    await editProduct.locator("[name=isActive]").uncheck();
    page.once("dialog",dialog=>dialog.accept());
    await editProduct.locator('[type="submit"]').click();
    await editProduct.waitFor({state:"hidden"});
    assert.equal(mutations.get("inventory/products/fixture-draft").isActive,false);
    await by("#inventoryRows").getByRole("button",{name:"Edit variant"}).click();
    const variant=by("#editVariantForm");
    for(const [name,value] of Object.entries({sku:"QA-UPDATED-M",stockOnHand:"15",variantPrice:"6700.25",cost:"1400.75"}))
      await variant.locator(`[name="${name}"]`).fill(value);
    await variant.locator('[type="submit"]').click();
    await by("#inventoryRows").getByText("QA-UPDATED-M",{exact:true}).waitFor();
    const edited=mutations.get("inventory/variants/fixture-variant");
    assert.deepEqual([edited.sku,edited.stockOnHand,edited.priceMinor,edited.costMinor],["QA-UPDATED-M",15,670025,140075]);
    await by("#inventorySearch").fill("missing item");
    await by("#inventoryRows").getByText("No matching inventory records.").waitFor();
    await by("#inventorySearch").fill("QA-UPDATED-M");
    await by("#inventoryFilter").selectOption("inactive");
    await by("#inventoryRows").getByText("QA-UPDATED-M",{exact:true}).waitFor();
    await by("#inventoryRows [name=stockOnHand]").fill("16");
    await by("#bulkStockForm [name=reason]").fill("Synthetic stock count");
    await by("#bulkStockForm").getByRole("button").click();
    await page.waitForFunction(()=>document.querySelector("#inventoryRows [name=stockOnHand]")?.defaultValue==="16");
    assert.equal(draftStock,16);

    await by("#inventoryRows").getByRole("button",{name:"Edit product"}).click();
    const variants=by("#editProductVariants");
    await variants.locator("summary").click();
    await variants.getByLabel("Unit cost (PKR)").fill("1450.50");
    await variants.getByLabel("SKU",{exact:true}).fill("QA-UPDATED-M-BULK");
    await editProduct.locator('[type="submit"]').click();
    await editProduct.waitFor({state:"hidden"});
    assert.equal(mutations.get("inventory/products/fixture-draft").variants[0].costMinor,145050);
    await by("#inventoryRows").getByText("QA-UPDATED-M-BULK",{exact:true}).waitFor();
    await by("#inventoryRows").getByRole("button",{name:"Edit product"}).click();
    await variants.locator("summary").click();
    assert.equal(await variants.getByLabel("Unit cost (PKR)").inputValue(),"1450.5");
    await by("#cancelProductEdit").click();

    row={...row,product_active:true,low_stock:true,available_quantity:0,reserved_quantity:row.stock_on_hand};
    await by("#inventoryFilter").selectOption("all");
    await by("#refreshInventory").click();
    await by("#inventoryRows").getByText("Out of stock",{exact:true}).waitFor();
    for(const filter of ["low","out","reserved"]){
      await by("#inventoryFilter").selectOption(filter);
      await by("#inventoryRows").getByText("QA-UPDATED-M-BULK",{exact:true}).waitFor();
    }
    await by("#inventorySearch").fill("missing");
    await by("#inventoryRows").getByText("No matching inventory records.").waitFor();

    await open("commercial");
    const zoneForm=by("#zoneRule");
    await zoneForm.locator('[type="submit"]:enabled').waitFor();
    assert.equal(await zoneForm.evaluate(form=>form.elements.region.validity.valueMissing),true);
    await zoneForm.locator("[name=region]").selectOption("punjab");
    await zoneForm.locator("[name=fee]").fill("-1");
    assert.equal(await zoneForm.evaluate(form=>form.elements.fee.validity.rangeUnderflow),true);
    await zoneForm.locator("[name=freeFrom]").fill("500");
    await zoneForm.locator("[name=eta]").fill("Synthetic estimate");
    await zoneForm.locator("[name=fee]").fill("50.25");
    await zoneForm.locator('[type="submit"]').click();
    await by("#commercialFeedback").getByText("Draft saved.").waitFor();
    await zoneForm.locator("[data-existing]").selectOption("punjab");
    assert.equal(await zoneForm.locator("[name=fee]").inputValue(),"50.25");
    assert.equal(zone.enabled,false);
    assert.equal(await zoneForm.locator("[name=freeFrom]").inputValue(),"500");
    assert.equal(await zoneForm.locator("[name=eta]").inputValue(),"Synthetic estimate");
    const discountForm=by("#discountRule");
    await discountForm.locator("[name=code]").fill("!");
    assert.equal(await discountForm.evaluate(form=>form.elements.code.validity.patternMismatch),true);
    await discountForm.locator("[name=kind]").selectOption("fixed");
    await discountForm.locator("[name=collection]").selectOption("Unisex");
    await discountForm.locator("summary").click();
    await discountForm.locator("[name=products]").check();
    for(const [name,value] of Object.entries({code:"QA10",amount:"10",starts:"2026-12-01",ends:"2026-12-30",maxUses:"3"}))
      await discountForm.locator(`[name="${name}"]`).fill(value);
    await discountForm.locator("[name=ends]").fill("2026-11-30");
    await discountForm.locator('[type="submit"]').click();
    await by("#commercialFeedback").getByText("Check the rule values, dates and limits.").waitFor();
    await discountForm.locator("[name=ends]").fill("2026-12-30");
    await discountForm.locator('[type="submit"]').click();
    await discountForm.locator("[data-existing] option[value=QA10]").waitFor({state:"attached"});
    await discountForm.locator("[data-existing]").selectOption("QA10");
    assert.equal(await discountForm.locator("[name=amount]").inputValue(),"10");
    assert.equal(discount.enabled,false);
    assert.equal(await discountForm.locator("[name=kind]").inputValue(),"fixed");
    assert.equal(await discountForm.locator("[name=collection]").inputValue(),"Unisex");
    assert.equal(await discountForm.locator("[name=products]").isChecked(),true);

    await open("finance");
    const expenseForm=by("#expenseForm");
    for(const [name,value] of Object.entries({description:"Synthetic packing expense",date:"2026-12-05",amount:"125.75"}))
      await expenseForm.locator(`[name="${name}"]`).fill(value);
    await expenseForm.locator('button[type="submit"],button:not([type])').click();
    await by("#financeResults").getByText("Synthetic packing expense",{exact:true}).waitFor();
    assert.equal(expense.amount_minor,12575);
    const csv=page.waitForEvent("download");
    await by("#downloadFinance").click();
    assert.equal((await csv).suggestedFilename(),"wa-finance-2026-12-01-to-2026-12-05.csv");
    await by("[data-finance-next]").click();
    await by("#financeResults").getByText("No expenses in this date range.").waitFor();
    await by("[data-finance-prev]").click();
    await by("#financeResults").getByText("Synthetic packing expense",{exact:true}).waitFor();
    await by("#financeFilter [name=to]").fill("2026-12-06");
    await by("#financeFilter").getByRole("button",{name:"Apply dates"}).click();
    await by("#financeResults").getByText("Synthetic packing expense",{exact:true}).waitFor();
    assert.ok(calls.some(call=>call.pathname==="/api/admin/finance"&&call.searchParams.get("to")==="2026-12-06"));
    page.once("dialog",dialog=>dialog.accept("Synthetic correction"));
    await by("#financeResults").getByRole("button",{name:"Void",exact:true}).click();
    await by("#financeResults").getByText("Voided · Synthetic correction").waitFor();
    await open("customers");
    await by("#customerSearch").fill("Synthetic Customer");
    await by("#customerSearchButton").click();
    await by("#customerRows").getByText(customer.email,{exact:true}).waitFor();
    await by("#customerNext").click();
    await by("#customerPageInfo").getByText("21–21 of 21",{exact:true}).waitFor();
    await by("#customerPrev").click();
    await by("#customerPageInfo").getByText("1–20 of 21",{exact:true}).waitFor();
    await by("[data-customer=qa-customer]").click();
    await by("#customerDetail").getByText("Simulated credit issuance and redemption are disabled.").waitFor();
    await by("#closeCustomerDetail").click();
    await by("#customerDetail").waitFor({state:"hidden"});

    await open("orders");
    await by("#orderSearch").fill("QA-ORDER");
    for(const status of await by("#orderStatus option").evaluateAll(options=>options.map(option=>option.value))){
      await by("#orderStatus").selectOption(status);
      await by("#orderSearchButton").click();
      await by("#orderRows").getByText(!status||status==="pending_payment"?"QA-ORDER-0":"No matching orders found.",{exact:true}).waitFor();
    }
    await by("#orderStatus").selectOption("");
    await by("#orderSearchButton").click();
    await by("#orderNext").click();
    await by("#orderRows").getByText("QA-ORDER-20",{exact:true}).waitFor();
    await by("#orderPrev").click();
    await by("#orderRows").getByText("QA-ORDER-0",{exact:true}).waitFor();

    await open("newsletter");
    await by("#newsletterSearch").fill("subscriber");
    await by("#newsletterSearchButton").click();
    await by("#newsletterRows").getByText("subscriber-0@example.test",{exact:true}).waitFor();
    await by("#newsletterNext").click();
    await by("#newsletterRows").getByText("subscriber-20@example.test",{exact:true}).waitFor();
    const refreshed=page.waitForRequest(request=>request.url().includes("/admin/newsletter?")&&request.url().includes("offset=20"));
    await by("#refreshNewsletter").click();
    await refreshed;
    await by("#newsletterPrev").click();
    await by("#newsletterRows").getByText("subscriber-0@example.test",{exact:true}).waitFor();
    await by("#newsletterSearch").fill("missing");
    await by("#newsletterSearchButton").click();
    await by("#newsletterRows").getByText("No active subscribers found.").waitFor();
    assert.equal(await by("#newsletterNext").isDisabled(),true);

    await open("content");
    const copyForm=by("#storefrontCopy");
    await copyForm.locator("[name=announcement]").fill("");
    assert.equal(await copyForm.evaluate(form=>form.elements.announcement.validity.valueMissing),true);
    await copyForm.locator("[name=announcement]").fill("Synthetic conflict");
    page.once("dialog",dialog=>dialog.accept());
    await copyForm.locator('[type="submit"]').click();
    await by("#copyFeedback").getByText("Synthetic revision conflict. Reload the editor.").waitFor();
    page.once("dialog",dialog=>dialog.accept());
    await open("overview");
    await open("content");
    await copyForm.waitFor();
    await copyForm.locator("[name=heroPhoto]").selectOption("hero-fixture");
    await copyForm.locator("[name=collection]").selectOption("Unisex");
    for(const [name,value] of Object.entries({firstLine:"Synthetic headline",secondLine:"Synthetic second",accent:"Synthetic",story:"Fixture story",footer:"Fixture footer",banner:"Fixture banner",contact:"fixture@example.test",social:"https://example.test/fixture"})){
      await copyForm.locator(`[name="${name}"]`).fill(value);
    }
    await copyForm.locator("[name=announcement]").fill("Synthetic updated announcement");
    await by("#addEditorialFaq").click();
    await by("#editorFaqs input").fill("A synthetic question?");
    await by("#editorFaqs textarea").fill("A synthetic answer.");
    page.once("dialog",dialog=>dialog.accept());
    await copyForm.locator('[type="submit"]').click();
    await by("#copyFeedback").getByText("Published to the preview storefront.").waitFor();
    assert.equal(copy.editorial.faqs[0].question,"A synthetic question?");
    await open("overview");
    await open("content");
    await copyForm.waitFor();
    assert.equal(await copyForm.locator("[name=announcement]").inputValue(),"Synthetic updated announcement");
    assert.equal(await copyForm.locator("[name=heroPhoto]").inputValue(),"hero-fixture");
    assert.equal(await copyForm.locator("[name=collection]").inputValue(),"Unisex");
    assert.equal(await copyForm.locator("[name=contact]").inputValue(),"fixture@example.test");
    await by("#editorFaqs").getByRole("button",{name:"Remove question"}).click();
    assert.equal(await by("#editorFaqs input").count(),0);
    page.once("dialog",dialog=>dialog.dismiss());
    if(await workspace.isVisible())await workspace.selectOption("support");
    else await by('.side-nav [data-view="support"]').click();
    assert.equal(await workspace.inputValue(),"content");
    assert.equal(await copyForm.isVisible(),true);
    assert.equal(await by("#editorFaqs input").count(),0);
    page.once("dialog",dialog=>dialog.accept());

    await open("support");
    const inbox=by("#supportInbox");
    await inbox.getByRole("button",{name:"Open ticket"}).click();
    await inbox.locator("[name=body]").fill("Synthetic reply");
    await inbox.getByRole("button",{name:"Send reply"}).click();
    await inbox.getByText("Synthetic reply",{exact:true}).waitFor();
    await inbox.getByRole("button",{name:"Close ticket"}).click();
    await inbox.getByRole("button",{name:"Reopen ticket"}).waitFor();
    await inbox.getByRole("button",{name:"Back to inbox"}).click();
    await inbox.getByText("No tickets in this view.").waitFor();
    await by("#supportStatus").selectOption("closed");
    await inbox.getByRole("button",{name:"Open ticket"}).click();
    await inbox.getByRole("button",{name:"Reopen ticket"}).click();
    await inbox.getByRole("button",{name:"Close ticket"}).waitFor();

    await inbox.getByRole("button",{name:"Back to inbox"}).click();
    await by("#supportStatus").selectOption("all");
    await by("[data-support-next]").click();
    await inbox.getByText("Second fixture",{exact:true}).waitFor();
    await inbox.getByRole("button",{name:"Open ticket"}).click();
    await inbox.getByText("Second conversation only",{exact:true}).waitFor();
    await inbox.getByRole("button",{name:"Back to inbox"}).click();
    await by("[data-support-prev]").click();
    await inbox.getByText(ticket.subject,{exact:true}).waitFor();

    await open("circle");
    const circleForm=by("#circleSettings");
    await by("#circleAddTier").click();
    await circleForm.locator("[name=tierName]").fill("Synthetic tier");
    await circleForm.locator('[type="submit"]').click();
    await by("#circleFeedback").getByText("WA Circle settings saved.").waitFor();
    const circleSettings=mutations.get("circle");
    assert.equal(circleSettings.tiers[0].name,"Synthetic tier");
    assert.deepEqual([circleSettings.refundRewardEnabled,circleSettings.refundToCredit,circleSettings.exchangeToCredit],[false,false,false]);
    await by("#circleAddTier").click();
    assert.equal(await circleForm.locator("[name=tierName]").count(),2);
    assert.equal(await circleForm.evaluate(form=>form.checkValidity()),false);
    await circleForm.getByRole("button",{name:"Remove tier"}).last().click();
    await circleForm.locator("[name=earnSpend]").fill("150");
    await circleForm.locator("[name=redeemValue]").fill("1.25");
    const savedRates=page.waitForRequest(request=>request.method()==="PATCH"&&request.url().endsWith("/admin/circle"));
    await circleForm.locator('[type="submit"]').click();
    const rates=(await savedRates).postDataJSON();
    assert.deepEqual([rates.tiers.length,rates.earnSpendMinor,rates.redeemValueMinor],[1,15000,125]);

    console.log(`Control Room ${engine} ${theme} ${width}px inventory editor and workspace actions passed`);
    await open("staff");
    const staffForm=by("#staffForm");
    await staffForm.locator("[name=email]").fill("synthetic-staff@example.test");
    await staffForm.locator("[name=password]").fill("synthetic-fixture-password");
    await staffForm.locator("[name=role]").selectOption("support");
    await staffForm.locator('[type="submit"]').click();
    const staffEntry=by("#staffResults section").filter({hasText:"synthetic-staff@example.test"});
    await staffEntry.waitFor();
    await staffEntry.locator("[name=role]").selectOption("fulfilment");
    await staffEntry.locator("[name=active]").uncheck();
    await staffEntry.locator("[name=reason]").fill("Synthetic deactivation");
    page.once("dialog",dialog=>dialog.accept());
    await staffEntry.getByRole("button",{name:"Save access"}).click();
    await page.waitForFunction(()=>document.querySelector("#staffResults [name=role]")?.value==="fulfilment" &&
      document.querySelector("#staffResults [name=reason]")?.value==="");
    assert.equal(await staffEntry.locator("[name=active]").isChecked(),false);
    await staffEntry.locator("[name=active]").check();
    await staffEntry.locator("[name=password]").fill("synthetic-replacement-password");
    await staffEntry.locator("[name=reason]").fill("Synthetic reactivation");
    page.once("dialog",dialog=>dialog.accept());
    await staffEntry.getByRole("button",{name:"Save access"}).click();
    await page.waitForFunction(()=>document.querySelector("#staffResults [name=active]")?.checked &&
      document.querySelector("#staffResults [name=reason]")?.value==="");
    assert.deepEqual(staffUpdates,[
      {role:"fulfilment",active:false,passwordProvided:false,reason:"Synthetic deactivation"},
      {role:"fulfilment",active:true,passwordProvided:true,reason:"Synthetic reactivation"},
    ]);
    assert.equal(await staffEntry.locator("[name=password]").inputValue(),"");
    await by("#logoutButton").click();
    await by("#loginEmail").waitFor();
    assert.ok(calls.some(url=>url.pathname==="/api/admin/logout"));
    await page.reload();
    await by("#loginEmail").waitFor();
    loggedIn=true;
    for(const [staffRole,hidden] of Object.entries(restricted)){
      role=staffRole;
      await page.reload();
      await page.waitForFunction(role=>document.querySelector("#adminRole").textContent===role,staffRole.toUpperCase());
      assert.deepEqual(await by("#mobileWorkspace option").evaluateAll(options=>options.map(option=>option.value)),views.filter(view=>!hidden.includes(view)));
      for(const view of hidden){
        assert.equal(await by(`.side-nav [data-view="${view}"]`).isVisible(),false);
        assert.equal(await by(`[data-go="${view}"]:visible`).count(),0);
      }
      await open("inventory");
      assert.equal(await by("#productForm").isVisible(),staffRole==="manager");
      assert.equal(await by("#variantForm").isVisible(),staffRole==="manager");
      await open("orders");
    }
    console.log(`Control Room ${engine} ${theme} ${width}px owner and staff controls passed`);
    await page.close();
  }
}finally{await browser.close();}
