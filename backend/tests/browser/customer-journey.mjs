import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function verifyCustomerJourney(page,width){
  await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).click();
  const modal=await page.locator("#productOptionsModal").boundingBox();
  assert.ok(modal && modal.x>=0 && modal.y>=0 && modal.x+modal.width<=width+1 && modal.y+modal.height<=901,
    "The product selector must fit the viewport with reduced motion");
  await page.locator("#confirmAddToBag").click();
  await page.locator("#checkoutButton").click();
  const form=page.locator("#waCheckoutForm");
  const email="circle-"+randomUUID()+"@example.test";
  for(const [name,value] of Object.entries({fullName:"Synthetic Customer",email,phone:"03000000000",addressLine1:"123 Example Street",city:"Test City"})){
    await form.locator('[name="'+name+'"]').fill(value);
  }
  await form.locator('[name="region"]').selectOption("Punjab");
  await page.locator("#waReviewQuote").click();
  await page.getByText("Delivery and discount reviewed.").waitFor();
  await page.locator("#waPlaceOrder").click();
  const number=await page.locator("#waCheckoutResult .wa-order-number strong").innerText();
  assert.match(number,/^WAT-[0-9]{8}-[A-Z0-9]+$/);
  console.log("Synthetic order "+number);
  await page.getByRole("button",{name:"Create preview account"}).click();
  const register=page.locator("#waPreviewRegisterForm");
  await register.locator('[name="fullName"]').fill("Synthetic Circle");
  const password=randomUUID();
  await register.locator('[name="password"]').fill(password);
  await register.locator('button[type="submit"]').click();
  const content=page.locator("#waAccountContent");
  await content.getByText("Download invoice").waitFor();
  await content.getByText(number,{exact:true}).waitFor();
  const invoice=content.getByRole("link",{name:"Download invoice"});
  const invoicePath=await invoice.getAttribute("href");
  const invoiceResult=await page.evaluate(async path=>{
    const response=await fetch(path);return {status:response.status,text:await response.text()};
  },invoicePath);
  assert.equal(invoiceResult.status,200);
  assert.ok(invoiceResult.text.includes(number));
  const tab=name=>page.locator('#waAccountTabs [data-tab="'+name+'"]').click();
  await tab("profile");
  const profile=page.locator("#waProfileForm");
  await profile.locator('[name="fullName"]').fill("Updated QA Customer");
  await profile.locator('button[type="submit"]').click();
  await content.getByText("Your details have been updated.").waitFor();
  await tab("addresses");
  const address=page.locator("#waAddressForm");
  for(const [name,value] of Object.entries({recipientName:"Synthetic QA",phone:"03000000000",addressLine1:"24 Test Street",city:"Test City"})){
    await address.locator('[name="'+name+'"]').fill(value);
  }
  await address.locator('button[type="submit"]').click();
  await content.getByRole("button",{name:"Edit",exact:true}).click();
  await address.locator('[name="city"]').fill("Updated City");
  await address.getByRole("button",{name:"Save address changes"}).click();
  await content.locator(".wa-address-card").getByText(/Updated City/).waitFor();
  await tab("loyalty");
  await content.getByText("No points transactions yet.").waitFor();
  await content.getByText("Simulated store credit is currently disabled.").waitFor();
  await tab("returns");await content.getByText("No delivered, paid orders are eligible right now.").waitFor();
  await tab("wishlist");await content.getByText(/Save a piece from its product options/).waitFor();
  await tab("support");
  await content.getByLabel("Subject").fill("Synthetic delivery check");
  await content.getByLabel("Message").fill("Please confirm the preview order.");
  await content.getByRole("button",{name:"Send to Client Services"}).click();
  await content.getByText("Please confirm the preview order.").waitFor();
  await tab("updates");await content.locator("#waAccountFeedback").waitFor({state:"attached"});
  await page.getByRole("button",{name:"Close account"}).click();
  await page.getByRole("button",{name:"View Signature Polo Shirt in Burgundy"}).click();
  await page.locator("#productOptionsContent").getByRole("button",{name:"Save to wishlist"}).click();
  await page.locator("#productOptionsContent").getByRole("button",{name:"Saved to wishlist"}).waitFor();
  await page.locator("#productOptionsClose").click();
  await page.locator(".wa-account-trigger:visible, .wa-mobile-account:visible").first().click();
  await tab("wishlist");
  await content.getByRole("button",{name:"Remove"}).click();
  await content.getByText(/Save a piece from its product options/).waitFor();
  await page.route("**/api/auth/logout",route=>route.fulfill({status:503,json:{message:"Synthetic interruption"}}),{times:1});
  await page.getByRole("button",{name:"Sign out"}).click();
  await content.getByText("Sign-out could not be confirmed. Please try again.").waitFor();
  await page.getByRole("button",{name:"Sign out"}).click();
  await page.locator("#waLoginForm").waitFor();
  assert.equal(await page.evaluate(async path=>(await fetch(path)).status,invoicePath),401);
  return {email,number,password};
}
