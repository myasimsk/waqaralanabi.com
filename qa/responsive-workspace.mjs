import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { execFileSync } from "node:child_process";

const engines=await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine=process.env.WA_BROWSER||"chromium";
assert.ok(["chromium","firefox","webkit"].includes(engine));
const browser=await engines[engine].launch(engine==="chromium"?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"]}:{});
const origin="https://waqar-al-anabi-preview.pages.dev";
const mediaTypes={html:"text/html",js:"application/javascript",css:"text/css",svg:"image/svg+xml"};
const owner={id:"preview-owner",email:"owner@example.test",role:"owner"};
const customer={fullName:"QA Member",email:"qa-member@example.test"};
const delivery={recipientName:"Synthetic Guest",phone:"03000000000",addressLine1:"123 Synthetic Street",addressLine2:"Suite 42",city:"Test City",region:"Punjab",postalCode:"00000",countryCode:"PK"};
const order={order_number:"WAA-QA-123",guest_email:"guest@example.test",shipping_address_snapshot:delivery,status:"confirmed",payment_status:"pending",payment_method:"cod",currency:"PKR",total_minor:250000,shipping_minor:0,discount_minor:0,placed_at:"2026-12-04T00:00:00Z"};
const replies={
  "/api/admin/orders/WAA-QA-123":{order,items:[]},
  "/api/checkout/config":{previewOrdersEnabled:true},"/api/catalog":{products:[{id:"synthetic-tee",slug:"synthetic-tee",name:"Signature Polo Shirt",category:"Men",price_minor:"650000",uploaded_photos:[],variants:[{id:"variant-one",colour:"Burgundy",size:"M",available:true,price_minor:"650000"}]}]},
  "/api/auth/me":{customer},"/api/account/profile":{customer},"/api/account/orders":{orders:[]},
  "/api/account/addresses":{addresses:[]},"/api/account/loyalty":{loyalty:{balance:"0"}},
  "/api/account/loyalty/transactions":{transactions:[]},"/api/account/store-credit":{balanceMinor:0,enabled:false,entries:[]},
  "/api/account/returns":{orders:[],requests:[]},"/api/account/support":{tickets:[]},
  "/api/account/wishlist":{products:[]},"/api/account/notifications":{notifications:[]},
  "/api/admin/commercial":{zones:[],discounts:[]},
  "/api/admin/storefront/content":{content:{announcement:"QA announcement",editorial:{},policyDrafts:{}}},
  "/api/admin/me":{admin:owner},
  "/api/admin/orders":{orders:[order],pagination:{total:1}},
  "/api/admin/customers":{customers:[{id:"customer",full_name:"Synthetic Customer",email:"customer@example.test",status:"active"}],pagination:{total:1}},
  "/api/admin/overview":{orders:{},revenue:{},inventory:{}},
  "/api/admin/inventory":{inventory:[{product_id:"qa-product",variant_id:"qa-variant",name:"QA Premium Tee",slug:"qa-premium-tee",variant_revision:"1",sku:"QA-TEE-BURGUNDY-M",category:"Unisex",colour:"Burgundy",size:"M",product_active:true,variant_active:true,stock_on_hand:30,reserved_quantity:2,available_quantity:28,low_stock_threshold:4}]},
  "/api/admin/finance":{summary:{paid:"10000",known_item_cost:"3000",cash_after_known_costs:"6500",units_without_cost:"1"},expenses:[{id:"test-expense",expense_date:"2026-11-29",category:"shipping",description:"Synthetic courier expense",amount_minor:"500"}]},
  "/api/admin/staff":{staff:[{...owner,is_active:true}]},
};
const visualMode=process.env.WA_VISUAL_MODE;
const visualDir=process.env.WA_VISUAL_DIR;
const baselineStyles=visualMode==="before"?Object.fromEntries(["storefront.css","account.css","admin.css"].map(file=>[file,execFileSync("git",["show","8a5b55048902f4b1ab59458ba6f5c7ca9b813685:"+file])])):{};
if(visualMode)await mkdir(visualDir,{recursive:true});
const deviceMatrix=process.env.WA_DEVICE_MATRIX==="1";
const widths=process.env.WA_MASTER_MATRIX==="1"?[320,360,375,390,393,414,430,480,600,768,820,1024,1280,1440,1536,1920]:visualMode?[390,1440]:process.env.WA_GUEST_QA==="1"?[390,1440]:process.env.WA_REPRESENTATIVE==="1"?[320,768,1440]:[320,375,390,430,768,1024,1280,1440,1920];
const viewports=widths.map(width=>({width,height:deviceMatrix&&width<=430?780:900,landscape:false}));
if(deviceMatrix)viewports.push({width:844,height:390,landscape:true},{width:915,height:412,landscape:true},{width:1024,height:768,landscape:true});
try {
  for(const {width,height,landscape} of viewports){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:engine!=="firefox"&&(width<=430||landscape),reducedMotion:"reduce"});
    let checkoutRequests=0;
    let releaseCheckout;
    const checkoutGate=new Promise(resolve=>{releaseCheckout=resolve;});
    const fixtureDate="2026-12-04T00:00:00Z";
    const replacement="WAT-QA-REPLACEMENT";
    const populated={
      "/api/account/orders":{orders:[{...order,order_number:replacement,status:"shipped",payment_status:"paid",courier_name:"Synthetic Courier",tracking_number:"WA-QA-TRACK",shipped_at:fixtureDate,items:[]}]},
      "/api/account/loyalty":{loyalty:{balance:"120",lifetimeEarned:"120",membership:{current:{name:"WA Classic"},next:{name:"WA Signature",minimumPoints:500}}}},
      "/api/account/store-credit":{balanceMinor:25000,enabled:false,entries:[{kind:"issued",source:"refund",deltaMinor:25000,created_at:fixtureDate,order_number:replacement}]},
      "/api/account/returns":{orders:[],requests:[{kind:"exchange",status:"completed",order_number:"WAT-QA-ORIGINAL",replacement_order_number:replacement,replacement_total_minor:25000,shipping_minor:25000,credit_minor:650000,items:[{name:"Synthetic Polo",quantity:1}]},{kind:"refund",status:"completed",order_number:"WAT-QA-RETURN",refund_minor:650000,credit_minor:650000,items:[{name:"Synthetic Polo",quantity:1}]}]},
      "/api/account/wishlist":{products:[{...replies["/api/catalog"].products[0],is_active:true,available:true,currency:"PKR"}]},
      "/api/account/notifications":{notifications:[{id:"qa-update",summary:"Replacement dispatched",category:"orders",created_at:fixtureDate}]},
      "/api/account/support":{tickets:[{id:"qa-ticket",subject:"Synthetic delivery enquiry",status:"open",unread:true}]},
    };
    const checkConfig=Boolean(process.env.WA_AXE_PATH)&&!visualMode&&width===390;
    let configReads=0;
    let releaseConfig;
    const configGate=new Promise(resolve=>{releaseConfig=resolve;});
    let addresses=[];
    let addressWrites=0;
    let wishlist=[];
    let tickets=[];
    let messages=[];
    let noticeRead=false;
    let failNotifications=false;
    let releaseNotifications;
    const notificationGate=new Promise(resolve=>{releaseNotifications=resolve;});
    let ticketRead=false;
    let testingActions=false;
    const auditPiece={...replies["/api/catalog"].products[0],is_active:true,available:true,currency:"PKR"};
    let identity=customer;
    let adminSignedOut=false;
    let savedPhotos=[
      {id:"qa-primary",alt_text:"Synthetic Burgundy primary",colour:"Burgundy",variant_id:"qa-variant"},
      {id:"qa-secondary",alt_text:"Synthetic Cream secondary",colour:"Cream",variant_id:null},
    ];
    const errors=[];
    const measure=process.env.WA_PERF_BASELINE==="1"&&engine==="chromium"&&width===390;
    if(measure){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
      await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
      await page.addInitScript(()=>{
        window.waLab={lcp:null,layoutShift:0,longTaskMs:0};
        for(const type of ["largest-contentful-paint","layout-shift","longtask"]){
          if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
          new PerformanceObserver(list=>{
            for(const entry of list.getEntries()){
              if(type==="largest-contentful-paint")window.waLab.lcp=entry.startTime;
              if(type==="layout-shift"&&!entry.hadRecentInput)window.waLab.layoutShift+=entry.value;
              if(type==="longtask")window.waLab.longTaskMs+=entry.duration;
            }
          }).observe({type,buffered:true});
        }
      });
    }
    const metrics=async surface=>{
      if(!measure)return;
      const data=await page.evaluate(()=>{
        const navigation=performance.getEntriesByType("navigation")[0];
        const resources=performance.getEntriesByType("resource");
        return {...window.waLab,elapsedMs:Math.round(performance.now()),domContentLoadedMs:Math.round(navigation.domContentLoadedEventEnd),resources:resources.length,apiRequests:resources.filter(r=>new URL(r.name).pathname.startsWith("/api/")).length};
      });
      console.log("WA lab baseline "+surface+" "+JSON.stringify(data));
    };
    page.setDefaultTimeout(8000);
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.startsWith("/api/")){

        if(testingActions){
          const path=url.pathname, method=route.request().method();
          const send=json=>route.fulfill({json});
          if(path==="/api/account/addresses"&&method==="GET")return send({addresses});
          if(path.startsWith("/api/account/addresses")&&method!=="GET"){
            addressWrites++;
            if(method==="DELETE")addresses=[];
            else if(path.endsWith("/default"))addresses[0].is_default=true;
            else {
              const {label,recipientName,phone,addressLine1,city,countryCode}=route.request().postDataJSON();
              addresses=[{id:"qa-address",label,recipient_name:recipientName,phone,address_line_1:addressLine1,city,country_code:countryCode,is_default:false}];
            }
            return send({});
          }
          if(path==="/api/account/wishlist")return send({products:wishlist});
          if(path==="/api/account/wishlist/"+auditPiece.id){
            wishlist=method==="POST"?[auditPiece]:[];
            return send({});
          }
          if(path==="/api/account/notifications"){
            if(failNotifications){
              await notificationGate;
              return route.fulfill({status:503,json:{message:"Synthetic update service unavailable."}});
            }
            return send({notifications:[{id:"qa-update",summary:"Order update",category:"orders",created_at:fixtureDate,read_at:noticeRead?fixtureDate:null}]});
          }
          if(path==="/api/account/notifications/qa-update"&&method==="PATCH"){noticeRead=true;return send({});}
          if(path==="/api/account/support"){
            if(method==="GET")return send({tickets:tickets.map(t=>({...t,unread:!ticketRead}))});
            const {subject,body}=route.request().postDataJSON();
            tickets=[{id:"qa-ticket",subject,status:"open"}];
            messages=[{id:"first",body,author:"customer",created_at:fixtureDate}];
            return send({id:"qa-ticket"});
          }
          if(path==="/api/account/support/qa-ticket")return send({ticket:tickets[0],messages});
          if(path==="/api/account/support/qa-ticket/read"){
            assert.equal(route.request().postDataJSON().messageId,messages.at(-1).id);
            ticketRead=true;
            return send({});
          }
          if(path==="/api/account/support/qa-ticket/messages"){
            messages.push({id:"reply",body:route.request().postDataJSON().body,author:"customer",created_at:fixtureDate});
            return send({});
          }
        }
        if(visualMode&&url.pathname==="/api/checkout/orders"){
          checkoutRequests++;
          if(checkoutRequests===1){
            await checkoutGate;
            return route.fulfill({status:422,json:{message:"Simulated payment could not be recorded. Please try again."}});
          }
          return route.fulfill({json:{previewClaimAccepted:true,order:{orderNumber:"WAT-QA-CONFIRMATION",subtotalMinor:650000,totalMinor:650000,paymentMethod:"cod"}}});
        }
        if((visualMode||deviceMatrix)&&populated[url.pathname])return route.fulfill({json:populated[url.pathname]});
        if(checkConfig&&url.pathname==="/api/checkout/config"){
          configReads++;
          await configGate;
        }
        if(url.pathname==="/api/admin/logout"&&route.request().method()==="POST"){
          adminSignedOut=true;
          return route.fulfill({json:{status:"signed_out"}});
        }
        if(adminSignedOut&&url.pathname==="/api/admin/me"){
          return route.fulfill({status:401,json:{error:"ADMIN_AUTHENTICATION_REQUIRED"}});
        }
        if(url.pathname==="/api/auth/logout"){identity=null;return route.fulfill({json:{}});}
        if(url.pathname==="/api/auth/login"){identity={fullName:"Second QA Member",email:"second@example.test"};return route.fulfill({json:{customer:identity}});}
        if(url.pathname==="/api/account/profile"&&route.request().method()==="PATCH"){
          const changes=route.request().postDataJSON();
          assert.equal(changes.fullName,"Updated QA Member");
          identity={...identity,...changes};
          return route.fulfill({json:{customer:identity}});
        }
        if(url.pathname==="/api/account/profile")return route.fulfill({status:identity?200:401,json:{customer:identity}});
        if(url.pathname==="/api/admin/inventory"){
          return route.fulfill({json:{inventory:replies[url.pathname].inventory.map(row=>({...row,uploaded_photos:savedPhotos}))}});
        }
        if(route.request().method()==="DELETE"&&url.pathname==="/api/admin/inventory/products/qa-product/photos/qa-secondary"){
          savedPhotos=savedPhotos.filter(photo=>photo.id!=="qa-secondary");
          return route.fulfill({json:{}});
        }
        if(route.request().method()==="PUT"&&url.pathname.startsWith("/api/admin/inventory/products/qa-product/photos/")){
          const photo=savedPhotos.find(photo=>photo.id===url.pathname.split("/").at(-1));
          const input=route.request().postDataJSON();
          assert.ok(input.data);
          photo.alt_text=input.alt;
          return route.fulfill({json:{}});
        }
        if(url.pathname==="/api/admin/inventory/products/qa-product/photos"){
          const input=route.request().postDataJSON();
          if(route.request().method()==="POST"){
            assert.ok(input.data);
            savedPhotos.push({id:"qa-upload-"+savedPhotos.length,alt_text:input.alt,colour:input.colour,variant_id:input.variantId});
          }else if(route.request().method()==="PATCH"){
            savedPhotos=input.ids.map(id=>savedPhotos.find(photo=>photo.id===id));
          }
          return route.fulfill({json:{}});
        }
        return route.fulfill({json:replies[url.pathname]||{}});
      }
      const file=url.pathname==="/"? "index.html":basename(url.pathname);
      try{
        return await route.fulfill({contentType:mediaTypes[file.split(".").at(-1)]||"application/octet-stream",
          body:baselineStyles[file]??await readFile(new URL("../"+file,import.meta.url))});
      }catch{return route.abort();}
    });
    const fit=async label=>{
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)){
        const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll("body *")).filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,12).map(el=>[el.tagName,el.id,el.className,Math.round(el.getBoundingClientRect().right)]));
        assert.fail(label+" at "+width+"px "+JSON.stringify(overflow));
      }
    };
    await page.addInitScript(theme=>localStorage.setItem("wa-theme",theme),process.env.WA_THEME||"light");
    await page.goto(origin+"/?store=pk");
    if(width <= 700 && !visualMode){
      const toggle=page.getByRole("button",{name:"Open menu"});
      await toggle.click();
      const menu=page.getByRole("navigation",{name:"Mobile menu"});
      const links=await menu.getByRole("link").all();
      assert.equal(links.length,await page.locator("#mobileMenu a").count());
      assert.ok(links.length >= 5);
      for(const link of links){
        assert.ok(await link.isVisible());
        const result=await link.evaluate(anchor=>{
          const luminance=color=>color.match(/\d+/g).slice(0,3).map(Number).map(value=>{
            const channel=value/255;
            return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
          }).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
          const text=luminance(getComputedStyle(anchor).color);
          const paper=luminance(getComputedStyle(anchor.closest("nav")).backgroundColor);
          return {contrast:(Math.max(text,paper)+0.05)/(Math.min(text,paper)+0.05),height:anchor.getBoundingClientRect().height};
        });
        assert.ok(result.contrast >= 4.5 && result.height >= 44,JSON.stringify(result));
      }
      await links[0].click();
      assert.equal(await menu.count(),0);
      console.log(`WA-001 ${engine} ${process.env.WA_THEME||"light"} ${width}px opened menu passed (${links.length} links)`);
    }
    const audit=async (surface,selector)=>{
      if(!process.env.WA_AXE_PATH||width!==390)return;
      if(!await page.evaluate(()=>Boolean(window.axe)))await page.addScriptTag({path:process.env.WA_AXE_PATH});
      const findings=await page.evaluate(async selector=>{
        const {violations,incomplete}=await window.axe.run(selector||document,{runOnly:{type:"rule",values:["button-name","label","image-alt","aria-dialog-name","aria-valid-attr","aria-valid-attr-value","color-contrast"]}});
        const summarize=rules=>rules.map(rule=>({id:rule.id,targets:rule.nodes.map(node=>node.target)}));
        return {violations:summarize(violations),manual:summarize(incomplete)};
      },selector);
      console.log("WA axe "+(process.env.WA_THEME||"light")+" "+surface+" "+JSON.stringify(findings));
      assert.deepEqual(findings.violations,[],surface+" has accessibility violations");
    };
    await fit("Storefront");
    await audit("storefront");
    await metrics("storefront");
    const capture=async view=>{
      if(visualMode&&[390,1440].includes(width))await page.screenshot({
        path:join(visualDir,[visualMode,process.env.WA_THEME||"light",width,view].join("-")+".png"),animations:"disabled",
      });
    };
    if(visualMode&&[390,1440].includes(width)){
      await page.locator("#shop").scrollIntoViewIfNeeded();
      await capture("storefront");
      await page.evaluate(()=>window.scrollTo(0,0));
    }
    const profileRequest=checkConfig?page.waitForRequest(r=>new URL(r.url()).pathname==="/api/account/profile"):null;
    await page.locator(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
    if(profileRequest){
      await profileRequest;
      releaseConfig();
    }
    await page.locator("#waAccountRoot.open .wa-account-panel").waitFor();
    await page.locator("#waProfileForm").waitFor();
    if(checkConfig){assert.equal(configReads,1);console.log("WA shared config "+(process.env.WA_THEME||"light")+" requests="+configReads);}
    await metrics("circle profile, cumulative navigation");
    const account=page.locator("#waAccountContent");
    await audit("Circle profile",".wa-account-panel");
    if(visualMode){
      for(const [tab,expected] of [["orders","Tracking WA-QA-TRACK"],["loyalty","WA Classic"],["returns","Replacement "+replacement],["wishlist","Signature Polo Shirt"],["updates","Replacement dispatched"],["support","Synthetic delivery enquiry"]]){
        await page.locator('#waAccountTabs [data-tab="'+tab+'"]').click();
        await account.getByText(expected,{exact:tab!=="orders"&&tab!=="returns"}).first().waitFor();
        if(tab==="loyalty")await account.getByText(/issued · Refund credit/).waitFor();
        if(tab==="returns")await account.getByText(/Refund recorded/).waitFor();
        await fit("WA Circle "+tab);
        assert.ok(await account.evaluate(el=>el.scrollWidth<=el.clientWidth+1),tab+" overflow");
        await capture("circle-"+tab);
      }
      await page.locator("#waSignOut").click();
      await page.locator("#waLoginForm").waitFor();
      await page.goto(origin+"/?store=pk");
      await page.getByRole("button",{name:"View Signature Polo Shirt details"}).click();
      await page.locator("#confirmAddToBag").click();
      await page.locator("#checkoutButton").click();
      const form=page.locator("#waCheckoutForm");
      const submit=page.locator("#waPlaceOrder");
      await submit.click();
      assert.equal(checkoutRequests,0);
      const firstInvalid = form.locator("input:invalid,select:invalid,textarea:invalid").first();
      assert.ok(await firstInvalid.evaluate(field => field === document.activeElement && field.validationMessage.length > 0));
      await capture("checkout-validation");
      for(const [name,value] of Object.entries({fullName:"QA Guest",email:"guest@example.test",phone:"03000000000",addressLine1:"123 Synthetic Street",city:"Lahore"})){
        await form.locator('[name="'+name+'"]').fill(value);
      }
      await form.locator('[name="region"]').selectOption({label:"Punjab"});
      await submit.click();
      await page.getByText("Placing order…",{exact:true}).waitFor();
      assert.ok(await submit.isDisabled());
      await capture("checkout-processing");
      releaseCheckout();
      const paymentAlert = form.getByRole("alert");
      await paymentAlert.filter({hasText:"Simulated payment could not be recorded. Please try again."}).waitFor();
      assert.equal(await paymentAlert.getAttribute("aria-live"),null);
      await capture("checkout-payment-error");
      await submit.click();
      await page.locator("#waCheckoutResult").getByText("WAT-QA-CONFIRMATION",{exact:true}).waitFor();
      await fit("Checkout confirmation");
      await capture("checkout-confirmation");
      await page.getByRole("button",{name:/Create.*account/i}).filter({visible:true}).first().waitFor();
      await capture("checkout-guest-account");
      assert.deepEqual(errors,[],`Runtime errors at ${width}px`);
      console.log(`${visualMode} ${process.env.WA_THEME} ${width}px populated Circle and checkout feedback passed`);
      await page.close();
      continue;
    }
    if(process.env.WA_GUEST_QA==="1"){
      const profile=page.locator("#waProfileForm");
      await profile.locator("[name=fullName]").fill("Updated QA Member");
      await profile.locator("button[type=submit]").click();
      await account.getByText("Your details have been updated.",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Close account",exact:true}).click();
      await page.locator(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
      await page.getByRole("heading",{name:/Updated QA Member/}).waitFor();
      const tabs=page.locator("#waAccountTabs");
      for(const [tab,message] of [
        ["orders","Your first order is waiting."],["addresses","Saved addresses."],
        ["loyalty","No points transactions yet."],["returns","No delivered, paid orders are eligible right now."],
        ["wishlist","Save a piece from its product options to keep it here."],
        ["updates","Your order, return, and support updates will appear here."],["support","Start a ticket"],
      ]){
        await tabs.locator(`[data-tab="${tab}"]`).click();
        await account.getByText(message,{exact:true}).waitFor();
      }
      await tabs.locator('[data-tab="profile"]').click();
      console.log(`WA Circle profile save and account empty states passed at ${width}px`);

      testingActions=true;
      const openAccount=()=>page.locator(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
      const closeAccount=()=>page.getByRole("button",{name:"Close account",exact:true}).click();
      const tab=name=>tabs.locator(`[data-tab="${name}"]`).click();
      const visible=label=>account.getByText(label,{exact:true}).waitFor();
      await tab("addresses");
      const address=page.locator("#waAddressForm");
      await address.locator('[type="submit"]').click();
      assert.equal(addressWrites,0);
      for(const [name,value] of Object.entries({label:"QA Home",recipientName:"QA Member",phone:"03000000000",addressLine1:"12 QA Street",city:"Lahore"})){
        await address.locator(`[name="${name}"]`).fill(value);
      }
      await address.locator('[type="submit"]').click();
      await visible("Address saved successfully.");
      await page.locator("[data-edit-address]").click();
      await address.locator("[name=label]").fill("Discard this");
      await address.getByRole("button",{name:"Cancel editing"}).click();
      await visible("QA Home");
      assert.equal(addressWrites,1);
      await page.locator("[data-edit-address]").click();
      await address.locator("[name=label]").fill("QA Studio");
      await address.locator('[type="submit"]').click();
      await visible("QA Studio");
      await page.locator("[data-default-address]").click();
      await visible("Default address updated.");
      await closeAccount();
      await openAccount();
      await page.locator(".wa-address-default").waitFor();
      page.once("dialog",dialog=>dialog.accept());
      await page.locator("[data-delete-address]").click();
      await visible("Address removed.");
      assert.equal(await page.locator(".wa-address-card").count(),0);
      await tab("updates");
      await visible("Order update");
      assert.equal((await account.innerText()).match(/New ·/g)?.length,1);
      await page.locator("[data-update-id]").click();
      await visible("Your first order is waiting.");
      await closeAccount();
      await openAccount();
      await tab("updates");
      await visible("Order update");
      assert.doesNotMatch(await account.innerText(),/New ·/);
      await tab("profile");
      failNotifications=true;
      await tab("updates");
      await visible("Loading updates…");
      releaseNotifications();
      await visible("Synthetic update service unavailable.");
      failNotifications=false;
      await tab("profile");
      await tab("updates");
      await visible("Order update");
      await tab("support");
      await visible("Start a ticket");
      await account.getByLabel("Subject").fill("Synthetic question");
      await account.getByLabel("Message").fill("Where is my preview order?");
      await account.getByRole("button",{name:"Send to Client Services"}).click();
      await visible("Where is my preview order?");
      await account.getByLabel("Reply").fill("Thank you for your help.");
      await account.getByRole("button",{name:"Send reply"}).click();
      await visible("Thank you for your help.");
      await account.getByRole("button",{name:"All tickets"}).click();
      await visible("Synthetic question");
      assert.doesNotMatch(await account.innerText(),/New reply/);
      await account.getByRole("button",{name:"Open ticket"}).click();
      await visible("Thank you for your help.");
      await account.getByRole("button",{name:"All tickets"}).click();
      tickets[0].status="closed";
      await account.getByRole("button",{name:"Open ticket"}).click();
      await visible("closed");
      assert.equal(await account.getByRole("button",{name:"Send reply"}).count(),0);
      await closeAccount();
      await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).press("Enter");
      await page.getByRole("button",{name:"Save to wishlist"}).click();
      await page.getByRole("button",{name:"Saved to wishlist"}).waitFor();
      await page.getByRole("button",{name:"Close product options"}).click();
      await openAccount();
      await tab("wishlist");
      await visible("Signature Polo Shirt");
      await account.getByRole("button",{name:"View options"}).click();
      await page.locator("#productOptionsTitle").waitFor();
      await page.getByRole("button",{name:"Close product options"}).click();
      await openAccount();
      await tab("wishlist");
      await account.getByRole("button",{name:"Remove",exact:true}).click();
      await visible("Save a piece from its product options to keep it here.");
      testingActions=false;
      await tab("profile");
      console.log(`WA Circle actions passed at ${width}px`);
      const fields={fullName:"QA Draft",email:"draft@example.test",phone:"03000000000",addressLine1:"Line One",addressLine2:"Line Two",city:"Test City",region:"Punjab",postalCode:"00000"};
      const seed=async()=>{
        await page.locator("#waCheckoutForm").evaluate((form,values)=>{
          for(const [key,value] of Object.entries(values))form.elements.namedItem(key).value=value;
        },fields);
        await page.locator("#waCheckoutReceiptFile").setInputFiles({name:"qa.png",mimeType:"image/png",buffer:Buffer.from("synthetic")});
      };
      const empty=async()=>{
        assert.ok(await page.locator("#waCheckoutForm").evaluate((form,names)=>names.every(name=>!form.elements.namedItem(name).value),Object.keys(fields)));
        assert.equal(await page.locator("#waCheckoutReceiptFile").evaluate(input=>input.files.length),0);
      };
      await seed();
      await page.locator("#waSignOut").click();
      await page.locator("#waLoginForm").waitFor();
      await empty();
      await seed();
      await page.locator("#waLoginForm [name=email]").fill("second@example.test");
      await page.locator("#waLoginForm [name=password]").fill("synthetic-test-password");
      await page.locator("#waLoginForm button[type=submit]").click();
      await page.getByText(/Second QA Member/).first().waitFor();
      await empty();
      await page.getByRole("button",{name:"Close account",exact:true}).click();
      await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).press("Enter");
      await page.locator("#confirmAddToBag").press("Enter");
      await page.getByRole("button",{name:/Continue to checkout/}).click();
      const checkout=page.locator("#waCheckoutForm");
      await checkout.waitFor();
      assert.ok(await checkout.evaluate(form=>form.scrollWidth<=form.clientWidth+1));
      await fit("Checkout storefront");
      assert.equal(await page.locator("#waCheckoutError").getAttribute("role"),"alert");
      await audit("checkout","#checkoutPreviewModal");
      if(process.env.WA_CHECK_FOCUS==="1"){
        assert.equal(await page.evaluate(()=>document.activeElement.id),"checkoutPreviewClose");
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#checkoutPreviewModal").getAttribute("aria-hidden"),"true");
        assert.equal(await page.locator("#bagDrawer").getAttribute("aria-hidden"),"false");
        assert.equal(await page.evaluate(()=>document.activeElement.id),"checkoutButton");
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#bagDrawer").getAttribute("aria-hidden"),"true");
        console.log(engine+" checkout Escape and focus passed at "+width+"px");
      }
      await page.goto(origin+"/admin.html");
      await page.getByText(owner.email,{exact:true}).waitFor();
      await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async value=>{window.qaCopied=value;}}}));
      if(width<=720)await page.getByLabel("Workspace",{exact:true}).selectOption("orders");
      else await page.locator('.side-nav [data-view="orders"]').click();
      await page.getByRole("row").filter({hasText:order.order_number}).getByRole("button",{name:/Details/}).click();
      const detail=page.locator("#orderDetail");
      await detail.getByText("Guest order",{exact:true}).waitFor();
      const rendered=await detail.innerText();
      for(const value of [...Object.values(delivery),order.guest_email])assert.ok(rendered.includes(value),value);
      for(const [label,value] of [["Copy phone number",delivery.phone],["Copy delivery address","123 Synthetic Street\nSuite 42\nTest City, Punjab, 00000\nPK"]]){
        await detail.getByRole("button",{name:label,exact:true}).click();
        assert.equal(await page.evaluate(()=>window.qaCopied),value);
      }
      await fit("Control Room order");
      await audit("Control Room order","#orderDetail");
      await metrics("control room order");
      assert.deepEqual(errors,[]);
      console.log(`Guest acceptance passed at ${width}px, ${process.env.WA_THEME||"light"}`);
      if(width===390){
        await page.getByRole("button",{name:"Close ×",exact:true}).click();
        await page.getByLabel("Workspace",{exact:true}).selectOption("inventory");
        await page.getByRole("button",{name:"Edit product",exact:true}).click();
        await page.locator("#editProductVariants summary").click();
        await page.locator("#editProductVariants").getByLabel("Unit cost (PKR)").fill("1500.50");
          await page.getByLabel("Gallery for Synthetic Cream secondary").selectOption("v:qa-variant");
          page.once("dialog",dialog=>dialog.accept());
          await page.locator('[data-remove-photo="qa-secondary"]').tap();
          await page.getByText("Photo removed.",{exact:true}).waitFor();
          assert.equal(await page.getByLabel("Gallery for Synthetic Cream secondary").count(),0);
          assert.equal(await page.getByLabel("Gallery for Synthetic Burgundy primary").count(),1);
          const pending=await page.locator("#editProductForm").evaluate(form=>form.readVariantChanges());
          assert.equal(pending.variants[0].costMinor,150050);
          assert.deepEqual(pending.assignments,[]);
          await fit("Mobile media editor after fixture deletion");
          const photoForm=page.locator("#productPhotoForm");
          const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1sAAAAASUVORK5CYII=","base64");
          for(const [alt,scope,value] of [["Synthetic colour upload","colour","Burgundy"],["Synthetic variant upload","variantId","qa-variant"]]){
            await photoForm.locator('[name="photo"]').setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:png});
            await photoForm.locator('[name="alt"]').fill(alt);
            await photoForm.locator('[name="'+scope+'"]').selectOption(value);
            await photoForm.getByRole("button",{name:"Upload photo",exact:true}).tap();
            await page.locator("#uploadedProductPhotos [data-photo-row]").filter({hasText:alt}).waitFor();
            const photo=savedPhotos.find(row=>row.alt_text===alt);
            assert.equal(scope==="colour"?photo.colour:photo.variant_id,value);
          }
          const uploaded=page.locator("#uploadedProductPhotos p").filter({hasText:"Synthetic variant upload"});
          await uploaded.getByRole("button",{name:"Move up"}).tap();
          await page.locator("#uploadedProductPhotos [data-photo-row]").nth(1).filter({hasText:"Synthetic variant upload"}).waitFor();
          await uploaded.getByRole("button",{name:"Move up"}).tap();
          await uploaded.filter({hasText:"Main photo"}).waitFor();
          assert.equal(savedPhotos[0].alt_text,"Synthetic variant upload");
          const primaryId=savedPhotos[0].id;
          await page.locator('[data-photo-row="'+primaryId+'"] [data-photo-replace]').tap();
          await photoForm.locator('[name="photo"]').setInputFiles({name:"replacement.png",mimeType:"image/png",buffer:png});
          await photoForm.locator('[name="alt"]').fill("Synthetic replacement photo");
          await photoForm.getByRole("button",{name:"Replace photo",exact:true}).tap();
          await page.getByText("Photo replaced.",{exact:true}).waitFor();
          page.once("dialog",dialog=>dialog.accept());
          await page.locator("#cancelProductEdit").click();
          await page.getByRole("button",{name:"Edit product",exact:true}).click();
          await page.locator("#uploadedProductPhotos [data-photo-row]").first().filter({hasText:"Synthetic replacement photo"}).waitFor();
          assert.equal(savedPhotos[0].id,primaryId);
          assert.equal(savedPhotos[0].variant_id,"qa-variant");
          await fit("Mobile media editor after upload and reorder");
          console.log("390px media upload and primary order saved in "+(process.env.WA_THEME||"light"));
          console.log("390px media deletion preserved pending variant cost in "+(process.env.WA_THEME||"light"));
      }
      await page.close();
      continue;
    }
    if(deviceMatrix){
      for(const [tab,expected] of [["orders","Tracking WA-QA-TRACK"],["loyalty","WA Classic"],["returns","Replacement "+replacement],["wishlist","Signature Polo Shirt"],["updates","Replacement dispatched"],["support","Synthetic delivery enquiry"]]){
        await page.locator('#waAccountTabs [data-tab="'+tab+'"]').click();
        await account.getByText(expected).first().waitFor();
        await fit("Populated WA Circle "+tab);
        assert.ok(await account.evaluate(el=>el.scrollWidth<=el.clientWidth+1),tab+" overflow");
      }
    }else for(const [tab,expected] of [["orders","Your first order is waiting."],["addresses","Saved addresses."],["loyalty","No points transactions yet."],["returns","No delivered, paid orders are eligible right now."],["wishlist","Save a piece from its product options to keep it here."],["updates","Your order, return, and support updates will appear here."],["support","Start a ticket"]]){
      await page.locator('#waAccountTabs [data-tab="'+tab+'"]').click();
      await account.getByText(expected,{exact:true}).waitFor();
      await fit("WA Circle "+tab);
      assert.ok(await account.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Account content overflow on "+tab+" at "+width);
    }
    const panel=await page.locator("#waAccountRoot.open .wa-account-panel").boundingBox();
    assert.ok(panel.x>=-1&&panel.x+panel.width<=width+1,`Account bounds at ${width}px`);
    await page.goto(origin+"/admin.html");
    await page.getByText(owner.email,{exact:true}).waitFor();
    for(const [view,label,anchor] of [["inventory","Inventory","QA Premium Tee"],["customers","Customers","Synthetic Customer"],["finance","Finance","Synthetic courier expense"],["staff","Staff access","Create staff account"],["commercial","Delivery and discounts","Save delivery zone"],["content","Storefront copy","Promotional banner"]]){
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
        page.once("dialog",dialog=>dialog.accept());
        await page.locator("#cancelProductEdit").click();
        await page.locator("#editProductForm").waitFor({state:"hidden"});
      }
    }
    const sessionCheck=page.waitForResponse(r=>r.url().endsWith("/api/admin/me")&&adminSignedOut);
    await page.getByRole("button",{name:/Sign out/}).click();
    assert.equal((await sessionCheck).status(),401);
    await page.locator("#loginEmail").waitFor();
    assert.equal(await page.locator(".admin-shell").evaluate(el=>el.inert),true);
    assert.deepEqual(errors,[],`Runtime errors at ${width}px`);
    console.log(`${engine} ${process.env.WA_THEME||"light"} ${width}x${height} passed storefront, signed-in WA Circle and admin workspace checks`);
    await page.close();
  }
}finally{await browser.close();}
