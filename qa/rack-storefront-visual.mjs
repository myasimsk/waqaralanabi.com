import { mkdir, readFile } from "node:fs/promises";
import { basename } from "node:path";
import assert from "node:assert/strict";

const { chromium } = await import(process.env.WA_PLAYWRIGHT_MODULE || "playwright-core");
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--no-sandbox"],
});
const origin = "https://waqar-al-anabi-preview.pages.dev";
const output = process.env.WA_RACK_SCREENSHOTS;
await mkdir(output,{recursive:true});
const slug = "sample-studio-shirt";
const products = [{
  image_url:"https://example.invalid/polo.webp",id:slug,slug,name:"Sample Studio Shirt",category:"Unisex",price_minor:"620000",
  variants:["M","XL","S","L"].map(size => ({
    id:slug+"-"+size,colour:"Cream",size,available:true,price_minor:"620000",
  })),
}];
const mime = {html:"text/html",css:"text/css",js:"application/javascript",svg:"image/svg+xml",webp:"image/webp"};
try {
  for (const [width,height] of [[390,844],[768,1024]]) for (const theme of ["light","dark"]) {
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    await page.addInitScript(({theme,slug}) => {
      localStorage.setItem("wa-theme",theme);
      localStorage.setItem("wa-preview-bag",JSON.stringify([{id:slug,size:"M",color:"Cream",qty:1}]));
    },{theme,slug});
    // Request interception keeps all customer, catalogue and payment traffic in the fixture.
    let fallbacks = 0;
    await page.route("**/*",async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname === "example.invalid") return route.fulfill({status:404,body:""});
      if (url.hostname === "images.unsplash.com") return route.fulfill({contentType:"image/svg+xml",body:"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"12\" height=\"12\"/>"});
      if (url.pathname === "/product-photo-pending.svg") {
        fallbacks++;
        if (theme === "dark") return route.abort();
      }
      if (url.origin !== origin || request.method() !== "GET") return route.abort();
      if (url.pathname === "/api/catalog") return route.fulfill({json:{products}});
      if (url.pathname === "/api/checkout/config") return route.fulfill({json:{previewOrdersEnabled:true}});
      if (url.pathname === "/api/account/profile") return route.fulfill({status:401,json:{}});
      if (url.pathname.startsWith("/api/")) return route.fulfill({status:404,json:{}});
      const file = url.pathname === "/" ? "index.html" : basename(url.pathname);
      let bytes;
      try { bytes = await readFile(new URL("../"+file,import.meta.url)); }
      catch { return route.abort(); }
      return route.fulfill({contentType:mime[file.split(".").at(-1)]||"application/octet-stream",body:bytes});
    });
    const by = selector => page.locator(selector);
    async function capture(state) {
      const geometry = await page.evaluate(() => ({
        width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
        visualWidth:visualViewport.width,scale:visualViewport.scale,
      }));
      await page.screenshot({path:`${output}/regular-${width}-${theme}-${state}.png`,animations:"disabled"});
      console.log(JSON.stringify({width,theme,state,...geometry}));
    }
    await page.goto(origin+"/?store=pk");
    await by("#productGrid").getByText("Sample Studio Shirt",{exact:true}).waitFor();
    const card = by("#productGrid img.product-image").first();
    await card.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector("#productGrid img.product-image");
      return image?.src.endsWith("/product-photo-pending.svg") && image.complete;
    });
    assert.equal(await card.evaluate(img => img.naturalWidth > 0),theme === "light");
    assert.match(await card.getAttribute("alt"),/photograph pending/);
    assert.equal(fallbacks,1);
    const searchButton = await by("#searchToggle").isVisible() ? "#searchToggle" : "#mobileSearchAction";
    await by(searchButton).click();
    await by("#searchInput").fill("studio");
    assert.equal(await by("#searchInput").evaluate(el => el===document.activeElement),true);
    await capture("search");
    await by("#searchClose").click();
    await by("#sortSelect").scrollIntoViewIfNeeded();
    await capture("filters");
    await page.goto(origin+"/?store=pk&product="+slug);
    await page.waitForFunction(() => document.querySelector("#productOptionsTitle")?.textContent === "Sample Studio Shirt");
    await capture("product");
    await page.goto(origin+"/?store=pk");
    await by("#productGrid").getByText("Sample Studio Shirt",{exact:true}).waitFor();
    await by(await by("#bagOpen").isVisible() ? "#bagOpen" : "#mobileBagAction").click();
    await by("#bagDrawer.open").waitFor();
    await capture("bag");
    await by("#checkoutButton").click();
    await by("#checkoutPreviewModal.open").waitFor();
    await capture("checkout");
    await by("#checkoutPreviewClose").click();
    await by("#bagClose").click();
    await by(await by(".wa-account-trigger").isVisible() ? ".wa-account-trigger" : ".wa-mobile-account").click();
    await by(".wa-account-panel[aria-hidden=false]").waitFor();
    await by("#waLoginForm").waitFor();
    await capture("wa-circle");
    await page.close();
  }
} finally { await browser.close(); }
