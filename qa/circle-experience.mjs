import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const engines = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine = process.env.WA_BROWSER || "chromium";
const browser = await engines[engine].launch(engine === "chromium" ? {
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args: ["--no-sandbox"],
} : {});
const origin = "https://waqar-al-anabi-preview.pages.dev";
const products = [
  {id:"tee",slug:"tee",name:"Synthetic Tee",price_minor:"650000",variants:[
    {id:"standard",colour:"White",size:"M",available:true,price_minor:null},
    {id:"sold",colour:"Black",size:"S",available:false},
    {id:"premium",colour:"Black",size:"L",available:true,price_minor:"730000"},
  ]},
];
const mime={html:"text/html",css:"text/css",js:"application/javascript",svg:"image/svg+xml"};
try{
  for(const width of [320,390,768,1440])for(const theme of ["light","dark"]){
    const page=await browser.newPage({viewport:{width,height:900},locale:"en-US",hasTouch:width<1024,reducedMotion:"reduce"});
    page.setDefaultTimeout(6500);
    const errors=[],sent=[];
    let attempts=0,failLoad=false;
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(theme=>localStorage.setItem("wa-theme",theme),theme);
    const order={id:"order",order_number:"WAT-CIRCLE-32",status:"shipped",currency:"PKR",payment_status:"paid",
      items:[{id:"item",productName:"Synthetic Tee",name:"Synthetic Tee",remainingQuantity:2,remainingMinor:"1300000"}]};
    const membership=theme==="dark"?{current:{name:"WA Signature",benefits:"Synthetic benefit"},
      next:{name:"WA Privé",minimumPoints:500}}:null;
    const fixtures={
      "/catalog":{products},"/checkout/config":{previewOrdersEnabled:true},
      "/account/profile":{customer:{fullName:"Circle Member",email:"member@example.test",memberSince:"2026-10-20"}},
      "/account/addresses":{addresses:[]},"/account/orders":{orders:[order]},
      "/account/loyalty":{loyalty:{lifetimeEarned:"135",balance:"80",membership}},
      "/account/loyalty/transactions":{transactions:[]},
      "/account/store-credit":{balanceMinor:"0",entries:[],enabled:false},
      "/account/support":{tickets:[]},
      "/account/returns":{orders:[{...order,status:"delivered",delivered_at:"2026-12-15"}],requests:[]},
    };
    await page.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.startsWith("/api/")){
        const path=url.pathname.slice(4);
        if(path==="/auth/login"){
          if(++attempts===1)return route.fulfill({status:429,headers:{"Retry-After":"120"},json:{}});
          failLoad=true;
          return route.fulfill({json:{}});
        }
        if(path==="/account/loyalty"&&failLoad){
          failLoad=false;
          return route.fulfill({status:503,json:{}});
        }
        if(path==="/account/orders"){
          const offset=Number(url.searchParams.get("offset"));
          return route.fulfill({json:{orders:offset?[{...order,order_number:"WAT-OLDER"}]:[order],pagination:{offset,total:51}}});
        }
        if(path==="/account/notifications")return route.fulfill({status:401,json:{}});
        if(path==="/account/returns"&&req.method()==="POST"){
          sent.push(req.postDataJSON());
          fixtures[path]={orders:[],requests:[{...order,kind:"exchange",status:"approved",credit_minor:"650000",
            replacement_items:[{name:"Synthetic Tee",colour:"Black",size:"L",quantity:1}]}]};
          return route.fulfill({status:201,json:{}});
        }
        return route.fulfill({json:fixtures[path]||{}});
      }
      const file=basename(url.pathname)||"index.html";
      if(!Object.hasOwn(mime,file.split(".").at(-1)))return route.abort();
      try{await route.fulfill({contentType:mime[file.split(".").at(-1)],body:await readFile(new URL("../"+file,import.meta.url))});}
      catch{await route.abort();}
    });
    const by=s=>page.locator(s),tab=name=>by("#waAccountTabs [data-tab="+name+"]").click();
    const fits=async label=>{
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      for(const selector of [".wa-account-panel","#waAccountContent","#waAccountTabs","#waReturnForm"]){
        if(await by(selector).count())assert.ok(await by(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1),[width,theme,label,selector].join(" "));
      }
    };
    console.log(engine,width,theme);
    await page.goto(origin+"/?store=pk");
    await by(".wa-account-trigger:visible,.wa-mobile-account:visible").first().click();
    await by("#waProfileForm").waitFor();
    await tab("loyalty");
    await by("#waStoreCredit strong").waitFor();
    assert.equal(await by("html").getAttribute("data-theme")||"light",theme);
    if(membership){
      assert.equal(await by(".circle-card h4").innerText(),"WA Signature");
      assert.match(await by(".circle-membership").innerText(),/365 points to go/);
      assert.equal(await by("[data-tier]").count(),0);
    }else{
      for(const [i,name] of ["WA Classic","WA Signature","WA Privé"].entries()){
        await by("[data-tier]").nth(i).click();
        assert.equal(await by(".circle-card h4").innerText(),name);
      }
    }
    if(process.env.WA_CIRCLE_SHOTS&&engine==="chromium")await page.screenshot({path:"../member-"+width+theme+".png"});
    await fits("membership");
    await tab("orders");
    assert.equal((await by('[aria-current="step"]').innerText()).trim(),"Shipped");
    await page.getByRole("button",{name:"Older orders"}).click();
    await page.getByText("WAT-OLDER",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Newer orders"}).click();
    await page.getByText(order.order_number,{exact:true}).waitFor();
    await by("[data-order-support]").click();
    assert.equal(await by('#waAccountContent [name="subject"]').inputValue(),"Order "+order.order_number);
    await tab("returns");
    await by("[data-return-item]").selectOption("2");
    assert.equal(await by("[data-side]").count(),4);
    await by("[data-return-item]").selectOption("1");
    assert.equal(await by("[data-side]").count(),2);
    await by("#waReturnForm [name=kind]").selectOption("exchange");
    await by("[data-product]").selectOption("0");
    await by("[data-colour]").selectOption("White");
    await by("[data-size]").selectOption("standard");
    assert.match(await by("#waReturnEstimate").innerText(),/Difference: .*0\.00/);
    await by("[data-colour]").selectOption("Black");
    assert.equal(await by("[data-size]").inputValue(),"");
    assert.equal(await by('#waReplacement [value="sold"]').count(),0);
    await by("[data-size]").selectOption("premium");
    assert.match(await by("#waReturnEstimate").innerText(),/7,300.*Difference: .*800/);
    await fits("exchange");
    await by("#waReturnForm [name=reason]").fill("Change of fit");
    await by("#waReturnForm [name=condition]").check();
    const submit=()=>by("#waReturnForm").evaluate(form=>{form.requestSubmit();form.requestSubmit();});
    await submit();
    assert.equal(sent.length,0);
    for(const input of await by("[data-side]").all()){
      await input.setInputFiles({name:"sample.png",mimeType:"image/png",buffer:Buffer.from("fixture")});
    }
    await submit();
    await page.getByText(/rider’s tracking receipt/).waitFor();
    assert.equal(sent.length,1);
    assert.equal(sent[0].items[0].photos.length,1);
    assert.deepEqual(sent[0].replacement,[{id:"premium",quantity:1}]);
    await tab("updates");
    await by("#waLoginForm").waitFor();
    assert.match(await by("#waAccountFeedback").innerText(),/expired/);
    assert.doesNotMatch(await by("#waAccountRoot").innerText(),/Circle Member|WAT-CIRCLE/);
    await by("#waLoginForm [name=email]").fill("member@example.test");
    await by("#waLoginForm [name=password]").fill("synthetic-member");
    await by("#waLoginForm button").click();
    await page.getByText(/Try again in 2 minutes/).waitFor();
    await by("#waLoginForm button").click();
    await page.getByRole("button",{name:"Reload account"}).click();
    await by("#waProfileForm").waitFor();
    assert.equal(attempts,2);
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close();}
