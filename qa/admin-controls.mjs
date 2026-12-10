import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {basename} from "node:path";

const engines=await import(process.env.WA_PLAYWRIGHT_MODULE||"playwright-core");
const engine=process.env.WA_BROWSER||"chromium";
const browser=await engines[engine].launch(engine==="chromium"?{
  executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"],
}:{});
const origin="https://waqar-al-anabi-preview.pages.dev";
const views=["overview","customers","inventory","orders","returns","support","circle","commercial","content","finance","staff","activity","newsletter"];
const restricted={
  manager:["circle","commercial","staff"],
  support:["circle","commercial","content","finance","staff","activity"],
  fulfilment:["returns","support","circle","commercial","content","finance","staff","activity","newsletter"],
};
const payloads={
  customers:{customers:[],pagination:{total:0}},
  orders:{orders:[],pagination:{total:0}},
  overview:{orders:{total:0},revenue:{paidMinor:0,currency:"PKR"},inventory:{availableUnits:0}},
  inventory:{inventory:[]},
  returns:{requests:[]},
  support:{tickets:[]},
  circle:{tiers:[],revision:1},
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
    let createdDraft;
    let fixtureStaff;
    const staffUpdates=[];
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==="/api/catalog")return route.fulfill({json:{products:[]}});
      if(url.pathname.startsWith("/api/admin/")){
        calls.push(url);
        const resource=url.pathname.slice("/api/admin/".length);
        if(resource==="inventory/products"&&route.request().method()==="POST"){
          createdDraft=route.request().postDataJSON();
          return route.fulfill({json:{product:{id:"fixture-draft",variant_count:8,photo_count:0}}});
        }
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
    for(const shortcut of await by("[data-go]").all()){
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
    await staffEntry.getByRole("button",{name:"Save access"}).click();
    await page.waitForFunction(()=>document.querySelector("#staffResults [name=role]")?.value==="fulfilment" &&
      document.querySelector("#staffResults [name=reason]")?.value==="");
    assert.equal(await staffEntry.locator("[name=active]").isChecked(),false);
    await staffEntry.locator("[name=active]").check();
    await staffEntry.locator("[name=password]").fill("synthetic-replacement-password");
    await staffEntry.locator("[name=reason]").fill("Synthetic reactivation");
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
