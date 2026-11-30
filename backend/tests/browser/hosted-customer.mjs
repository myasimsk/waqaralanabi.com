import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { verifyCustomerJourney } from "./customer-journey.mjs";

const origin="https://waqar-al-anabi-preview.pages.dev";
const browser=await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  page.setDefaultTimeout(30000);
  const config=await page.request.get(origin+"/api/checkout/config",{timeout:90000});
  assert.equal(config.status(),200);
  assert.equal((await config.json()).previewOrdersEnabled,true);
  await page.goto(origin+"/?store=pk",{waitUntil:"domcontentloaded"});
  assert.equal(new URL(page.url()).origin,origin);
  await page.locator('script[src="account.js?v=acceptance-4"]').waitFor({state:"attached"});
  await verifyCustomerJourney(page,390);
  console.log("Hosted mobile Chromium customer journey passed, including invoice access after sign-out.");
} finally {
  await browser.close();
}
