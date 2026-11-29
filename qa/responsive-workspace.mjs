import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const { chromium }=await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"]});
const origin="https://waqar-al-anabi-preview.pages.dev";
const mediaTypes={html:"text/html",js:"application/javascript",css:"text/css",svg:"image/svg+xml"};
const owner={id:"preview-owner",email:"owner@example.test",role:"owner"};
const replies={
  "/api/admin/me":{admin:owner},
  "/api/admin/orders":{orders:[],pagination:{total:0}},
  "/api/admin/customers":{customers:[{id:"customer",full_name:"Synthetic Customer",email:"customer@example.test",status:"active"}],pagination:{total:1}},
  "/api/admin/overview":{orders:{},revenue:{},inventory:{}},
  "/api/admin/inventory":{inventory:[{product_id:"qa-product",variant_id:"qa-variant",name:"QA Premium Tee",slug:"qa-premium-tee",variant_revision:"1",sku:"QA-TEE-BURGUNDY-M",category:"Unisex",colour:"Burgundy",size:"M",product_active:true,variant_active:true,stock_on_hand:30,reserved_quantity:2,available_quantity:28,low_stock_threshold:4}]},
  "/api/admin/finance":{summary:{paid:"10000",known_item_cost:"3000",cash_after_known_costs:"6500",units_without_cost:"1"},expenses:[{id:"test-expense",expense_date:"2026-11-29",category:"shipping",description:"Synthetic courier expense",amount_minor:"500"}]},
  "/api/admin/staff":{staff:[{...owner,is_active:true}]},
};
try {
  for(const width of [320,375,390,430,768,1024,1280,1440,1920]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=1024,isMobile:width<=430,reducedMotion:"reduce"});
    const errors=[];
    page.setDefaultTimeout(8000);
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.startsWith("/api/")){
        if(url.pathname.startsWith("/api/auth/"))return route.fulfill({status:401,json:{}});
        return route.fulfill({json:replies[url.pathname]||{}});
      }
      const file=url.pathname==="/"? "index.html":basename(url.pathname);
      try{
        return await route.fulfill({contentType:mediaTypes[file.split(".").at(-1)]||"application/octet-stream",
          body:await readFile(new URL("../"+file,import.meta.url))});
      }catch{return route.abort();}
    });
    const fit=async label=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${label} at ${width}px`);
    await page.goto(origin+"/?store=pk");
    await fit("Storefront");
    await page.locator(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
    await page.locator("#waAccountRoot.open .wa-account-panel").waitFor();
    await fit("WA Circle sign-in");
    const panel=await page.locator("#waAccountRoot.open .wa-account-panel").boundingBox();
    assert.ok(panel.x>=-1&&panel.x+panel.width<=width+1,`Account bounds at ${width}px`);
    await page.goto(origin+"/admin.html");
    await page.getByText(owner.email,{exact:true}).waitFor();
    for(const [view,label,anchor] of [["inventory","Inventory","QA Premium Tee"],["customers","Customers","Synthetic Customer"],["finance","Finance","Synthetic courier expense"],["staff","Staff access","Create staff account"]]){
      if(width<=720)await page.getByLabel("Workspace",{exact:true}).selectOption(view);
      else await page.locator('.side-nav [data-view="'+view+'"]').click();
      await page.locator("#view-"+view).getByText(anchor,{exact:true}).filter({visible:true}).first().waitFor();
      await fit(label);
      if(view==="inventory"){
        const first=page.getByRole("spinbutton",{name:"New total stock quantity"}).first();
        assert.equal(await first.inputValue(),"30");
        if(width<=720)assert.ok((await first.boundingBox()).width<=width);
        await page.getByRole("button",{name:"Edit product",exact:true}).click();
        await page.locator("#editProductVariants summary").click();
        await page.locator("#editProductVariants").getByLabel("Unit cost (PKR)").fill("1500.50");
        const changes=await page.locator("#editProductForm").evaluate(form=>form.readVariantChanges());
        assert.equal(changes.variants[0].costMinor,150050);
        await fit("Bulk variant editor");
      }
    }
    assert.deepEqual(errors,[],`Runtime errors at ${width}px`);
    console.log(`${width}px passed storefront, WA Circle sign-in and admin workspace checks`);
    await page.close();
  }
}finally{await browser.close();}
