import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const playwright = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const engine = process.env.WA_BROWSER || "chromium";
assert.ok(["chromium", "firefox", "webkit"].includes(engine), "Unsupported WA_BROWSER");
const browser = await playwright[engine].launch(engine === "chromium" ? {
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: ["--no-sandbox"],
} : {});
const origin = process.env.WA_QA_ORIGIN || "https://waqar-al-anabi-preview.pages.dev";
const product = {
  id: "synthetic-tee", slug: "synthetic-tee", name: "Signature Polo Shirt",
  category: "Men", price_minor: "650000",
  variants: [{ id: "variant-one", colour: "Burgundy", size: "M", available: true, price_minor: "625049" }],
};
const walletTest = process.env.WA_TEST_STORE_CREDIT === "1";
const response = { previewClaimAccepted:true, order: { orderNumber:"WAT-20261217-ABC12DEF34", subtotalMinor:625049,
  totalMinor:walletTest?615049:625049, storeCreditMinor:walletTest?10000:0 } };
const mime = { html: "text/html", js: "application/javascript", css: "text/css" };

try {
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width <= 1024, isMobile: engine !== "firefox" && width <= 430 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    let rejectConnection = true;
    const submissions = [];
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/checkout/config") {
        await pending;
        if (rejectConnection) return route.fulfill({ status: 503, json: {} });
        return route.fulfill({ json: { previewOrdersEnabled: true } });
      }
      if (url.pathname === "/api/account/store-credit") {
        return route.fulfill({ json: { enabled:walletTest, balanceMinor:submissions.length?"0":"10000" } });
      }
      if (url.pathname === "/api/catalog") return route.fulfill({ json: { products: [product] } });
      if (url.pathname === "/api/checkout/orders") {
        submissions.push(route.request().postDataJSON());
        if (submissions.length === 1) return route.abort("connectionreset");
        return route.fulfill({ json: response });
      }
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      const path = url.pathname === "/" ? "index.html" : basename(url.pathname);
      try {
        return await route.fulfill({ contentType: mime[path.split(".").at(-1)] || "application/octet-stream",
          body: await readFile(new URL("../" + path, import.meta.url)) });
      } catch { return route.abort(); }
    });
    await page.goto(origin + "/?store=pk", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "View Signature Polo Shirt in Burgundy" }).press("Enter");
    await page.locator("#confirmAddToBag").press("Enter");
    if(width===390){
      const increase=page.getByRole("button",{name:"Increase quantity"});
      const decrease=page.getByRole("button",{name:"Decrease quantity"});
      for(let quantity=1;quantity<10;quantity++)await increase.press("Enter");
      assert.equal(await increase.isDisabled(),true);
      for(let quantity=10;quantity>1;quantity--)await decrease.press("Enter");
      assert.equal(await increase.isEnabled(),true);
    }
    await page.locator("#checkoutButton").press("Enter");
    await page.getByText("Connecting to preview checkout…", { exact: true }).waitFor();
    assert.equal(await page.locator("#checkoutPreviewModal").getAttribute("aria-hidden"), "true");
    release();
    await page.getByText(/Preview checkout could not connect/).waitFor();
    assert.equal(await page.locator(".bag-line").count(), 1);
    rejectConnection = false;
    await page.locator("#checkoutButton").press("Enter");
    const form = page.locator("#waCheckoutForm");
    await form.waitFor({ state: "visible" });
    assert.match(await page.locator("#checkoutPreviewSubtotal").innerText(), /6,250\.49/);
    assert.ok(await page.locator("#waDiscountLine").isHidden(),"Zero discount should be hidden");
    if (walletTest) await page.getByRole("checkbox", { name:/Use simulated store credit/ }).check();
    else assert.equal(await page.getByRole("checkbox", { name:/Use simulated store credit/ }).count(), 0);
    await page.locator("#waPlaceOrder").press("Enter");
    assert.equal(submissions.length, 0, "Missing required fields must not submit");
    for (const [name, value] of Object.entries({ fullName:"Synthetic QA", email:"checkout-qa@example.test",
      phone:"03000000000", addressLine1:"123 Test Street", addressLine2:"Unit 3", city:"Test City", region:"Punjab", postalCode:"46000" })) {
      const input=form.locator(`[name="${name}"]`);
      if(name==="region")await input.selectOption(value);else await input.fill(value);
    }
    await page.locator("#waPlaceOrder").press("Enter");
    await page.getByText(/The connection was interrupted/).waitFor();
    await page.locator("#waPlaceOrder").press("Enter");
    await page.getByText("WAT-20261217-ABC12DEF34", { exact: true }).waitFor();
    assert.ok(await page.locator(".wa-order-number strong").evaluate(node=>{
      const range=document.createRange();
      range.selectNodeContents(node);
      return range.getClientRects().length===1&&node.scrollWidth<=node.clientWidth+1;
    }),"Order reference must fit on one line at "+width);
    assert.ok(await page.locator("#waCheckoutResult .wa-order-summary strong").evaluateAll(nodes=>
      nodes.every(node=>node.getBoundingClientRect().right<=node.closest(".wa-order-summary").getBoundingClientRect().right+1)
    ),"Confirmation amounts fit at "+width);
    if(width<=430){
      const next=await page.locator("#waFinishCheckout").boundingBox();
      const claim=await page.getByRole("button",{name:"Create preview account"}).boundingBox();
      assert.ok(claim.y>=next.y+next.height+8,"Separate confirmation actions");
    }
    assert.equal(submissions.length, 2);
    assert.equal(submissions[1].expectedSubtotalMinor,625049);
    assert.deepEqual(
      Object.fromEntries(["fullName","email","phone","addressLine1","addressLine2","city","region","postalCode","countryCode","paymentMethod"].map(key=>[key,submissions[1][key]])),
      {fullName:"Synthetic QA",email:"checkout-qa@example.test",phone:"03000000000",addressLine1:"123 Test Street",
        addressLine2:"Unit 3",city:"Test City",region:"Punjab",postalCode:"46000",countryCode:"PK",paymentMethod:"cod"}
    );
    assert.equal(submissions[0].idempotencyKey, submissions[1].idempotencyKey);
    if(walletTest){
      assert.equal(submissions[0].expectedStoreCreditMinor,10000);
      assert.equal(submissions[1].useStoreCredit,true);
      await page.getByText("Remaining simulated payment",{exact:true}).waitFor();
      await page.getByText("Store credit applied",{exact:true}).waitFor();
    }
    assert.match(submissions[0].previewClaimSecret, /^[0-9a-f]{64}$/);
    assert.equal(submissions[0].previewClaimSecret, submissions[1].previewClaimSecret);
    await page.getByRole("button",{name:"Create preview account",exact:true}).waitFor();
    assert.deepEqual(submissions[1].items, [{ variantId:"variant-one", quantity:1 }]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
    console.log(`${engine} ${width}px: cold start, required fields, lost response and same-key retry passed`);
    await page.close();
  }
  // A dedicated page keeps the options panel mounted. It must still accept fresh prices.
  const detail = await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
  let changed=false, attempts=0;
  await detail.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==="/api/checkout/config")return route.fulfill({json:{previewOrdersEnabled:true}});
    if(url.pathname==="/api/catalog"){
      const variant={...product.variants[0],price_minor:changed?"710000":"625049"};
      return route.fulfill({json:{products:[{...product,variants:[variant]}]}});
    }
    if(url.pathname==="/api/checkout/quote")return route.abort("connectionreset");
    if(url.pathname==="/api/checkout/orders"){
      attempts++;
      changed=true;
      return route.fulfill({status:409,json:{error:"PRICE_CHANGED",message:"Review your updated bag."}});
    }
    if(url.pathname.startsWith("/api/"))return route.fulfill({json:{}});
    const file=url.pathname==="/"? "index.html":basename(url.pathname);
    try{
      return await route.fulfill({contentType:mime[file.split(".").at(-1)]||"application/octet-stream",
        body:await readFile(new URL("../"+file,import.meta.url))});
    }catch{return route.abort();}
  });
  await detail.goto(origin+"/?store=pk&product="+product.slug);
  await detail.locator("#confirmAddToBag").click();
  await detail.locator("#checkoutButton").click();
  const form=detail.locator("#waCheckoutForm");
  for(const [name,value] of Object.entries({fullName:"Synthetic QA",email:"price@example.test",
    phone:"03000000000",addressLine1:"123 Test Street",city:"Test City"})){
    await form.locator('[name="'+name+'"]').fill(value);
  }
  await form.locator('[name="region"]').selectOption("Punjab");
  await detail.locator("#waQuoteFeedback").filter({hasText:/Please try again/}).waitFor({timeout:5000});
  await detail.locator("#waPlaceOrder").click();
  await detail.locator("#subtotal").filter({hasText:/7,100/}).waitFor({timeout:5000});
  assert.match(await detail.locator(".options-price").innerText(),/7,100/);
  assert.equal(await detail.locator("#productOptionsTitle").count(),1);
  await detail.locator("#checkoutButton").click();
  assert.match(await detail.locator("#waCheckoutTotal").innerText(),/7,100/);
  assert.equal(attempts,1);
  await detail.close();
  console.log(engine,"dedicated product, quote failure and price change recovery passed");
} finally {
  await browser.close();
}
