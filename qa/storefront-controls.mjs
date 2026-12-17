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
  ["zeta-polo", "Zeta Polo", "Men", 650000, "Burgundy", "M"],
  ["alpha-set", "Alpha Set", "Women", 900000, "Cream", "L"],
  ["beta-tee", "Beta Tee", "Unisex", 350000, "Black", "S"],
].map(([slug,name,category,price,colour,size])=>({
  id:slug, slug, name, category, price_minor:String(price),
  variants:[{id:slug+"-variant",colour,size,available:true,price_minor:String(price)}],
}));
products[0].specifications = { completeLook:["alpha-set"], related:["beta-tee"] };
products[0].variants.push({id:"sold-out",colour:"Burgundy",size:"XL",available:false,price_minor:"650000"});
products[0].variants.push({id:"black-small",colour:"Black",size:"S",available:true,price_minor:"700000"});
const mime = {html:"text/html",css:"text/css",js:"application/javascript",svg:"image/svg+xml"};
try {
  for (const width of [390,768,1440]) {
    for (const theme of ["light","dark"]) {
      const page = await browser.newPage({viewport:{width,height:900},hasTouch:width<1024,reducedMotion:"reduce"});
      await page.addInitScript(theme=>localStorage.setItem("wa-theme",theme),theme);
      let signups=0;
      await page.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==="/api/catalog")return route.fulfill({json:{products}});
        if(url.pathname==="/api/checkout/config")return route.fulfill({json:{previewOrdersEnabled:true}});
        if(url.pathname==="/api/newsletter"){
          assert.deepEqual(route.request().postDataJSON(),{email:"audit@example.test",consent:true,website:""});
          signups++;
          return route.fulfill(signups===1?{status:503,json:{message:"Synthetic signup unavailable"}}:{json:{}});
        }
        if(url.pathname.startsWith("/api/"))return route.fulfill({status:404,json:{}});
        const file=url.pathname==="/"? "index.html":basename(url.pathname);
        try {
          await route.fulfill({contentType:mime[file.split(".").at(-1)]||"application/octet-stream",
            body:await readFile(new URL("../"+file,import.meta.url))});
        } catch { await route.abort(); }
      });
      const by=selector=>page.locator(selector);
      const wait=async (test,label)=>{
        await page.waitForFunction(test,null,{timeout:5000}).catch(error=>{throw new Error(label,{cause:error});});
        console.log([engine,theme,width,label].join(" · "));
      };
      const gate=by("#countryGate");
      await page.goto(origin+"/");
      await gate.waitFor();
      for(const market of ["Qatar","Dubai","France","USA","Australia","United Kingdom"]){
        const card=gate.getByRole("listitem").filter({hasText:market});
        assert.match(await card.innerText(),/Coming soon/);
        assert.equal(await card.getByRole("link").count(),0);
        console.log([engine,theme,width,market+" coming soon"].join(" · "));
      }
      await by("#countryContinue").click();
      await wait(()=>!document.body.classList.contains("country-gate-open"),"Pakistan selection");
      await wait(()=>document.querySelector("#productGrid").textContent.includes("Alpha Set"),"Catalogue data");
      await page.reload();
      await wait(()=>!document.body.classList.contains("country-gate-open"),"Pakistan refresh");
      if(await by("#countrySwitch").isVisible()) await by("#countrySwitch").click();
      else await page.goto(origin+"/");
      await gate.waitFor();
      await page.goBack();
      await wait(()=>!document.body.classList.contains("country-gate-open"),"Country switch and browser back");
      await by("#themeToggle").click();
      assert.equal(await by("html").getAttribute("data-theme"),theme==="light"?"dark":"light");
      await by("#themeToggle").click();
      const names=()=>by("#productGrid .product-title").allTextContents();
      for(const product of products){
        await by(`#filters [data-filter="${product.category}"]`).click();
        assert.deepEqual(await names(),[product.name]);
        console.log([engine,theme,width,product.category+" collection"].join(" · "));
      }
      await by('#filters [data-filter="All"]').click();
      for(const [order,expected] of Object.entries({featured:[0,1,2],low:[2,0,1],high:[1,0,2],name:[1,2,0]})){
        await by("#sortSelect").selectOption(order);
        assert.deepEqual(await names(),expected.map(i=>products[i].name));
        console.log([engine,theme,width,order+" sort"].join(" · "));
      }
      if(width===390){
        await by("#collectionSearch").fill("zeta");
        await by('#filters [data-filter="Men"]').click();
        await by("#collectionColour").selectOption("Black");
        await by("#collectionSize").selectOption("S");
        await by("#collectionPrice").selectOption("middle");
        await by("#collectionStock").selectOption("available");
        await by(".product-title a").click();
        await by("h1#productOptionsTitle").waitFor();
        await by('[data-option-color="Burgundy"]').click();
        assert.equal(new URL(page.url()).searchParams.get("colour"),"Burgundy");
        assert.equal(new URL(page.url()).searchParams.get("size"),"M");
        await page.evaluate(()=>Object.defineProperty(navigator,"share",{value:async data=>{window.sharedUrl=data.url;}}));
        await by(".product-page-link").click();
        assert.equal(await page.evaluate(()=>window.sharedUrl),origin+"/?store=pk&product=zeta-polo&colour=Burgundy&size=M");
        if(theme==="light")await by(".product-page-back").click();
        else await page.goBack();
        await by(".product-title a").first().waitFor();
        assert.deepEqual(await names(),["Zeta Polo"]);
        for(const [id,value] of Object.entries({collectionSearch:"zeta",collectionSize:"S",collectionColour:"Black",collectionPrice:"middle",collectionStock:"available",sortSelect:"name"})){
          assert.equal(await by("#"+id).inputValue(),value);
        }
        assert.equal(await by('#filters [data-filter="Men"]').getAttribute("aria-pressed"),"true");
        await by('#siteFooter a[data-filter="All"]').click();
        console.log(engine,theme,"filtered return and selected variant share passed");
      }
      await by("#collectionSearch").fill("men");
      assert.deepEqual(await names(),["Zeta Polo"]);
      assert.deepEqual(await by("#pieceSuggestions option").evaluateAll(items=>items.map(item=>item.value)),["Zeta Polo"]);
      await by("#collectionSearch").fill("women’s");
      assert.deepEqual(await names(),["Alpha Set"]);
      await by("#collectionSearch").fill("");
      await by("#collectionPrice").selectOption("under");
      assert.deepEqual(await names(),["Beta Tee"]);
      await by("#collectionPrice").selectOption("above");
      await by("#clearCollection").click();
      assert.equal(await by("#collectionPrice").inputValue(),"");
      await by("#collectionPrice").selectOption("middle");
      await by("#collectionStock").selectOption("available");
      await by("#collectionSize").selectOption("S");
      await by("#collectionColour").selectOption("Black");
      assert.deepEqual(await names(),["Zeta Polo"]);
      assert.match(await by(".product-price").innerText(),/7,000/);
      assert.match(await by(".product-title a").getAttribute("href"),/colour=Black&size=S/);
      await by(".product-image-wrap").click();
      assert.equal(await by("#selectedColour").textContent(),"Black");
      assert.equal(await by(".options-product-info").evaluate(node=>getComputedStyle(node).overflowY),"visible");
      assert.equal(await by(".option-size.selected").textContent(),"S");
      assert.deepEqual(await by(".option-size").allTextContents(),["S","M","XL"]);
      await by("#productOptionsClose").click();
      await by("#collectionSize").selectOption("XL");
      await by("#collectionColour").selectOption("Burgundy");
      assert.deepEqual(await names(),[]);
      await by("#collectionStock").selectOption("sold");
      assert.deepEqual(await names(),["Zeta Polo"]);
      assert.match(await by(".product-sizes").textContent(),/Sold out/);
      await by(".product-image-wrap").click();
      assert.equal(await by(".option-size.selected").textContent(),"XL");
      assert(await by("#confirmAddToBag").isDisabled());
      await by("#productOptionsClose").click();
      await by("#collectionPrice").selectOption("under");
      await by("#clearCollection").click();
      assert.equal(await by("#collectionStock").inputValue(),"");
      console.log(engine,width,theme,"variant price, search, selected options and stock filters passed");
      await by("#collectionSize").selectOption("M");
      await by("#collectionColour").selectOption("Burgundy");
      assert.deepEqual(await names(),["Zeta Polo"]);
      await by("#collectionSearch").fill("missing fabrication");
      await by("#clearCollection").click();
      assert.equal((await names()).length,3);
      console.log([engine,theme,width,"Size/colour and empty search reset"].join(" · "));
      await by(await by("#searchToggle").isVisible() ? "#searchToggle" : "#mobileSearchAction").click();
      await by("#searchInput").fill("alpha");
      assert.deepEqual(await names(),["Alpha Set"]);
      await by("#searchClose").click();
      assert.equal(await by("#searchInput").isVisible(),false);
      await by("#collectionSearch").fill("");
      console.log([engine,theme,width,"Header search and close"].join(" · "));
      for(const target of ["shipping","returns","privacy","terms"]){
        await by(`.footer-column a[href="#footer-policy-${target}"]`).first().click();
        assert.equal(await by(`#footer-policy-${target}`).getAttribute("open"),"");
        console.log([engine,theme,width,target+" footer policy"].join(" · "));
      }
      for(const item of await by("#help details").all()){
        await item.locator("summary").click();
        assert.equal(await item.getAttribute("open"),"");
      }
      assert.equal(await by(".footer-social-link").getAttribute("href"),"https://instagram.com/_waqaralanabi");
      console.log([engine,theme,width,"Help disclosures and configured Instagram destination"].join(" · "));
      const form=by("#newsletterForm");
      await form.locator('[name="email"]').fill("audit@example.test");
      await form.locator('button[type="submit"]').click();
      assert.equal(signups,0);
      await form.locator('[name="consent"]').check();
      await form.locator('button[type="submit"]').click();
      await wait(()=>document.querySelector("#newsletterMessage").textContent.includes("Synthetic signup unavailable"),"Newsletter validation and failure");
      await form.locator('button[type="submit"]').click();
      await wait(()=>document.querySelector("#newsletterMessage").textContent.includes("signed up"),"Newsletter retry and confirmation");
      await by("#backTop").click();
      await wait(()=>window.scrollY===0,"Back to top");
      for(const [selector,category] of [
        [".category-men","Men"],[".category-women","Women"],
        ['#siteFooter a[data-filter="Men"]',"Men"],['#siteFooter a[data-filter="Women"]',"Women"],
        ['#siteFooter a[data-filter="All"]',"All"],[".storefront-shop-button","All"],
      ]){
        await by("#collectionSearch").fill("missing item");
        await by(selector).click();
        assert.equal(await by(`#filters [data-filter="${category}"]`).getAttribute("aria-pressed"),"true");
        assert.equal(await by("#collectionSearch").inputValue(),"");
        assert.equal((await names()).length,category==="All"?3:1);
        console.log([engine,theme,width,selector+" navigation"].join(" · "));
      }
      for(const look of ["sweatshirt","tee","trousers"]){
        await by(`[data-look="${look}"]`).click();
        assert.equal(await by("#collectionSearch").inputValue(),look);
        console.log([engine,theme,width,look+" lookbook"].join(" · "));
      }
      for(const entry of await by("#siteFooter [data-client-services]:visible").all()){
        await entry.click();
        await by("#waLoginForm").waitFor();
        await page.getByRole("button",{name:"Close account"}).click();
      }
      if(await by("#mobileSearchAction").isVisible()){
        for(const [label,hash] of [["Home","#top"],["Discover collection","#shop"],["Our story","#story"]]){
          await page.getByRole("navigation",{name:"App navigation"}).getByRole("link",{name:label,exact:true}).click();
          assert.equal(new URL(page.url()).hash,hash);
        }
        await by("#mobileBagAction").click();
        assert.equal(await by("#bagDrawer").getAttribute("aria-hidden"),"false");
        await by("#bagClose").click();
        await by(".wa-mobile-account").click();
        await by("#waLoginForm").waitFor();
        await page.getByRole("button",{name:"Close account"}).click();
      }
      await page.goto(origin+"/?store=pk&product=zeta-polo");
      await by("h1#productOptionsTitle").waitFor();
      assert.equal(await by("h1#productOptionsTitle").innerText(),"Zeta Polo");
      assert.match(await page.title(),/^Zeta Polo/);
      assert.equal(await by(".options-product-info").evaluate(node=>getComputedStyle(node).overflowY),"visible");
      assert.equal(await by(".options-product-info").evaluate(node=>getComputedStyle(node).maxHeight),"none");
      await by('#siteFooter a[data-filter="Women"]').click();
      await wait(()=>document.querySelector('#filters [data-filter="Women"]').getAttribute('aria-pressed')==='true',"Dedicated product to women's collection");
      await wait(()=>document.querySelector("#productGrid").textContent.includes("Alpha Set"),"Women catalogue data");
      assert.deepEqual(await names(),["Alpha Set"]);
      assert.equal(new URL(page.url()).searchParams.get("category"),"Women");
      // Playwright 1.56 Firefox page.reload() adds a duplicate history entry.
      // Trigger a real reload and check the actual collection before using Back once.
      await Promise.all([page.waitForEvent("load"),page.evaluate(()=>location.reload())]);
      await wait(()=>document.querySelector("#productGrid").textContent.includes("Alpha Set"),"Refreshed catalogue");
      await wait(()=>document.querySelector('#filters [data-filter="Women"]').getAttribute('aria-pressed')==='true',"Refresh preserves category");
      await page.goBack();
      await by("h1#productOptionsTitle").waitFor();
      const related=by(".product-page-related");
      assert.match(await related.filter({hasText:"Complete the Look"}).getByRole("link",{name:"Alpha Set"}).getAttribute("href"),/product=alpha-set/);
      await related.filter({hasText:"Complete the Look"}).getByRole("link",{name:"Alpha Set"}).click();
      assert.equal(await by("h1#productOptionsTitle").innerText(),"Alpha Set");
      await page.goBack();
      await by("h1#productOptionsTitle").waitFor();
      await related.filter({hasText:"More from the collection"}).getByRole("link",{name:"Beta Tee"}).click();
      assert.equal(await by("h1#productOptionsTitle").innerText(),"Beta Tee");
      await page.goBack();
      await by("h1#productOptionsTitle").waitFor();
      assert.ok(await by('[data-option-size="XL"]').isDisabled());
      assert.ok(await by('[data-option-size="S"]').isDisabled());
      await by('[data-option-color="Black"]').click();
      assert.ok(await by('[data-option-size="M"]').isDisabled());
      await by('[data-option-size="S"]').click();
      assert.match(await by(".options-price").innerText(),/7,000/);
      await by('[data-option-color="Burgundy"]').click();
      await by('[data-option-size="M"]').click();
      await by("#confirmAddToBag").click();
      assert.match(await by("#subtotal").innerText(),/6,500/);
      await by("#bagItems").getByRole("button",{name:"Increase quantity"}).click();
      assert.match(await by("#subtotal").innerText(),/13,000/);
      await by("#bagItems").getByRole("button",{name:"Decrease quantity"}).click();
      assert.match(await by("#subtotal").innerText(),/6,500/);
      await page.reload();
      await by("h1#productOptionsTitle").waitFor();
      await by(await by("#bagOpen").isVisible()?"#bagOpen":"#mobileBagAction").click();
      assert.equal(await by("#bagItems .bag-line h3").textContent(),"Zeta Polo");
      await by("#bagItems .remove-item").click();
      assert.equal(await by("#bagItems .bag-line").count(),0);
      assert.ok(await by("#checkoutButton").isDisabled());
      console.log([engine,theme,width,"Dedicated products, recommendations, stock and bag"].join(" · "));
      await page.goto(origin+"/?store=pk&product=absent");
      await wait(()=>document.querySelector("#productPageStatus")?.textContent.includes("unavailable"),"Missing product");
      if(width===390&&theme==="light"){
        await page.route("**/api/catalog",route=>route.fulfill({json:{products:[{...products[1],name:"Women's Co-ord Set"}]}}));
        await page.goto(origin+"/?store=pk");
        await by(".product-title a").waitFor();
        await by("#collectionSearch").fill("coord");
        assert.deepEqual(await names(),["Women's Co-ord Set"]);
        assert.equal(await by("#pieceSuggestions option").getAttribute("value"),"Women's Co-ord Set");
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
