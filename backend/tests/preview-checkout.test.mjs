import {pack} from "./packing.mjs";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import pg from "pg";

test("preview checkout advertises test mode and rejects real contact and payment details", async () => {
  const sharedDatabase = process.env.TEST_DATABASE_URL;
  const schema = "wa_preview_" + randomUUID().replaceAll("-", "");
  const setup = sharedDatabase ? new pg.Pool({ connectionString: sharedDatabase }) : null;
  const database = new URL(sharedDatabase ?? "postgresql://test:test@localhost:5432/test");
  if (setup) {
    await setup.query('CREATE SCHEMA "' + schema + '"');
    database.searchParams.set("options", "-c search_path=" + schema + ",public");
  }
  Object.assign(process.env, {
    REFUND_BANK_ENCRYPTION_SECRET: randomBytes(32).toString("hex"),
    NODE_ENV: "test",
    DATABASE_URL: database.toString(),
    DATABASE_SSL: "false",
    PREVIEW_CHECKOUT_ENABLED: "true",
    PREVIEW_STORE_CREDIT_ENABLED: "true",
    COMMERCE_LAUNCH_READY: "false",
    STOREFRONT_ORIGIN: "https://waqar-al-anabi-preview.pages.dev",
    LOG_LEVEL: "error",
  });
  const { buildApp } = await import("../src/app.ts");
  const { db } = await import("../src/db/pool.ts");
  const app = await buildApp();
  try {
    const config = await app.inject("/checkout/config");
    assert.deepEqual(config.json(), { previewOrdersEnabled: true });

    const fixture = {
      email: "preview@example.test",
      fullName: "Test Customer",
      phone: "03000000000",
      addressLine1: "123 Test Street",
      city: "Test City",
      countryCode: "PK",
      paymentMethod: "cod",
      idempotencyKey: randomUUID(),
      items: [{ variantId: randomUUID(), quantity: 1 }],
    };
    for (const override of [
      { email: "preview@example.com" },
      { paymentMethod: "card" },
    ]) {
      const response = await app.inject({
        method: "POST",
        url: "/checkout/orders",
        payload: { ...fixture, ...override },
      });
      assert.equal(response.statusCode, 400);
      assert.equal(response.json().error, "PREVIEW_CHECKOUT_ONLY");
    }

    const proof = await app.inject({
      method: "POST",
      url: "/checkout/orders/WAT-TEST/bank-transfer-proof",
      payload: {},
    });
    assert.equal(proof.statusCode, 400);
    assert.equal(proof.json().error, "INVALID_PROOF");

    if (setup) {
      const { initializePreviewAdmin, initializePreviewDatabase } = await import("../src/db/initialize-preview.ts");
      await initializePreviewDatabase();
      await initializePreviewDatabase();
      const catalogue = await app.inject("/catalog");
      assert.equal(catalogue.statusCode, 200);
      assert.equal(catalogue.json().products.length, 7);
      assert.equal(catalogue.json().products.flatMap((product) => product.variants).length, 104);

      const variant = catalogue.json().products[0].variants[0];
      const payload = { ...fixture, items: [{ variantId: variant.id, quantity: 1 }] };
      const previewClaimSecret = randomBytes(32).toString("hex");
      const recoverablePayload = { ...payload, previewClaimSecret };
      const order = await app.inject({ method: "POST", url: "/checkout/orders", payload: recoverablePayload });
      assert.equal(order.statusCode, 201);
      assert.equal(order.json().testOnly, true);
      assert.match(order.json().order.orderNumber, /^WAT-/);
      assert.equal(order.json().previewClaimAccepted, true);
      assert.equal(order.json().accessToken, undefined);
      const invalidRetry = await app.inject({ remoteAddress:"192.0.2.24", method:"POST", url:"/checkout/orders",
        payload:{...recoverablePayload,previewClaimSecret:randomBytes(32).toString("hex")} });
      assert.equal(invalidRetry.statusCode,409);
      assert.equal(invalidRetry.json().order,undefined);
      const retry = await app.inject({ method: "POST", url: "/checkout/orders", payload: recoverablePayload });
      assert.equal(retry.statusCode, 200);
      assert.equal(retry.json().previewClaimAccepted,true);
      assert.equal(retry.json().accessToken,undefined);
      assert.equal(retry.json().order.orderNumber, order.json().order.orderNumber);

      const stock = await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1", [variant.id]);
      assert.equal(stock.rows[0].reserved_quantity, 1);

      const customerPassword = randomUUID();
      const registration = {
        email: fixture.email, fullName: fixture.fullName, password: customerPassword,
        orderNumber: retry.json().order.orderNumber, accessToken: previewClaimSecret,
      };
      const register = (payload) => app.inject({ method: "POST", url: "/auth/register/preview", payload });
      assert.equal((await register({ ...registration, accessToken: "0".repeat(64) })).statusCode, 400);
      assert.equal((await register(registration)).statusCode, 201);
      assert.equal((await register(registration)).statusCode, 400);
      const customer = await app.inject({
        method: "POST", url: "/auth/login", payload: { email: fixture.email, password: customerPassword },
      });
      assert.equal(customer.statusCode, 200);
      const customerCookie = customer.cookies.find((cookie) => cookie.name === "wa_customer_session");
      assert.ok(customerCookie?.httpOnly);
      const customerCookies = { [customerCookie.name]: customerCookie.value };
      const history = await app.inject({ url: "/account/orders", cookies: customerCookies });
      assert.equal(history.statusCode, 200);
      assert.equal(history.json().orders[0].order_number, registration.orderNumber);

      const wishPath = "/account/wishlist/" + catalogue.json().products[0].id;
      const wish = (method, url, cookies = customerCookies) => app.inject({ method, url, cookies, remoteAddress:"192.0.2.86" });
      assert.equal((await wish("POST", wishPath, {})).statusCode, 401);
      const repeatedWishlistSaves = await Promise.all([wish("POST", wishPath), wish("POST", wishPath)]);
      assert.ok(repeatedWishlistSaves.every(response => response.statusCode === 200));
      const saved = (await wish("GET", "/account/wishlist")).json().products;
      assert.equal(saved.length, 1);
      assert.equal(saved[0].name, catalogue.json().products[0].name);
      assert.equal(saved[0].available, true);
      assert.equal((await wish("DELETE", wishPath)).statusCode, 200);
      assert.deepEqual((await wish("GET", "/account/wishlist")).json().products, []);

      const adminPassword = randomUUID();
      process.env.PREVIEW_ADMIN_PASSWORD = adminPassword;
      await initializePreviewAdmin();
      await initializePreviewAdmin();
      delete process.env.PREVIEW_ADMIN_PASSWORD;
      const signIn = await app.inject({
        method: "POST", url: "/admin/login", payload: { email: "admin@example.test", password: adminPassword },
      });
      assert.equal(signIn.statusCode, 200);
      const adminCookie = signIn.cookies.find((cookie) => cookie.name === "wa_admin_session");
      assert.ok(adminCookie?.httpOnly);
      const adminCookies = { [adminCookie.name]: adminCookie.value };
      const staffCreate=await app.inject({method:"POST",url:"/admin/staff",cookies:adminCookies,
        payload:{email:"support-acceptance@example.test",password:adminPassword,role:"support"}});
      assert.equal(staffCreate.statusCode,201,staffCreate.body);
      const staffLogin=await app.inject({method:"POST",url:"/admin/login",
        payload:{email:"support-acceptance@example.test",password:adminPassword}});
      assert.equal(staffLogin.statusCode,200,staffLogin.body);
      const staffCookie=staffLogin.cookies.find(cookie=>cookie.name==="wa_admin_session");
      const staffCookies={[staffCookie.name]:staffCookie.value};
      const dashboard=async(cookies=adminCookies)=>{
        const result=await app.inject({url:"/admin/overview",cookies,remoteAddress:"192.0.2.220"});
        assert.equal(result.statusCode,200,result.body);
        return result.json();
      };
      const limited=await dashboard(staffCookies);
      assert.equal(limited.revenue,undefined);
      assert.equal(limited.leaders,undefined);
      const firstReport=await dashboard();
      assert.equal(firstReport.customers.joined,1);
      assert.equal(firstReport.orders.total,1);
      assert.equal(firstReport.revenue.paidMinor,"0");
      assert.equal(firstReport.inventory.availableUnits,"1039");
      const orderPath="/admin/orders/"+registration.orderNumber;
      const note={method:"POST",url:orderPath+"/notes",payload:{id:randomUUID(),body:"Synthetic management note"},remoteAddress:"192.0.2.220"};
      for(const [cookies,status] of [[customerCookies,401],[staffCookies,403],[adminCookies,201],[adminCookies,409]]){
        assert.equal((await app.inject({...note,cookies})).statusCode,status);
      }
      for(const cookies of [staffCookies,adminCookies]){
        const result=await app.inject({url:orderPath,cookies,remoteAddress:"192.0.2.220"});
        assert.equal(result.statusCode,200,result.body);
        assert.equal("checkout_token_hash" in result.json().order,false);
        if(cookies===staffCookies)assert.equal(result.json().notes,undefined);
        else assert.deepEqual(result.json().notes.map(row=>row.body),[note.payload.body]);
      }
      assert.equal((await app.inject({url:"/account/orders/"+registration.orderNumber,cookies:customerCookies})).body.includes(note.payload.body),false);
      assert.equal((await app.inject({method:"POST",url:"/admin/returns/"+randomUUID()+"/bank-details",cookies:staffCookies})).statusCode,403);
      assert.equal((await app.inject({url:"/admin/staff",cookies:staffCookies})).statusCode,403);
      assert.equal((await app.inject({url:"/admin/finance/summary.csv?from=2000-01-01&to=2099-12-31",cookies:staffCookies})).statusCode,403);
      assert.equal((await app.inject({method:"PATCH",url:"/admin/staff/"+staffCreate.json().id,cookies:adminCookies,
        payload:{role:"support",active:false,reason:"Synthetic session revocation"}})).statusCode,200);
      assert.equal((await app.inject({url:"/admin/me",cookies:staffCookies})).statusCode,401);
      const replacementPassword=randomUUID();
      assert.equal((await app.inject({method:"PATCH",url:"/admin/staff/"+staffCreate.json().id,cookies:adminCookies,
        payload:{role:"support",active:true,reason:"Synthetic password replacement",password:replacementPassword}})).statusCode,200);
      const loginWith=password=>app.inject({method:"POST",url:"/admin/login",remoteAddress:"192.0.2.46",
        payload:{email:"support-acceptance@example.test",password}});
      assert.equal((await loginWith(adminPassword)).statusCode,401);
      const activeStaffLogin = await loginWith(replacementPassword);
      assert.equal(activeStaffLogin.statusCode,200);
      const activeStaffCookie = activeStaffLogin.cookies.find(cookie => cookie.name === "wa_admin_session");
      const circleSettings = (method, cookies, payload) => app.inject({
        remoteAddress: "192.0.2.44", method, url: "/admin/circle", cookies, payload,
      });
      assert.equal((await circleSettings("GET", customerCookies)).statusCode, 401);
      const initialCircle = (await circleSettings("GET", adminCookies)).json();
      const tiers = [
        { name: "Synthetic Member", minimumPoints: 0, benefits: "Member updates" },
        { name: "Synthetic Plus", minimumPoints: 100000, benefits: "Early access" },
      ];
      const tierSettings = { revision: initialCircle.revision, tiers, earnSpendMinor: 10000, redeemValueMinor: 100 };
      assert.equal(initialCircle.earningEnabled, false);
      assert.equal((await circleSettings("PATCH", adminCookies, {
        ...tierSettings, tiers: tiers.toReversed(),
      })).statusCode, 400);
      const savedTierSettings = await circleSettings("PATCH", adminCookies, tierSettings);
      assert.equal(savedTierSettings.statusCode, 200, savedTierSettings.body);
      assert.deepEqual(savedTierSettings.json().tiers, tiers);
      assert.equal(savedTierSettings.json().earnSpendMinor, 10000);
      assert.equal(savedTierSettings.json().redeemValueMinor, 100);
      assert.equal(savedTierSettings.json().earningEnabled, false);
      assert.equal((await circleSettings("PATCH", adminCookies, tierSettings)).statusCode, 409);

      const draftImages = [
        { colour: "Black", mime: "image/png", alt: "Synthetic Black photograph", data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMQEREBAAB8AD2SgCfbAAAAAElFTkSuQmCC" },
        { colour: "Burgundy", mime: "image/png", alt: "Synthetic Burgundy photograph", data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNI4VIGAAFnAJIiIRouAAAAAElFTkSuQmCC" },
        { colour: "Cream", size:"M", mime: "image/png", alt: "Synthetic Cream photograph", data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4+uo6AAWOArd71ftiAAAAAElFTkSuQmCC" },
      ];
      const newProduct = {
        name: "Synthetic variant test", slug: "synthetic-variant-test", category: "Unisex", priceMinor: 12000, photos: draftImages, specifications: {completeLook:[catalogue.json().products[0].id],fabric:"Cotton",gsm:240,sizeGuide:"L: chest 110 cm"},
        variants: ["Black","Burgundy","Cream"].flatMap((colour) => ["S","M","L","XL"].map((size) => ({
          colour, size, sku: "TEST-" + colour + "-" + size, stockOnHand: 9,
        }))),
      };
      const createProduct = (payload) => app.inject({ method: "POST", url: "/admin/inventory/products", cookies: adminCookies, payload });
      const beforeDraft=await dashboard();
      const createdProduct = await createProduct(newProduct);
      assert.deepEqual((await dashboard()).inventory,beforeDraft.inventory);
      assert.equal(createdProduct.statusCode, 201, createdProduct.body);
      assert.equal(createdProduct.json().product.variant_count, 12);
      assert.equal(createdProduct.json().product.photo_count, 3);
      const draftPhotoId = (await db.query("SELECT id FROM catalog_photos WHERE product_id=$1 ORDER BY display_position,id", [createdProduct.json().product.id])).rows[0].id;
      const editorPreviewPath = "/admin/inventory/products/" + createdProduct.json().product.id + "/photos/" + draftPhotoId;
      assert.equal((await app.inject("/catalog/photos/" + draftPhotoId)).statusCode, 404);
      assert.equal((await app.inject(editorPreviewPath)).statusCode, 401);
      assert.equal((await app.inject({ url: editorPreviewPath, cookies: adminCookies })).statusCode, 200);
      assert.equal((await app.inject("/catalog/" + newProduct.slug)).statusCode, 404);
      assert.equal((await app.inject({
        method: "PATCH", url: "/admin/inventory/products/" + createdProduct.json().product.id + "/status",
        cookies: adminCookies, payload: { isActive: true },
      })).statusCode, 200);
      const publishedProduct = (await app.inject("/catalog/" + newProduct.slug)).json().product;
      assert.equal(publishedProduct.uploaded_photos.find(photo=>photo.colour==="Cream").variant_id,
        publishedProduct.variants.find(variant=>variant.colour==="Cream"&&variant.size==="M").id);
      assert.equal(publishedProduct.variants.length, 12);
      assert.equal(publishedProduct.specifications.gsm,240);
      assert.deepEqual(publishedProduct.specifications.completeLook,[catalogue.json().products[0].id]);
      const burgundyL=publishedProduct.variants.find(row=>row.colour==="Burgundy"&&row.size==="L");
      const variantUrl="/admin/inventory/variants/"+burgundyL.id;
      const variantUpdate={sku:burgundyL.sku,colour:burgundyL.colour,size:burgundyL.size,lowStockThreshold:3,
        isActive:true,priceMinor:14500,costMinor:6500,stockOnHand:9,expectedStockOnHand:9};
      const editVariant=payload=>app.inject({method:"PATCH",url:variantUrl,cookies:adminCookies,payload});
      assert.equal((await editVariant({...variantUpdate,expectedStockOnHand:8})).statusCode,409);
      assert.equal((await editVariant(variantUpdate)).statusCode,200);
      const stockBatch = (rows) => app.inject({
        method:"PATCH",url:"/admin/inventory/variants/bulk-stock",cookies:adminCookies,
        payload:{rows,reason:"Synthetic delivery count"},
      });
      const otherSize=publishedProduct.variants.find(row=>row.colour==="Burgundy"&&row.size==="M");
      const first={id:burgundyL.id,stockOnHand:10,expectedStockOnHand:9};
      const second={id:otherSize.id,stockOnHand:10,expectedStockOnHand:9};
      assert.equal((await stockBatch([first,{...second,expectedStockOnHand:8}])).statusCode,409);
      const successfulBatch=await stockBatch([first,second]);
      assert.equal(successfulBatch.statusCode,200,successfulBatch.body);
      assert.equal(successfulBatch.json().updated,2);
      assert.equal((await stockBatch([first,second])).statusCode,409);
      assert.equal((await stockBatch([first,second].map(row=>({...row,stockOnHand:9,expectedStockOnHand:10})))).statusCode,200);
      const mediaPath="/admin/inventory/products/"+publishedProduct.id+"/photos";
      const variantPhoto=await app.inject({method:"POST",url:mediaPath,cookies:adminCookies,
        payload:{...draftImages[1],variantId:burgundyL.id}});
      assert.equal(variantPhoto.statusCode,201,variantPhoto.body);
      const ids=[variantPhoto.json().photo.id,...publishedProduct.uploaded_photos.map(row=>row.id)];
      await app.inject({method:"PATCH",url:mediaPath,cookies:adminCookies,payload:{ids}}).then(result=>assert.equal(result.statusCode,200,result.body));
      const edited=(await app.inject("/catalog/"+newProduct.slug)).json().product;
      assert.equal(edited.uploaded_photos[0].variant_id,burgundyL.id);
      const derivativeUrl="/catalog/photos/"+ids[0]+"?size=thumb";
      const thumbnail=await app.inject(derivativeUrl);
      assert.equal(thumbnail.headers["content-type"],"image/webp");
      assert.equal(thumbnail.rawPayload.toString("ascii",8,12),"WEBP");
      const revalidate=()=>app.inject({url:derivativeUrl,headers:{"if-none-match":thumbnail.headers.etag}});
      assert.equal((await revalidate()).statusCode,304);
      const replaced=await app.inject({method:"PUT",url:mediaPath+"/"+ids[0],cookies:adminCookies,payload:{...draftImages[2],alt:"Replacement QA image"}});
      assert.equal(replaced.statusCode,200,replaced.body);
      const regenerated=await revalidate();
      assert.equal(regenerated.statusCode,200);
      assert.notEqual(regenerated.headers.etag,thumbnail.headers.etag);
      assert.equal((await app.inject("/catalog/photos/"+ids[0])).rawPayload.toString("base64"),draftImages[2].data);
      assert.equal(Number(edited.variants.find(row=>row.id===burgundyL.id).price_minor),14500);
      assert.equal("cost_minor" in edited.variants[0],false);
      const pricedOrder=await app.inject({method:"POST",url:"/checkout/orders",payload:{
        ...fixture,email:"variant-price@example.test",idempotencyKey:randomUUID(),items:[{variantId:burgundyL.id,quantity:1}],
      }});
      assert.equal(pricedOrder.statusCode,201,pricedOrder.body);
      const snapshot=await db.query("SELECT unit_cost_minor FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.order_number=$1",
        [pricedOrder.json().order.orderNumber]);
      assert.equal(Number(snapshot.rows[0].unit_cost_minor),6500);
      const secondPassword=randomUUID();
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",method:"POST",url:"/auth/register/preview",payload:{email:"variant-price@example.test",fullName:"Synthetic Second Customer",
        password:secondPassword,orderNumber:pricedOrder.json().order.orderNumber,accessToken:pricedOrder.json().accessToken}})).statusCode,201);
      const secondLogin=await app.inject({remoteAddress:"192.0.2.23",method:"POST",url:"/auth/login",payload:{
        email:"variant-price@example.test",password:secondPassword,
      }});
      assert.equal(secondLogin.statusCode,200);
      const secondCookie=secondLogin.cookies.find(cookie=>cookie.name==="wa_customer_session");
      const secondCookies={ [secondCookie.name]:secondCookie.value };
      // Reload the wishlist using the original session, then confirm the other account is isolated.
      assert.equal((await wish("POST",wishPath)).statusCode,200);
      assert.equal((await wish("GET","/account/wishlist")).json().products.length,1);
      assert.deepEqual((await wish("GET","/account/wishlist",secondCookies)).json().products,[]);
      assert.equal((await wish("DELETE",wishPath)).statusCode,200);
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",url:"/account/orders/"+registration.orderNumber,cookies:secondCookies})).statusCode,404);
      const address=await app.inject({remoteAddress:"192.0.2.23",method:"POST",url:"/account/addresses",cookies:customerCookies,payload:{
        recipientName:"Synthetic QA",addressLine1:"123 Test Street",city:"Test City",countryCode:"PK",
      }});
      assert.equal(address.statusCode,201,address.body);
      const ownAddress="/account/addresses/"+address.json().address.id;
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",method:"PATCH",url:ownAddress,cookies:secondCookies,payload:{city:"Other Test City"}})).statusCode,404);
      assert.deepEqual((await app.inject({remoteAddress:"192.0.2.23",url:"/account/addresses",cookies:secondCookies})).json().addresses,[]);
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",method:"PATCH",url:ownAddress,cookies:customerCookies,payload:{city:"New Test City"}})).statusCode,200);
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",method:"DELETE",url:ownAddress,cookies:customerCookies})).statusCode,200);

      assert.equal((await editVariant({...variantUpdate,stockOnHand:0})).statusCode,409);
      assert.equal((await editVariant({...variantUpdate,colour:"Other"})).statusCode,409);
      assert.equal((await editVariant({...variantUpdate,priceMinor:18500})).statusCode,200);
      const savedLine=await db.query("SELECT unit_price_minor, color_snapshot, size_snapshot FROM order_items WHERE variant_id=$1",[burgundyL.id]);
      assert.deepEqual(savedLine.rows[0],{unit_price_minor:"14500",color_snapshot:"Burgundy",size_snapshot:"L"});

      assert.deepEqual(publishedProduct.uploaded_photos.map(({ colour }) => colour), draftImages.map(({ colour }) => colour));
      for (let index = 0; index < draftImages.length; index++) {
        const response = await app.inject("/catalog/photos/" + publishedProduct.uploaded_photos[index].id);
        assert.equal(response.rawPayload.toString("base64"), draftImages[index].data);
      }
      assert.equal((await createProduct({ ...newProduct, slug: "invalid-photo-test", photos: [{ ...draftImages[0], colour: "Unknown" }] })).statusCode, 400);
      await app.inject({ method: "PATCH", url: "/admin/inventory/products/" + publishedProduct.id + "/status",
        cookies: adminCookies, payload: { isActive: false } });
      const generatedVariants = await db.query("SELECT count(*)::int AS count, sum(stock_on_hand)::int AS stock FROM product_variants WHERE product_id=$1", [createdProduct.json().product.id]);
      assert.deepEqual(generatedVariants.rows[0], { count: 12, stock: 108 });
      assert.equal((await createProduct({ ...newProduct, slug: "duplicate-sku-test" })).statusCode, 409);
      assert.equal((await db.query("SELECT id FROM catalog_products WHERE slug='duplicate-sku-test'")).rowCount, 0);

      {
      const inventory=(await app.inject({remoteAddress:"192.0.2.103",url:"/admin/inventory",cookies:adminCookies})).json().inventory;
      const variant=inventory.find(row=>row.variant_id===otherSize.id);
      const batchPayload={...newProduct, variants:[{id:variant.variant_id,revision:variant.variant_revision,
        colour:"Cinnamon",size:"L",sku:"QA-CIN-L",stockOnHand:14,priceMinor:12345,costMinor:4567}],
        assignments:[{id:draftPhotoId,expectedColour:"Black",expectedVariant:null,colour:null,variantId:variant.variant_id}]};
      const bulkEdit=body=>app.inject({remoteAddress:"192.0.2.103",method:"PATCH",url:"/admin/inventory/products/"+publishedProduct.id,cookies:adminCookies,payload:body});
      const rejected=await bulkEdit({...batchPayload,assignments:[{...batchPayload.assignments[0],expectedColour:"Missing"}]});
      assert.equal(rejected.statusCode,409,rejected.body);
      const photoBefore=(await db.query("SELECT colour,variant_id FROM catalog_photos WHERE id=$1",[draftPhotoId])).rows[0];
      Object.assign(batchPayload.assignments[0],{expectedColour:photoBefore.colour,expectedVariant:photoBefore.variant_id});
      const saved=await bulkEdit(batchPayload);
      assert.equal(saved.statusCode,200,saved.body);
      assert.equal((await bulkEdit(batchPayload)).statusCode,409);
      assert.deepEqual((await db.query("SELECT sku,colour,stock_on_hand,price_minor,cost_minor FROM product_variants WHERE id=$1",[variant.variant_id])).rows[0],
        {sku:"QA-CIN-L",colour:"Cinnamon",stock_on_hand:14,price_minor:"12345",cost_minor:"4567"});
      assert.deepEqual((await db.query("SELECT colour,variant_id FROM catalog_photos WHERE id=$1",[draftPhotoId])).rows[0],
        {colour:"Cinnamon",variant_id:variant.variant_id});

      }
      const copy = (await app.inject("/storefront/content")).json().content;
      assert.equal(copy.firstLine, "Not made");
      const updateCopy = (cookies, payload) => app.inject({remoteAddress:"192.0.2.103",
        method: "PATCH", url: "/admin/storefront/content", cookies, payload,
      });
      const proposedCopy = { ...copy, firstLine: "Preview headline",editorial:{story:"Our preview story",footer:"",contact:"",social:"",banner:"",collection:"All",heroPhoto:null,faqs:[]},policyDrafts:{privacy:"Private draft",terms:"Pending review"} };
      assert.equal((await updateCopy(customerCookies, proposedCopy)).statusCode, 401);
      assert.equal((await updateCopy(adminCookies, { ...proposedCopy, accent: "a".repeat(15) })).statusCode, 400);
      const blankLook={title:"",product:null,photo:null};
      proposedCopy.editorial.looks=[blankLook,blankLook,{title:"New cut",product:randomUUID(),photo:null}];
      assert.equal((await updateCopy(adminCookies,proposedCopy)).statusCode,400);
      proposedCopy.editorial.looks[2].product=catalogue.json().products[0].id;
      proposedCopy.editorial.seoTitle="Synthetic preview";
      proposedCopy.editorial.rackLead="pleated-trousers";
      const published = await updateCopy(adminCookies, proposedCopy);
      assert.equal(published.statusCode, 200, published.body);
      assert.equal((await app.inject("/storefront/content")).json().content.firstLine, proposedCopy.firstLine);
      assert.equal((await updateCopy(adminCookies, proposedCopy)).statusCode, 409);
      const publicCopy=(await app.inject("/storefront/content")).json().content;
      assert.equal(publicCopy.editorial.story,"Our preview story");
      assert.equal(publicCopy.policyDrafts,undefined);
      assert.equal(publicCopy.editorial.rackLead,"pleated-trousers");
      assert.deepEqual(publicCopy.editorial.looks,proposedCopy.editorial.looks);
      assert.equal((await app.inject({remoteAddress:"192.0.2.103",url:"/admin/storefront/content",cookies:adminCookies})).json().content.policyDrafts.privacy,"Private draft");

      const support = (method, url, cookies, payload) => app.inject({ method, url, cookies, payload });
      const newTicket = { subject: "Synthetic order question", body: "Can you check my order?" };
      assert.equal((await support("POST", "/account/support", {}, newTicket)).statusCode, 401);
      const created = await support("POST", "/account/support", customerCookies, newTicket);
      assert.equal(created.statusCode, 201, created.body);
      const ticketId = created.json().id;
      const clientThread = "/account/support/" + ticketId;
      const adminThread = "/admin/support/" + ticketId;
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",url:clientThread,cookies:secondCookies})).statusCode,404);
      assert.equal((await support("GET", adminThread, customerCookies)).statusCode, 401);
      const inbox = await support("GET", "/admin/support?status=open", adminCookies);
      assert.equal(inbox.statusCode, 200, inbox.body);
      assert.equal(inbox.json().tickets[0].id, ticketId);

      assert.equal((await support("POST", adminThread + "/messages", adminCookies, { body: "We are reviewing the order." })).statusCode, 201);
      const list = async () => (await support("GET", "/account/support", customerCookies)).json().tickets;
      assert.equal((await list())[0].unread, true);
      const thread = await support("GET", clientThread, customerCookies);
      assert.deepEqual(thread.json().messages.map(({ author }) => author), ["customer", "staff"]);
      const messageId = thread.json().messages.at(-1).id;
      assert.equal((await support("POST", clientThread + "/read", customerCookies, { messageId })).statusCode, 200);
      assert.equal((await list())[0].unread, false);
      assert.equal((await support("POST", clientThread + "/messages", customerCookies, { body: "Thank you." })).statusCode, 201);
      assert.equal((await support("PATCH", adminThread, adminCookies, { status: "closed" })).statusCode, 200);
      assert.equal((await support("POST", clientThread + "/messages", customerCookies, { body: "Extra details." })).statusCode, 404);
      assert.equal((await support("PATCH", adminThread, adminCookies, { status: "open" })).statusCode, 200);
      assert.equal((await support("POST", clientThread + "/messages", customerCookies, { body: "One more question." })).statusCode, 201);

      const update = (status, tracking) => app.inject({
        method: "PATCH", url: "/admin/orders/" + registration.orderNumber + "/status", cookies: adminCookies,
        payload: { status, tracking, reason: "Synthetic integration test" },
      });
      const tracking = { courier: "Synthetic Courier", number: "TEST-2026" };
      assert.equal((await update("processing", tracking)).statusCode, 400);
      assert.equal((await update("processing")).statusCode, 200);
      assert.equal((await update("shipped", { courier: tracking.courier })).statusCode, 400);
      assert.equal((await update("shipped", tracking)).statusCode, 409);
      await pack(app,adminCookies,registration.orderNumber);
      const customerTracking=async()=> (await app.inject({url:"/account/orders/"+registration.orderNumber,cookies:customerCookies,remoteAddress:"192.0.2.188"})).json().order;
      assert.equal((await customerTracking()).warehouse_stage,"packed");
      assert.equal((await update("shipped", tracking)).statusCode, 200);
      const tracked = await app.inject({ url: "/account/orders/" + registration.orderNumber, cookies: customerCookies });
      assert.equal(tracked.statusCode, 200);
      assert.equal(tracked.json().order.tracking_number, tracking.number);
      assert.equal(tracked.json().order.courier_name, tracking.courier);
      assert.ok(tracked.json().order.shipped_at);
      for(const [action,stage] of [["fail","failed_attempt"],["retry",null]]){
        const outcome=await app.inject({method:"POST",url:"/admin/warehouse",cookies:adminCookies,
          remoteAddress:"192.0.2.189",payload:{action,id:randomUUID(),number:registration.orderNumber,note:"Synthetic carrier update"}});
        assert.equal(outcome.statusCode,200);
        assert.equal((await customerTracking()).warehouse_stage,stage);
      }
      assert.equal((await update("delivered")).statusCode, 200);
      const delivered = await app.inject({ url: "/account/orders", cookies: customerCookies });
      assert.ok(delivered.json().orders[0].delivered_at);
      assert.equal(delivered.json().orders[0].tracking_number, tracking.number);
      assert.equal((await update("delivered")).statusCode, 409);

      const deliveredSlip = await app.inject({
        url: "/admin/orders/" + registration.orderNumber + "/documents/packing-slip", cookies: adminCookies, remoteAddress: "192.0.2.111",
      });
      assert.equal(deliveredSlip.statusCode, 200);
      assert.match(deliveredSlip.body, /Courier: Synthetic Courier/);
      assert.match(deliveredSlip.body, /Tracking: TEST-2026/);
      assert.match(deliveredSlip.headers["cache-control"], /private.*no-store/);

      // Exercise the reporting boundary with a disposable order timestamp in the isolated database.
      const { rows: [deliverySnapshot] } = await db.query(
        "SELECT delivered_at,subtotal_minor FROM orders WHERE order_number=$1", [registration.orderNumber],
      );
      const dayMerchandise = async day => {
        const report = await app.inject({
          url: "/admin/finance?from=" + day + "&to=" + day, cookies: adminCookies, remoteAddress: "192.0.2.111",
        });
        assert.equal(report.statusCode, 200, report.body);
        return BigInt(report.json().summary.merchandise);
      };
      const changeDeliveryTime = timestamp => db.query(
        "UPDATE orders SET delivered_at=$1 WHERE order_number=$2", [timestamp, registration.orderNumber],
      );
      const beforeMidnight = "2001-01-01";
      const afterMidnight = "2001-01-02";
      const originalFirstDay = await dayMerchandise(beforeMidnight);
      const originalSecondDay = await dayMerchandise(afterMidnight);
      try {
        await changeDeliveryTime("2001-01-01T18:59:59Z");
        assert.equal(await dayMerchandise(beforeMidnight), originalFirstDay + BigInt(deliverySnapshot.subtotal_minor));
        assert.equal(await dayMerchandise(afterMidnight), originalSecondDay);
        await changeDeliveryTime("2001-01-01T19:00:00Z");
        assert.equal(await dayMerchandise(beforeMidnight), originalFirstDay);
        assert.equal(await dayMerchandise(afterMidnight), originalSecondDay + BigInt(deliverySnapshot.subtotal_minor));
      } finally {
        await changeDeliveryTime(deliverySnapshot.delivered_at);
      }


      const loyalty = await app.inject({ url: "/account/loyalty", cookies: customerCookies });
      assert.deepEqual(loyalty.json().loyalty.membership, { current: tiers[0], next: tiers[1] });
      assert.equal(loyalty.statusCode, 200);
      assert.equal(Number(loyalty.json().loyalty.balance), 0);
      const payment = await db.query("SELECT payment_status FROM orders WHERE order_number=$1", [registration.orderNumber]);
      assert.equal(payment.rows[0].payment_status, "paid");

      const bankOrder = await app.inject({
        method: "POST", url: "/checkout/orders", cookies: customerCookies, payload: { ...payload, paymentMethod: "bank_transfer", idempotencyKey: randomUUID() },
      });
      assert.equal(bankOrder.statusCode, 201);
      assert.equal(bankOrder.json().payment.bankInstructionsAvailable, false);
      assert.equal(bankOrder.json().payment.bankTransfer, undefined);
      const bankNumber = bankOrder.json().order.orderNumber;
      const review = (decision) => app.inject({
        method: "PATCH", url: "/admin/orders/" + bankNumber + "/bank-transfer-review", cookies: adminCookies,
        payload: { decision, reason: "Synthetic transfer review" },
      });
      const unsubmitted = await review("approve");
      assert.equal(unsubmitted.statusCode, 409);
      assert.equal(unsubmitted.json().error, "PENDING_PROOF_NOT_FOUND");

      const image = draftImages[0].data;
      const photoProduct = catalogue.json().products[0];
      const photoPath = "/admin/inventory/products/" + photoProduct.id + "/photos";
      const photo = { mime: "image/png", data: image, alt: "Synthetic catalogue photo", colour: photoProduct.variants[0].colour };
      const uploadPhoto = (cookies, payload) => app.inject({ method: "POST", url: photoPath, cookies, payload });
      assert.equal((await uploadPhoto(customerCookies, photo)).statusCode, 401);
      assert.equal((await uploadPhoto(adminCookies, { ...photo, mime: "image/jpeg" })).statusCode, 400);
      assert.equal((await uploadPhoto(adminCookies, { ...photo, colour: "Missing test colour" })).statusCode, 400);
      const damagedImage=Buffer.from(photo.data,"base64").subarray(0,24).toString("base64");
      assert.equal((await uploadPhoto(adminCookies,{...photo,data:damagedImage})).statusCode,400);
      const photoUpload = await uploadPhoto(adminCookies, photo);
      assert.equal(photoUpload.statusCode, 201, photoUpload.body);
      const photoId = photoUpload.json().photo.id;
      const publicPhotoUrl = "/catalog/photos/" + photoId;
      const publicPhoto = await app.inject(publicPhotoUrl);
      assert.equal(publicPhoto.statusCode, 200);
      assert.equal(publicPhoto.headers["content-type"], "image/png");
      assert.equal(publicPhoto.rawPayload.toString("base64"), image);
      const productWithPhoto = (await app.inject("/catalog/" + photoProduct.slug)).json().product;
      assert.deepEqual(productWithPhoto.uploaded_photos, [{ id: photoId, alt_text: photo.alt, colour: photo.colour, variant_id: null }]);
      assert.equal((await app.inject({ method: "DELETE", url: photoPath + "/" + photoId, cookies: adminCookies })).statusCode, 200);
      assert.equal((await app.inject(publicPhotoUrl)).statusCode, 404);
      assert.equal((await app.inject(publicPhotoUrl+"?size=card")).statusCode,404);
      const proofPayload = { fileName: "test-receipt.png", mimeType: "image/png", dataBase64: image };
      const upload = (payload, cookies) => app.inject({
        method: "POST", url: "/checkout/orders/" + bankNumber + "/bank-transfer-proof", payload, cookies,
      });
      assert.equal((await upload(proofPayload)).statusCode, 404);
      const withToken = { ...proofPayload, accessToken: bankOrder.json().accessToken };
      assert.equal((await upload(withToken)).statusCode, 201);
      assert.equal((await upload(withToken)).statusCode, 409);

      const receiptPath = "/admin/orders/" + bankNumber + "/bank-transfer-proof";
      assert.equal((await app.inject(receiptPath)).statusCode, 401);
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",url:receiptPath,cookies:secondCookies})).statusCode,401);
      const receipt = await app.inject({ url: receiptPath, cookies: adminCookies });
      assert.equal(receipt.statusCode, 200);
      assert.equal(receipt.headers["content-type"], "image/png");
      assert.equal(receipt.rawPayload.toString("base64"), image);
      assert.equal((await review("reject")).statusCode, 200);

      const rejected = await app.inject({ url: "/account/orders", cookies: customerCookies });
      assert.equal(rejected.json().orders.find((item) => item.order_number === bankNumber).receipt_status, "rejected");
      assert.equal((await upload(proofPayload, customerCookies)).statusCode, 201);
      assert.equal((await review("approve")).statusCode, 200);
      const approved = await db.query("SELECT status, payment_status FROM orders WHERE order_number=$1", [bankNumber]);
      assert.deepEqual(approved.rows[0], { status: "confirmed", payment_status: "paid" });

      const products = catalogue.json().products;
      const originalVariants = [products[0].variants[1], products[1].variants[0]];
      const mixed = await app.inject({
        method: "POST", url: "/checkout/orders", cookies: customerCookies,
        payload: { ...payload, idempotencyKey: randomUUID(), items: originalVariants.map((item) => ({ variantId: item.id, quantity: 3 })) },
      });
      assert.equal(mixed.statusCode, 201);
      const originalNumber = mixed.json().order.orderNumber;
      for (const status of ["processing", "shipped", "delivered"]) {
        if(status==="shipped")await pack(app,adminCookies,originalNumber);
        const updated = await app.inject({
          method: "PATCH", url: "/admin/orders/" + originalNumber + "/status", cookies: adminCookies,
          payload: { status, reason: "Synthetic returns test" },
        });
        assert.equal(updated.statusCode, 200);
      }

      const eligible = await app.inject({ url: "/account/returns", cookies: customerCookies });
      const original = eligible.json().orders.find((item) => item.order_number === originalNumber);
      assert.equal(original.items.length, 2);
      const exchangeItem = original.items[0], refundItem = original.items[1];
      const replacementVariant = products.at(-1).variants[0];
      const pair = { front: { mime: "image/png", data: image }, back: { mime: "image/png", data: image } };
      const request = {
        requestId: randomUUID(), orderId: original.id, kind: "exchange",
        reason: "Trying another fit", eligibleCondition: true,
        items: [{ id: exchangeItem.id, quantity: 1, photos: [pair] }],
        replacement: [{ id: replacementVariant.id, quantity: 1 }],
      };
      const createRequest = (payload, cookies = customerCookies) => app.inject({
        method: "POST", url: "/account/returns", cookies, payload,
      });
      assert.equal((await createRequest(request, {})).statusCode, 401);
      await db.query("UPDATE orders SET delivered_at=now()-interval '8 days' WHERE id=$1", [original.id]);
      assert.equal((await createRequest(request)).statusCode, 409);
      await db.query("UPDATE orders SET delivered_at=now() WHERE id=$1", [original.id]);

      assert.equal((await createRequest({...request,items:[{id:exchangeItem.id,quantity:1,photos:[]}]})).statusCode,400);
      const exchange = await createRequest(request);
      assert.equal(exchange.statusCode, 201);
      assert.equal(BigInt(exchange.json().creditMinor), BigInt(exchangeItem.remainingMinor) / BigInt(exchangeItem.quantity));
      assert.equal((await createRequest(request)).statusCode, 200);
      const failedRequest = { ...request, requestId: randomUUID() };
      assert.equal((await createRequest(failedRequest)).statusCode, 201);
      const expiryRequest = { ...request, requestId: randomUUID() };
      assert.equal((await createRequest(expiryRequest)).statusCode, 201);
      assert.equal((await createRequest({ ...request, requestId: randomUUID() })).statusCode, 409);

      const refund = { ...request, requestId: randomUUID(), kind: "refund", items: [{ id: refundItem.id, quantity: 1, photos: [pair] }], replacement: [] };
      const filed = await createRequest(refund);
      assert.equal(filed.statusCode, 201);
      assert.equal(BigInt(filed.json().creditMinor), BigInt(refundItem.remainingMinor) / BigInt(refundItem.quantity));
      const operate = (id, action, shippingMinor, cookies = adminCookies, restock = false, bankRevision) => app.inject({
        method: "PATCH", url: "/admin/returns/" + id, cookies, remoteAddress: "192.0.2.46",
        payload: { action, shippingMinor, restock, bankRevision, note: "Synthetic return review" },
      });
      assert.equal((await operate(refund.requestId, "approve", undefined, customerCookies)).statusCode, 401);
      const reviewList=await app.inject({url:"/admin/returns",cookies:adminCookies});
      const uploaded=reviewList.json().requests.find(item=>item.id===request.requestId);
      assert.deepEqual(uploaded.photos.map(photo=>photo.side),["front","back"]);
      const photoUrl="/admin/returns/"+request.requestId+"/photos/"+uploaded.photos[0].id;
      assert.equal((await app.inject(photoUrl)).statusCode,401);
      assert.equal((await app.inject({remoteAddress:"192.0.2.23",url:photoUrl,cookies:secondCookies})).statusCode,401);
      for (const cookies of [{}, secondCookies]) {
        const publicReturnPhoto = await app.inject({
          url: "/catalog/photos/" + uploaded.photos[0].id, cookies, remoteAddress: "192.0.2.92",
        });
        assert.equal(publicReturnPhoto.statusCode, 404);
      }
      const imageResponse=await app.inject({url:photoUrl,cookies:adminCookies});
      assert.equal(imageResponse.statusCode,200);
      assert.equal(imageResponse.rawPayload.toString("base64"),image);
      const replacementStock = async () => (await db.query(
        "SELECT stock_on_hand, reserved_quantity FROM product_variants WHERE id=$1", [replacementVariant.id],
      )).rows[0];
      const initialReplacement = await replacementStock();
      const replacementOrder = await operate(request.requestId, "approve", 25000);
      assert.equal(replacementOrder.statusCode, 200);
      assert.equal((await operate(request.requestId, "approve", 25000)).statusCode, 409);
      assert.deepEqual(await replacementStock(), {
        stock_on_hand: initialReplacement.stock_on_hand,
        reserved_quantity: initialReplacement.reserved_quantity + 1,
      });
      const replacementPrice = Number(products.at(-1).price_minor);
      const originalCredit = Number(exchange.json().creditMinor);
      const totals = await db.query("SELECT subtotal_minor, discount_minor, shipping_minor, total_minor FROM orders WHERE id=$1", [replacementOrder.json().replacementOrderId]);
      assert.deepEqual(totals.rows[0], {
        subtotal_minor: String(replacementPrice), discount_minor: String(Math.min(replacementPrice, originalCredit)),
        shipping_minor: "25000", total_minor: String(Math.max(0, replacementPrice-originalCredit)+25000),
      });
      assert.equal((await operate(refund.requestId, "complete")).statusCode, 409);
      for (const action of ["approve", "receive"]) assert.equal((await operate(refund.requestId, action)).statusCode, 200);
      assert.equal((await operate(refund.requestId, "authorize_refund")).statusCode, 409);
      assert.equal((await operate(refund.requestId, "complete")).statusCode, 409);
      const readStock = async () => Number((await db.query(
        "SELECT v.stock_on_hand FROM order_items i JOIN product_variants v ON v.id=i.variant_id WHERE i.id=$1",
        [refundItem.id],
      )).rows[0].stock_on_hand);
      const beforeRestock = await readStock();
      assert.equal((await operate(refund.requestId, "inspect_pass", undefined, adminCookies, true)).statusCode, 200);
      assert.equal((await operate(refund.requestId, "inspect_pass", undefined, adminCookies, true)).statusCode, 409);
      assert.equal(await readStock(), beforeRestock + 1);
      assert.equal((await operate(refund.requestId, "complete")).statusCode, 409);
      const bankData={bank:"Example Bank",holder:"Synthetic Recipient",account:"000001234567",confirmation:"000001234567"};
      const bankPath="/account/returns/"+refund.requestId+"/bank-details";
      const submitBank=(payload=bankData,cookies=customerCookies)=>app.inject({method:"PUT",url:bankPath,cookies,payload,remoteAddress:"192.0.2.80"});
      const revealBank=()=>app.inject({method:"POST",url:bankPath.replace("/account/","/admin/"),cookies:adminCookies});
      assert.equal((await submitBank()).statusCode,404);
      assert.equal((await operate(refund.requestId, "authorize_refund")).statusCode, 200);
      assert.equal((await operate(refund.requestId, "complete")).statusCode,409);
      assert.equal((await submitBank(bankData,{})).statusCode,401);
      assert.equal((await submitBank(bankData,secondCookies)).statusCode,404);
      assert.equal((await submitBank({...bankData,confirmation:"123456"})).statusCode,400);
      const invalidIban="PK00TEST0000000000000000";
      assert.equal((await submitBank({...bankData,account:invalidIban,confirmation:invalidIban})).statusCode,400);
      const bankSaved=await submitBank();
      assert.equal(bankSaved.statusCode,200,bankSaved.body);
      assert.deepEqual(bankSaved.json(),{suffix:"4567"});
      const stored=await db.query("SELECT ciphertext FROM refund_bank_details WHERE request_id=$1",[refund.requestId]);
      for(const value of Object.values(bankData))assert.equal(stored.rows[0].ciphertext.includes(Buffer.from(value)),false);
      const encrypted=stored.rows[0].ciphertext;
      const tampered=Buffer.from(encrypted);
      tampered[tampered.length-1]^=1;
      await db.query("UPDATE refund_bank_details SET ciphertext=$2 WHERE request_id=$1",[refund.requestId,tampered]);
      const tamperResult=await revealBank();
      assert.equal(tamperResult.statusCode,503);
      assert.ok(!tamperResult.body.includes(bankData.account));
      await db.query("UPDATE refund_bank_details SET ciphertext=$2 WHERE request_id=$1",[refund.requestId,encrypted]);
      for (const cookies of [{}, secondCookies]) {
        const privateReveal = await app.inject({
          method: "POST", url: bankPath.replace("/account/", "/admin/"), cookies, remoteAddress: "192.0.2.93",
        });
        assert.equal(privateReveal.statusCode, 401);
        assert.ok(!privateReveal.body.includes(bankData.account));
      }
      const staffDenial = await app.inject({method:"POST",url:bankPath.replace("/account/","/admin/"),
        cookies:{[activeStaffCookie.name]:activeStaffCookie.value}});
      assert.equal(staffDenial.statusCode,403);
      assert.deepEqual(staffDenial.json(),{message:"Only the refund authoriser can view bank details."});
      assert.match(staffDenial.headers["cache-control"],/no-store/);
      const views = await db.query("SELECT count(*)::int AS count FROM refund_bank_events WHERE request_id=$1 AND event='viewed'",[refund.requestId]);
      assert.equal(views.rows[0].count,0);
      const viewed=await revealBank();
      assert.equal(viewed.statusCode,200,viewed.body);
      assert.equal(viewed.json().account,bankData.account);
      assert.match(viewed.headers["cache-control"],/no-store/);
      const withdraw=await app.inject({method:"DELETE",url:bankPath,cookies:customerCookies});
      assert.equal(withdraw.statusCode,200,withdraw.body);
      assert.equal((await revealBank()).statusCode,409);
      assert.equal((await submitBank()).statusCode,200);
      await db.query("UPDATE refund_bank_details SET expires_at=now() WHERE request_id=$1",[refund.requestId]);
      assert.equal((await revealBank()).statusCode,409);
      const {purgeExpiredRefundBanks}=await import("../src/routes/refund-bank.ts");
      await purgeExpiredRefundBanks();
      assert.equal((await submitBank()).statusCode,200);
      assert.equal((await submitBank({...bankData,holder:"Updated Test Holder"})).statusCode,200);
      assert.equal((await operate(refund.requestId,"complete",undefined,adminCookies,false,viewed.json().revision)).statusCode,409);
      const missingChoice = await db.query("SELECT refund_method FROM order_return_requests WHERE id=$1",[refund.requestId]);
      assert.equal(missingChoice.rows[0].refund_method,null);
      const noConsent = await app.inject({method:"PATCH",url:"/admin/returns/"+refund.requestId,cookies:adminCookies,
        payload:{action:"complete",note:"Synthetic consent check",settleAsCredit:true}});
      assert.equal(noConsent.statusCode,409);
      assert.match(noConsent.json().message,/consent/);
      const finalBank=(await revealBank()).json();
      assert.equal(finalBank.holder,"Updated Test Holder");
      assert.equal((await operate(refund.requestId,"complete",undefined,adminCookies,false,finalBank.revision)).statusCode,200);
      assert.equal((await db.query("SELECT 1 FROM refund_bank_details WHERE request_id=$1",[refund.requestId])).rowCount,0);
      const events=(await db.query("SELECT event FROM refund_bank_events WHERE request_id=$1 ORDER BY id",[refund.requestId])).rows;
      assert.deepEqual(events.map(row=>row.event),["submitted","viewed","withdrawn","submitted","expired","submitted","updated","viewed","settled"]);
      assert.equal((await operate(refund.requestId, "complete")).statusCode, 409);

      const returnedStock = async () => Number((await db.query(
        "SELECT v.stock_on_hand FROM order_items i JOIN product_variants v ON v.id=i.variant_id WHERE i.id=$1",
        [exchangeItem.id],
      )).rows[0].stock_on_hand);
      const initialReturned = await returnedStock();
      assert.equal((await operate(request.requestId, "receive")).statusCode, 200);
      assert.equal((await operate(request.requestId, "inspect_pass", undefined, adminCookies, true)).statusCode, 200);
      assert.equal((await operate(request.requestId, "inspect_pass", undefined, adminCookies, true)).statusCode, 409);
      assert.equal(await returnedStock(), initialReturned + 1);
      assert.equal((await operate(request.requestId, "complete")).statusCode, 409);
      const replacementNumber = (await db.query("SELECT order_number FROM orders WHERE id=$1", [
        replacementOrder.json().replacementOrderId,
      ])).rows[0].order_number;
      const replacementTracking = { courier: "Synthetic Replacement Courier", number: "QA-REPLACEMENT-2026" };
      const readExchangeFinance = async () => {
        const report = await app.inject({ url: "/admin/finance?from=2000-01-01&to=2099-12-31", cookies: adminCookies });
        assert.equal(report.statusCode, 200, report.body);
        return report.json().summary;
      };
      const financeBeforeReplacement = await readExchangeFinance();
      for (const status of ["processing", "shipped", "delivered"]) {
        if(status==="shipped")await pack(app,adminCookies,replacementNumber);
        const updated = await app.inject({
          method: "PATCH", url: "/admin/orders/" + replacementNumber + "/status", cookies: adminCookies,
          payload: { status, reason: "Synthetic replacement fulfilment", tracking: status === "shipped" ? replacementTracking : undefined },
        });
        assert.equal(updated.statusCode, 200, updated.body);
      }
      const repeatedDelivery = await app.inject({
        method: "PATCH", url: "/admin/orders/" + replacementNumber + "/status", cookies: adminCookies,
        payload: { status: "delivered", reason: "Synthetic duplicate delivery" },
      });
      assert.equal(repeatedDelivery.statusCode, 409);
      const { rows: paymentRows } = await db.query(
        "SELECT status, amount_minor, paid_at IS NOT NULL AS collected FROM payments WHERE order_id=$1",
        [replacementOrder.json().replacementOrderId],
      );
      assert.deepEqual(paymentRows, [{ status: "paid", amount_minor: totals.rows[0].total_minor, collected: true }]);
      assert.deepEqual(await replacementStock(), {
        stock_on_hand: initialReplacement.stock_on_hand - 1,
        reserved_quantity: initialReplacement.reserved_quantity,
      });
      for (const [scope, cookies] of [["account", customerCookies], ["admin", adminCookies]]) {
        const detail = await app.inject({ url: "/" + scope + "/orders/" + replacementNumber, cookies });
        assert.equal(detail.statusCode, 200, detail.body);
        assert.equal(detail.json().order.courier_name, replacementTracking.courier);
        assert.equal(detail.json().order.tracking_number, replacementTracking.number);
      }
      if (originalCredit > replacementPrice) {
        assert.equal((await operate(request.requestId, "authorize_refund")).statusCode, 200);
      }
      assert.equal((await operate(request.requestId, "complete")).statusCode, 200);
      assert.equal((await operate(request.requestId, "complete")).statusCode, 409);
      const { rows: completionEvents } = await db.query(
        "SELECT action FROM admin_audit_logs WHERE entity_id=$1 AND action IN ('return.inspect_pass', 'return.complete') ORDER BY action",
        [request.requestId],
      );
      assert.deepEqual(completionEvents.map(event => event.action), ["return.complete", "return.inspect_pass"]);
      const financeAfterReplacement = await readExchangeFinance();
      for (const [field, amount] of Object.entries({
        merchandise: replacementPrice,
        shipping: 25000,
        discounts: 0,
        returned: originalCredit,
        paid: totals.rows[0].total_minor,
        net_revenue: replacementPrice + 25000 - originalCredit,
      })) {
        assert.equal(BigInt(financeAfterReplacement[field]) - BigInt(financeBeforeReplacement[field]), BigInt(amount), field);
      }
      const failedApproval = await operate(failedRequest.requestId, "approve", 0);
      assert.equal(failedApproval.statusCode, 200, failedApproval.body);
      const failedReplacementId = failedApproval.json().replacementOrderId;
      const failedNumber = (await db.query("SELECT order_number FROM orders WHERE id=$1", [failedReplacementId])).rows[0].order_number;
      const premature = await app.inject({
        method: "PATCH", url: "/admin/orders/" + failedNumber + "/status", cookies: adminCookies,
        remoteAddress: "192.0.2.46", payload: { status: "processing", reason: "Synthetic early dispatch test" },
      });
      assert.equal(premature.json().error, "EXCHANGE_INSPECTION_REQUIRED");
      assert.equal((await operate(failedRequest.requestId, "receive")).statusCode, 200);
      const reservedBeforeFailure = (await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1", [replacementVariant.id])).rows[0].reserved_quantity;
      assert.equal((await operate(failedRequest.requestId, "inspect_fail")).statusCode, 200);
      assert.equal((await operate(failedRequest.requestId, "inspect_fail")).statusCode, 409);
      assert.equal((await operate(failedRequest.requestId, "authorize_refund")).statusCode, 409);
      const closedReplacement = await db.query(
        "SELECT o.status,p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1",
        [failedReplacementId],
      );
      assert.deepEqual(closedReplacement.rows[0], { status: "cancelled", payment_status: "failed" });
      assert.equal((await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1", [replacementVariant.id])).rows[0].reserved_quantity, reservedBeforeFailure - 1);
      const dispatchOriginal = id => app.inject({
        method: "POST", url: "/admin/returns/" + id + "/original-parcel", cookies: adminCookies,
        remoteAddress: "192.0.2.78", payload: { courier: "Synthetic courier", tracking: "TEST-RETURN-1" },
      });
      assert.equal((await dispatchOriginal(refund.requestId)).statusCode, 409);
      const dispatchAttempts = await Promise.all([dispatchOriginal(failedRequest.requestId), dispatchOriginal(failedRequest.requestId)]);
      assert.deepEqual(dispatchAttempts.map(response => response.statusCode).sort(), [200, 409]);
      const customerReturns = await app.inject({
        url: "/account/returns", cookies: customerCookies, remoteAddress: "192.0.2.46",
      });
      const failedHistory = customerReturns.json().requests.find(item => item.id === failedRequest.requestId);
      assert.equal(failedHistory.replacement_status, "cancelled");
      assert.equal(failedHistory.refund_minor, null);
      assert.equal(failedHistory.original_parcel_tracking, "TEST-RETURN-1");
      const expiryPath = "/admin/replacement-expiry";
      const expiryPolicy = (method, cookies, payload) => app.inject({
        method, url:expiryPath, cookies, payload, remoteAddress:"192.0.2.75",
      });
      assert.deepEqual((await expiryPolicy("GET", adminCookies)).json(), {enabled:false,hours:168});
      assert.equal((await expiryPolicy("PATCH", customerCookies, {enabled:true,hours:24})).statusCode, 401);
      assert.equal((await expiryPolicy("PATCH", adminCookies, {enabled:true,hours:0})).statusCode, 400);
      assert.equal((await expiryPolicy("PATCH", adminCookies, {enabled:true,hours:24})).statusCode, 200);
      const expiring = await operate(expiryRequest.requestId, "approve", 25000);
      assert.equal(expiring.statusCode, 200, expiring.body);
      const expiringOrder = expiring.json().replacementOrderId;
      const deadline = await db.query(
        "SELECT replacement_expires_at>now() AS future FROM order_return_requests WHERE id=$1", [expiryRequest.requestId],
      );
      assert.equal(deadline.rows[0].future,true);
      await db.query("UPDATE order_return_requests SET replacement_expires_at=now()-interval '1 hour' WHERE id=$1", [expiryRequest.requestId]);
      const { sweepReplacementExpiry } = await import("../src/routes/replacement-expiry.ts");
      const failures = [];
      const sweep = () => sweepReplacementExpiry(error=>failures.push(error));
      const expiryOrder = async () => (await db.query(
        "SELECT o.status,p.status AS payment_status FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1", [expiringOrder],
      )).rows[0];
      const reserved = async () => (await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1", [replacementVariant.id])).rows[0].reserved_quantity;
      const reservedAtApproval = await reserved();
      await expiryPolicy("PATCH", adminCookies, {enabled:false,hours:24});
      await sweep();
      assert.equal((await expiryOrder()).status,"confirmed");
      await expiryPolicy("PATCH", adminCookies, {enabled:true,hours:24});
      // A stale eligible request must never touch a dispatched order.
      await db.query("UPDATE orders SET status='shipped',shipped_at=now() WHERE id=$1",[expiringOrder]);
      await sweep();
      assert.equal((await expiryOrder()).status,"shipped");
      assert.equal(await reserved(),reservedAtApproval);
      await db.query("UPDATE orders SET status='confirmed',shipped_at=NULL WHERE id=$1",[expiringOrder]);
      await db.query("UPDATE order_return_requests SET replacement_expires_at=now()-interval '1 hour' WHERE id=ANY($1::uuid[])",[[request.requestId,failedRequest.requestId]]);
      const expiryRace = await Promise.all([sweep(),sweep(),operate(expiryRequest.requestId,"receive")]);
      assert.equal(expiryRace[2].statusCode,409);
      assert.deepEqual(failures,[]);
      assert.deepEqual(await expiryOrder(),{status:"cancelled",payment_status:"failed"});
      assert.equal(await reserved(),reservedAtApproval-1);
      const auditExpiry = await db.query("SELECT count(*)::int AS count FROM admin_audit_logs WHERE action='return.replacement_expired' AND entity_id=$1",[expiryRequest.requestId]);
      assert.equal(auditExpiry.rows[0].count,1);
      const protectedReturns = await db.query(
        "SELECT status,replacement_expired_at FROM order_return_requests WHERE id=ANY($1::uuid[]) ORDER BY status",
        [[request.requestId,failedRequest.requestId]],
      );
      assert.deepEqual(protectedReturns.rows, [
        {status:"completed",replacement_expired_at:null}, {status:"received",replacement_expired_at:null},
      ]);
      const expiryHistory = await app.inject({url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.75"});
      const expired = expiryHistory.json().requests.find(item=>item.id===expiryRequest.requestId);
      assert.ok(expired.replacement_expired_at);
      assert.equal(expired.refund_minor,null);
      const updates = await app.inject({ url: "/account/notifications", cookies: customerCookies });
      assert.equal(updates.statusCode, 200);
      const notifications = updates.json().notifications;
      assert.ok(notifications.some(item => item.category === "orders" && item.summary.includes("Order shipped")));
      assert.ok(notifications.some(item => item.category === "returns" && item.summary.includes("Refund authorized")));
      assert.ok(notifications.some(item => item.category === "returns" && item.summary.includes("Return failed inspection")));
      assert.equal(notifications.filter(item=>item.summary.includes("Replacement reservation expired")).length,1);
      const replyUpdate = notifications.find(item => item.category === "support");
      assert.ok(replyUpdate);
      assert.equal(replyUpdate.read_at, null);
      const updateUrl = "/account/notifications/" + replyUpdate.id;
      assert.equal((await app.inject({ method: "PATCH", url: updateUrl })).statusCode, 401);
      const marked = await app.inject({ method: "PATCH", url: updateUrl, cookies: customerCookies });
      assert.equal(marked.statusCode, 200);
      assert.ok(marked.json().read_at);
      const finance = (method, url, cookies, payload) => app.inject({ method, url, cookies, payload });
      const period = "/admin/finance?from=2000-01-01&to=2099-12-31";
      const expensePath = "/admin/finance/expenses";
      const demoExpense = { id: randomUUID(), date: "2026-11-28", description: "Synthetic courier expense", category: "shipping", amountMinor: 12500 };
      assert.equal((await finance("GET", period, customerCookies)).statusCode, 401);
      assert.equal((await finance("POST", expensePath, adminCookies, demoExpense)).statusCode, 201);
      assert.equal((await finance("POST", expensePath, adminCookies, demoExpense)).statusCode, 200);
      assert.equal((await finance("POST", expensePath, adminCookies, { ...demoExpense, amountMinor: 13000 })).statusCode, 409);
      const report=await finance("GET",period.replace("?","/summary.csv?"),adminCookies);
      assert.equal(report.statusCode,200,report.body);
      assert.match(report.headers["content-disposition"],/attachment/);
      assert.match(report.body,/units_without_cost/);
      const statement = await finance("GET", period, adminCookies);
      assert.equal(statement.statusCode, 200, statement.body);
      assert.equal(statement.json().summary.expenses, "12500");
      assert.ok(BigInt(statement.json().summary.paid) > 0n);
      assert.ok(BigInt(statement.json().summary.refunded) >= BigInt(filed.json().creditMinor));
      assert.equal(statement.json().expenses.length, 1);
      const {monthly,summary:financeTotals}=statement.json();
      for(const key of ["paid","refunded","returned","net_revenue","cash_movement","expenses","delivered_cost","recovered_cost"])
        assert.equal(monthly.reduce((n,row)=>n+BigInt(row[key]),0n),BigInt(financeTotals[key]),key);
      assert.equal(monthly.find(m=>m.month==="2026-11").expense_shipping,"12500");
      assert.equal(financeTotals.operating_result,financeTotals.gross_profit===null?null:String(BigInt(financeTotals.gross_profit)-12500n));
      const split=await finance("GET",period.replace("?","/monthly.csv?"),adminCookies);
      assert.equal(split.statusCode,200);assert.match(split.headers["cache-control"],/no-store/);
      assert.equal(split.body.trim().split("\r\n").length,monthly.length+1);
      assert.match(split.body,/operating_result_minor/);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM admin_audit_logs WHERE action='finance.expense_recorded' AND entity_id=$1",[demoExpense.id])).rows[0].n,1);
      assert.equal((await finance("PATCH", expensePath + "/" + demoExpense.id, adminCookies, { reason: "Synthetic correction" })).statusCode, 200);
      assert.equal((await finance("GET", period, adminCookies)).json().summary.expenses, "0");
      const refundDetails = await db.query("SELECT status, refund_minor FROM order_return_requests WHERE id=$1", [refund.requestId]);
      assert.deepEqual(refundDetails.rows[0], { status: "completed", refund_minor: filed.json().creditMinor });

      {
        const remoteAddress="192.0.2.154";
        const request=(method,url,payload,cookies=adminCookies)=>app.inject({method,url,payload,cookies,remoteAddress});
        const zone={revision:0,region:"Punjab",fee:1200,freeFrom:2000000,eta:"Three test days",enabled:false};
        const base=catalogue.json().products[0];
        const total=Number(base.price_minor);
        const items=[{variantId:base.variants[1].id,quantity:1}];
        const rule={revision:0,code:"WA-SYNTH",kind:"percent",amount:1250,minimum:0,starts:"2020-01-01",ends:"2099-12-31",maxUses:1,
          productIds:[base.id],collection:base.category,enabled:false};
        const quote=(code="",selection=items)=>request("POST","/checkout/quote",{region:zone.region,code,items:selection},{});
        const currentStaff=(await loginWith(replacementPassword)).cookies.find(c=>c.name==="wa_admin_session");
        assert.equal((await request("PUT","/admin/commercial/zone",zone,{[currentStaff.name]:currentStaff.value})).statusCode,403);
        assert.equal((await request("PUT","/admin/commercial/zone",zone)).statusCode,200);
        assert.equal((await request("PUT","/admin/commercial/discount",rule)).statusCode,200);
        assert.equal((await quote()).json().shipping,0);
        assert.equal((await quote(rule.code)).statusCode,409);
        assert.equal((await request("PUT","/admin/commercial/zone",{...zone,revision:1,enabled:true})).statusCode,200);
        assert.equal((await request("PUT","/admin/commercial/discount",{...rule,revision:1,enabled:true})).statusCode,200);
        assert.equal((await request("POST","/checkout/quote",{region:"",items,code:""},{})).statusCode,409);
        assert.equal((await quote(rule.code,[{variantId:catalogue.json().products[1].variants[0].id,quantity:1}])).statusCode,409);
        const approved=(await quote(rule.code)).json();
        assert.deepEqual(approved,{shipping:1200,discount:Math.floor(total/8),eta:zone.eta});
        const submit=key=>({...fixture,idempotencyKey:key,region:zone.region,items,discountCode:rule.code,expectedDiscountMinor:approved.discount,expectedShippingMinor:1200});
        const unchanged=await request("POST","/checkout/orders",{...submit(randomUUID()),expectedShippingMinor:0});
        assert.equal(unchanged.json().error,"QUOTE_CHANGED");
        const bodies=[submit(randomUUID()),submit(randomUUID())];
        const race=await Promise.all(bodies.map(body=>request("POST","/checkout/orders",body)));
        assert.deepEqual(race.map(r=>r.statusCode).sort(),[201,409]);
        const success=race.findIndex(r=>r.statusCode===201);
        const confirmed=race[success].json().order;
        assert.equal(Number(confirmed.totalMinor),total-approved.discount+1200);
        assert.equal(confirmed.deliveryEstimate,zone.eta);
        assert.equal((await request("POST","/checkout/orders",bodies[success])).json().order.orderNumber,confirmed.orderNumber);
        assert.equal((await db.query("SELECT uses FROM preview_discounts WHERE code=$1",[rule.code])).rows[0].uses,1);
        assert.equal((await request("PUT","/admin/commercial/discount",{...rule,revision:2,kind:"fixed",amount:101,maxUses:2,enabled:true})).statusCode,200);
        assert.equal((await quote(rule.code)).json().discount,101);
        assert.equal((await request("PUT","/admin/commercial/zone",{...zone,revision:2,enabled:true,freeFrom:1})).statusCode,200);
        assert.equal((await quote()).json().shipping,0);
        assert.equal((await request("PUT","/admin/commercial/zone",{...zone,revision:3,enabled:false})).statusCode,200);
        assert.match((await request("GET","/admin/orders/"+confirmed.orderNumber+"/documents/invoice")).body,/Three test days/);
        assert.equal(statement.json().summary.gross_profit,null);
        assert.equal(BigInt(statement.json().summary.net_revenue),BigInt(statement.json().summary.merchandise)-BigInt(statement.json().summary.discounts)+BigInt(statement.json().summary.shipping)-BigInt(statement.json().summary.returned));
      }

      // Wallet issuance, simultaneous checkout, order views and cancellation reversal.
      const customerId = (await db.query("SELECT id FROM customers WHERE email=$1", [fixture.email])).rows[0].id;
      const adminWalletPath = "/admin/customers/" + customerId + "/store-credit";
      const customerWallet = (cookies = customerCookies) => app.inject({ url: "/account/store-credit", cookies, remoteAddress: "192.0.2.70" });
      const adjust = (adjustment, cookies = adminCookies) => app.inject({
        method: "POST", url: adminWalletPath, cookies, remoteAddress: "192.0.2.70", payload: adjustment,
      });
      const issue = { operationId: randomUUID(), action: "issue", amountMinor: 10000, reason: "Synthetic wallet test promotion" };
      assert.equal((await customerWallet({})).statusCode, 401);
      assert.equal((await adjust(issue, customerCookies)).statusCode, 401);
      assert.equal((await adjust(issue)).statusCode, 201);
      assert.equal((await adjust(issue)).statusCode, 200);
      assert.equal((await adjust({ ...issue, amountMinor: 9999 })).statusCode, 409);
      assert.equal((await adjust({ ...issue, operationId: randomUUID(), action: "subtract", amountMinor: 10001 })).statusCode, 409);
      assert.equal((await customerWallet(secondCookies)).json().balanceMinor, "0");
      assert.equal((await customerWallet()).json().balanceMinor, "10000");

      const redemption = { ...payload, idempotencyKey: randomUUID(), useStoreCredit: true, expectedStoreCreditMinor: 10000 };
      const spend = (purchase, cookies = customerCookies) => app.inject({
        method: "POST", url: "/checkout/orders", cookies, remoteAddress: "192.0.2.71", payload: purchase,
      });
      assert.equal((await spend(redemption, {})).statusCode, 409);
      const stalePrice=await spend({...redemption,idempotencyKey:randomUUID(),expectedSubtotalMinor:1});
      assert.equal(stalePrice.statusCode,409);
      assert.equal(stalePrice.json().error,"PRICE_CHANGED");
      const attempts = [redemption, { ...redemption, idempotencyKey: randomUUID() }];
      const outcomes = await Promise.all(attempts.map(purchase => spend(purchase)));
      assert.deepEqual(outcomes.map(result => result.statusCode).sort(), [201,409]);
      const winnerIndex = outcomes.findIndex(result => result.statusCode === 201);
      const confirmation = outcomes[winnerIndex].json().order;
      assert.equal(confirmation.storeCreditMinor, "10000");
      assert.equal(Number(confirmation.totalMinor), Number(confirmation.subtotalMinor) - 10000);
      const replay = await spend(attempts[winnerIndex]);
      assert.equal(replay.statusCode, 200);
      assert.equal(replay.json().order.orderNumber, confirmation.orderNumber);
      assert.equal(replay.json().order.storeCreditMinor, "10000");
      const memberHistory=await app.inject({url:"/account/orders",cookies:customerCookies,remoteAddress:"192.0.2.83"});
      assert.equal(memberHistory.statusCode,200);
      assert.ok(memberHistory.json().orders.some(item=>item.order_number===confirmation.orderNumber));
      const invoicePath="/account/orders/"+confirmation.orderNumber+"/invoice";
      const documentRequest=(url,cookies)=>app.inject({url,cookies,remoteAddress:"192.0.2.83"});
      assert.equal((await documentRequest(invoicePath,{})).statusCode,401);
      assert.equal((await documentRequest(invoicePath,secondCookies)).statusCode,404);
      const invoice=await documentRequest(invoicePath,customerCookies);
      assert.equal(invoice.statusCode,200,invoice.body);
      assert.match(invoice.headers["content-disposition"],/attachment.*invoice/);
      assert.ok(invoice.body.includes(confirmation.orderNumber));
      assert.match(invoice.body,/Store credit applied/);
      const slipPath="/admin/orders/"+confirmation.orderNumber+"/documents/packing-slip";
      assert.equal((await documentRequest(slipPath,customerCookies)).statusCode,401);
      const slip=await documentRequest(slipPath,adminCookies);
      assert.equal(slip.statusCode,200,slip.body);
      assert.match(slip.body,/Packing slip/);
      assert.ok(!slip.body.includes("Store credit applied"));
      const readOrder = (path, cookies) => app.inject({ url: path + confirmation.orderNumber, cookies, remoteAddress: "192.0.2.70" });
      const accountOrder = (await readOrder("/account/orders/", customerCookies)).json().order;
      assert.equal(accountOrder.store_credit_minor, "10000");
      const ownerOrder = (await readOrder("/admin/orders/", adminCookies)).json();
      assert.equal(ownerOrder.payments[0].amount_minor, confirmation.totalMinor);
      assert.equal((await customerWallet()).json().balanceMinor, "0");
      const cancel = () => app.inject({
        method:"PATCH",url:"/admin/orders/"+confirmation.orderNumber+"/status",cookies:adminCookies,
        remoteAddress:"192.0.2.70",payload:{status:"cancelled",reason:"Synthetic credit reversal"},
      });
      assert.equal((await cancel()).statusCode, 200);
      assert.equal((await cancel()).statusCode, 409);
      const wallet = (await customerWallet()).json();
      assert.equal(wallet.balanceMinor, "10000");
      assert.deepEqual(wallet.entries.map(entry => entry.kind), ["reversed","redeemed","issued"]);
      const ownerWallet = await app.inject({url: adminWalletPath, cookies: adminCookies, remoteAddress:"192.0.2.70"});
      assert.deepEqual(ownerWallet.json(), wallet);
      const audit = await db.query("SELECT action FROM admin_audit_logs WHERE entity_id=$1 AND action='store_credit.issue'", [customerId]);
      assert.equal(audit.rowCount, 1);

      const settings = (await circleSettings("GET", adminCookies)).json();
      assert.equal(settings.refundRewardEnabled, false);
      assert.equal(settings.refundRewardBasisPoints, 500);
      const enabledSettlement = await circleSettings("PATCH", adminCookies, {
        ...settings, refundToCredit: true, refundRewardEnabled: true,
      });
      assert.equal(enabledSettlement.statusCode, 200, enabledSettlement.body);
      const refundOptions = async () => (await app.inject({url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.72"})).json();
      assert.equal((await refundOptions()).refundRewardBasisPoints,500);
      const creditRefund = { ...refund, requestId: randomUUID(), refundMethod:"circle_credit" };
      const creditRequest = await app.inject({method:"POST",url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.72",payload:creditRefund});
      assert.equal(creditRequest.statusCode, 201, creditRequest.body);
      const changedReward = await circleSettings("PATCH", adminCookies, {
        ...enabledSettlement.json(), refundRewardEnabled: false, refundRewardBasisPoints: 1000,
      });
      assert.equal(changedReward.statusCode, 200, changedReward.body);
      assert.equal((await refundOptions()).refundRewardBasisPoints,0);
      const acceptedRate = await db.query("SELECT refund_reward_basis_points FROM order_return_requests WHERE id=$1", [creditRefund.requestId]);
      assert.equal(acceptedRate.rows[0].refund_reward_basis_points, 500);
      for (const action of ["approve","receive","inspect_pass","authorize_refund"]) {
        const result = await operate(creditRefund.requestId, action);
        assert.equal(result.statusCode, 200, result.body);
      }
      const settle = () => app.inject({
        method:"PATCH",url:"/admin/returns/"+creditRefund.requestId,cookies:adminCookies,remoteAddress:"192.0.2.72",
        payload:{action:"complete",note:"Synthetic customer selected credit"},
      });
      assert.equal((await app.inject({method:"PUT",url:"/account/returns/"+creditRefund.requestId+"/bank-details",
        cookies:customerCookies,payload:bankData})).statusCode,404);
      const settled = await Promise.all([settle(), settle()]);
      assert.deepEqual(settled.map(result => result.statusCode).sort(), [200,409], settled.map(result => result.body).join("\n"));
      const refundMinor = creditRequest.json().creditMinor;
      const afterRefund = (await customerWallet()).json();
      const bonus = (BigInt(refundMinor) * 500n + 5000n) / 10000n;
      assert.equal(afterRefund.balanceMinor, (10000n + BigInt(refundMinor) + bonus).toString());
      assert.deepEqual(afterRefund.entries.slice(0,2).map(entry => [entry.source,entry.deltaMinor]),
        [["promotion",bonus.toString()],["refund",refundMinor]]);
      const afterStatement = await app.inject({url:period,cookies:adminCookies,remoteAddress:"192.0.2.70"});
      assert.equal(afterStatement.json().summary.return_credit, refundMinor);
      assert.equal(afterStatement.json().summary.refund_rewards, bonus.toString());
      assert.equal(afterStatement.json().summary.outstanding_credit_liability, afterRefund.balanceMinor);
      assert.equal(afterStatement.json().summary.refunded, statement.json().summary.refunded);

      const topUp = await adjust({ ...issue, operationId:randomUUID(), amountMinor:Number(confirmation.subtotalMinor) });
      assert.equal(topUp.statusCode, 201, topUp.body);
      const fundedBalance = (await customerWallet()).json().balanceMinor;
      const covered = await spend({
        ...redemption, idempotencyKey:randomUUID(), paymentMethod:"bank_transfer",
        expectedStoreCreditMinor:Number(confirmation.subtotalMinor),
      });
      assert.equal(covered.statusCode, 201, covered.body);
      assert.equal(covered.json().order.totalMinor, "0");
      assert.equal(covered.json().payment.bankInstructionsAvailable, false);
      const coveredNumber = covered.json().order.orderNumber;
      for (const status of ["processing", "shipped", "delivered"]) {
        if(status==="shipped")await pack(app,adminCookies,coveredNumber);
        const result = await app.inject({method:"PATCH",url:"/admin/orders/"+coveredNumber+"/status",
          cookies:adminCookies,remoteAddress:"192.0.2.73",payload:{status,reason:"Synthetic fully credited order"}});
        assert.equal(result.statusCode, 200, result.body);
      }
      const eligibleCovered = (await app.inject({url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.73"}))
        .json().orders.find(item => item.order_number === coveredNumber);
      const restoreRequest = { ...refund, requestId:randomUUID(), orderId:eligibleCovered.id,
        items:[{ id:eligibleCovered.items[0].id, quantity:1, photos:[pair] }] };
      const filedRestoration = await app.inject({method:"POST",url:"/account/returns",cookies:customerCookies,
        remoteAddress:"192.0.2.73",payload:restoreRequest});
      assert.equal(filedRestoration.statusCode, 201, filedRestoration.body);
      assert.equal(filedRestoration.json().creditMinor, "0");
      for (const action of ["approve", "receive", "inspect_pass", "complete"]) {
        const result = await operate(restoreRequest.requestId, action);
        assert.equal(result.statusCode, 200, result.body);
      }
      const restored = (await customerWallet()).json();
      assert.equal(restored.balanceMinor, fundedBalance);
      assert.equal(restored.entries[0].kind, "reversed");
      assert.equal(restored.entries[0].deltaMinor, confirmation.subtotalMinor);
      assert.equal((await operate(restoreRequest.requestId, "complete")).statusCode, 409);

      const mixedPolicy = await circleSettings("PATCH", adminCookies, {
        ...changedReward.json(), refundRewardEnabled:true, refundRewardBasisPoints:500,
      });
      assert.equal(mixedPolicy.statusCode, 200, mixedPolicy.body);
      const trimWallet = await adjust({ ...issue, operationId:randomUUID(), action:"subtract",
        amountMinor:Number(restored.balanceMinor)-101 });
      assert.equal(trimWallet.statusCode, 201, trimWallet.body);
      const mixedRefundPurchase = await spend({ ...redemption, idempotencyKey:randomUUID(), paymentMethod:"cod",
        expectedStoreCreditMinor:101 });
      assert.equal(mixedRefundPurchase.statusCode, 201, mixedRefundPurchase.body);
      const mixedNumber = mixedRefundPurchase.json().order.orderNumber;
      for (const status of ["processing", "shipped", "delivered"]) {
        if(status==="shipped")await pack(app,adminCookies,mixedNumber);
        const result = await app.inject({method:"PATCH",url:"/admin/orders/"+mixedNumber+"/status",
          cookies:adminCookies,remoteAddress:"192.0.2.74",payload:{status,reason:"Synthetic mixedRefundPurchase payment order"}});
        assert.equal(result.statusCode, 200, result.body);
      }
      const mixedOrder = (await app.inject({url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.74"}))
        .json().orders.find(item => item.order_number === mixedNumber);
      const mixedClaim = { ...restoreRequest, orderId:mixedOrder.id, requestId:randomUUID(),
        refundMethod:"circle_credit", items:[{ id:mixedOrder.items[0].id, quantity:1, photos:[pair] }] };
      const mixedFiled = await app.inject({method:"POST",url:"/account/returns",cookies:customerCookies,
        remoteAddress:"192.0.2.74",payload:mixedClaim});
      assert.equal(mixedFiled.statusCode, 201, mixedFiled.body);
      const monetaryMinor = BigInt(mixedRefundPurchase.json().order.totalMinor);
      assert.equal(mixedFiled.json().creditMinor, monetaryMinor.toString());
      assert.notEqual(monetaryMinor*500n%10000n, 0n);
      for (const action of ["approve", "receive", "inspect_pass", "authorize_refund", "complete"]) {
        const result = await operate(mixedClaim.requestId, action);
        assert.equal(result.statusCode, 200, result.body);
      }
      const mixedEntries = await db.query("SELECT source, delta_minor FROM store_credit_entries WHERE return_id=$1 ORDER BY source", [mixedClaim.requestId]);
      assert.deepEqual(mixedEntries.rows, [
        {source:"checkout",delta_minor:"101"},
        {source:"promotion",delta_minor:((monetaryMinor+10n)/20n).toString()},
        {source:"refund",delta_minor:monetaryMinor.toString()},
      ]);

      // Use an odd discount and wallet amount so the final claim must absorb rounding remainders.
      const discountCode = "WA-REFUND-SPLIT";
      await db.query(`INSERT INTO preview_discounts (code,kind,amount,minimum,starts,ends,max_uses,enabled)
        VALUES ($1,'fixed',117,0,'2000-01-01','2099-12-31',1,true)`, [discountCode]);
      const walletBeforeOrder = BigInt((await customerWallet()).json().balanceMinor);
      const items = originalVariants.map(({id}) => ({variantId:id,quantity:2}));
      const splitPurchase = await spend({...redemption,idempotencyKey:randomUUID(),paymentMethod:"cod",
        items,discountCode,expectedDiscountMinor:117,expectedStoreCreditMinor:Number(walletBeforeOrder)});
      assert.equal(splitPurchase.statusCode,201,splitPurchase.body);
      const splitNumber = splitPurchase.json().order.orderNumber;
      for (const status of ["processing","shipped","delivered"]) {
        if(status==="shipped")await pack(app,adminCookies,splitNumber);
        const result = await app.inject({method:"PATCH",url:"/admin/orders/"+splitNumber+"/status",
          cookies:adminCookies,remoteAddress:"192.0.2.76",payload:{status,reason:"Synthetic partial refund order"}});
        assert.equal(result.statusCode,200,result.body);
      }
      const splitCustomerReturns = () => app.inject({url:"/account/returns",cookies:customerCookies,remoteAddress:"192.0.2.76"});
      const splitOrder = (await splitCustomerReturns()).json().orders.find(order=>order.order_number===splitNumber);
      assert.equal(splitOrder.items.length,2);
      const [firstLine,secondLine] = splitOrder.items;
      const checkoutCredit = walletBeforeOrder;
      const paidMinor = BigInt(splitPurchase.json().order.totalMinor);
      const stockSnapshot = async () => (await db.query(
        "SELECT id,stock_on_hand FROM product_variants WHERE id=ANY($1::uuid[]) ORDER BY id",
        [originalVariants.map(({id})=>id)],
      )).rows;
      const summary = async () => (await app.inject({url:period,cookies:adminCookies,remoteAddress:"192.0.2.76"})).json().summary;
      const initialSummary = await summary();
      const initialStock = await stockSnapshot();
      const lineVariant = Object.fromEntries((await db.query(
        "SELECT id,variant_id FROM order_items WHERE order_id=$1",[splitOrder.id],
      )).rows.map(row=>[row.id,row.variant_id]));
      const accumulatedStock = new Map();
      let principal = 0n, restoredCredit = 0n, rewards = 0n;
      for (const selection of [[[firstLine,1],[secondLine,2]],[[firstLine,1]]]) {
        const claim = {...mixedClaim,requestId:randomUUID(),orderId:splitOrder.id,
          items:selection.map(([line,quantity])=>({id:line.id,quantity,photos:Array(quantity).fill(pair)}))};
        const submitClaim = payload => app.inject({method:"POST",url:"/account/returns",
          cookies:customerCookies,remoteAddress:"192.0.2.76",payload});
        const filed = await submitClaim(claim);
        assert.equal(filed.statusCode,201,filed.body);
        assert.equal((await submitClaim({...claim,requestId:randomUUID(),
          items:[{id:secondLine.id,quantity:1,photos:[pair]}]})).statusCode,409);
        for (const action of ["approve","receive"]) {
          const result = await operate(claim.requestId,action);
          assert.equal(result.statusCode,200,result.body);
        }
        const grade=units=>app.inject({method:"PATCH",url:"/admin/returns/"+claim.requestId,cookies:adminCookies,
          remoteAddress:"192.0.2.194",payload:{action:"inspect_pass",restock:true,note:"Mixed condition",
            damage:[{line:secondLine.id,units}]}});
        const mixed=selection.length===2;
        if(mixed)assert.equal((await grade(3)).statusCode,409);
        const inspect = () => mixed?grade(1):operate(claim.requestId,"inspect_pass",undefined,adminCookies,true);
        assert.deepEqual((await Promise.all([inspect(),inspect()])).map(r=>r.statusCode).sort(),[200,409]);
        for (const [line,quantity] of selection) {
          const id=lineVariant[line.id];
          accumulatedStock.set(id,(accumulatedStock.get(id)||0)+quantity-(line.id===secondLine.id?1:0));
        }
        const expectedStock=initialStock.map(row=>({...row,stock_on_hand:row.stock_on_hand+(accumulatedStock.get(row.id)||0)}));
        assert.deepEqual(await stockSnapshot(),expectedStock);
        const authorized = await operate(claim.requestId,"authorize_refund");
        assert.equal(authorized.statusCode,200,authorized.body);
        const complete=()=>operate(claim.requestId,"complete");
        assert.deepEqual((await Promise.all([complete(),complete()])).map(r=>r.statusCode).sort(),[200,409]);
        assert.deepEqual(await stockSnapshot(),expectedStock);
        const entries = Object.fromEntries((await db.query(
          "SELECT source,delta_minor FROM store_credit_entries WHERE return_id=$1",[claim.requestId],
        )).rows.map(row=>[row.source,BigInt(row.delta_minor)]));
        const cash=BigInt(filed.json().creditMinor);
        assert.equal(entries.refund,cash);
        assert.equal(entries.promotion,(cash+10n)/20n);
        principal+=entries.refund;
        restoredCredit+=entries.checkout;
        rewards+=entries.promotion;
        assert.ok(principal<=paidMinor);
        assert.ok(restoredCredit<=checkoutCredit);
        assert.equal(BigInt((await customerWallet()).json().balanceMinor),principal+restoredCredit+rewards);
        const finance=await summary();
        assert.equal(BigInt(finance.return_credit)-BigInt(initialSummary.return_credit),principal);
        assert.equal(BigInt(finance.refund_rewards)-BigInt(initialSummary.refund_rewards),rewards);
        assert.equal(BigInt(finance.outstanding_credit_liability)-BigInt(initialSummary.outstanding_credit_liability),principal+restoredCredit+rewards);
        assert.equal(finance.refunded,initialSummary.refunded);
      }
      assert.equal(principal,paidMinor);
      assert.equal(restoredCredit,checkoutCredit);
      assert.equal((await splitCustomerReturns()).json().orders.some(order=>order.id===splitOrder.id),false);
      // Claim every unit just inside the seven-day window. Declining releases
      // eligibility, while retries and parallel submissions must credit only once.
      {
        const remoteAddress="192.0.2.119";
        const send=(method,url,cookies,payload)=>app.inject({method,url,cookies,payload,remoteAddress});
        const purchase=await send("POST","/checkout/orders",customerCookies,{
          ...payload,idempotencyKey:randomUUID(),items:[{variantId:products[2].variants[1].id,quantity:2}],
        });
        assert.equal(purchase.statusCode,201);
        const number=purchase.json().order.orderNumber;
        for(const status of ["processing","shipped","delivered"]){
          if(status==="shipped")await pack(app,adminCookies,number);
          assert.equal((await send("PATCH","/admin/orders/"+number+"/status",adminCookies,
            {status,reason:"Synthetic full exchange"})).statusCode,200);
        }
        await db.query("UPDATE orders SET delivered_at=now()-interval '6 days 23 hours' WHERE order_number=$1",[number]);
        const view=async cookies=>(await send("GET","/account/returns",cookies)).json();
        const eligible=async()=> (await view(customerCookies)).orders.find(o=>o.order_number===number);
        const order=await eligible();
        const line=order.items[0];
        assert.equal(line.remainingQuantity,2);
        const full={...refund,orderId:order.id,requestId:randomUUID(),refundMethod:"money",
          items:[{id:line.id,quantity:2,photos:[pair,pair]}]};
        const file=(data,cookies=customerCookies)=>send("POST","/account/returns",cookies,data);
        assert.equal((await file(full,secondCookies)).statusCode,409);
        assert.equal((await file(full)).statusCode,201);
        assert.equal((await view(secondCookies)).requests.some(r=>r.id===full.requestId),false);
        assert.equal(await eligible(),undefined);
        const review=(id,action)=>send("PATCH","/admin/returns/"+id,adminCookies,
          {action,note:"Synthetic full exchange",shippingMinor:action==="approve"?0:undefined});
        assert.equal((await review(full.requestId,"decline")).statusCode,200);
        assert.equal((await review(full.requestId,"approve")).statusCode,409);
        assert.equal((await eligible()).items[0].remainingMinor,line.remainingMinor);
        const exchange={...full,requestId:randomUUID(),kind:"exchange",refundMethod:undefined,
          replacement:[{id:products[2].variants[2].id,quantity:2}]};
        const results=await Promise.all([file(exchange),file(exchange)]);
        assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,201]);
        for(const response of results)assert.equal(response.json().creditMinor,line.remainingMinor);
        assert.equal((await file({...exchange,requestId:randomUUID()})).statusCode,409);
        for(const action of ["approve","receive","inspect_pass"]){
          assert.equal((await review(exchange.requestId,action)).statusCode,200,action);
        }
        assert.equal((await review(exchange.requestId,"complete")).statusCode,409);
        const replacement=(await view(customerCookies)).requests.find(r=>r.id===exchange.requestId);
        for(const status of ["processing","shipped","delivered"]){
          if(status==="shipped")await pack(app,adminCookies,replacement.replacement_order_number);
          assert.equal((await send("PATCH","/admin/orders/"+replacement.replacement_order_number+"/status",adminCookies,
            {status,reason:"Synthetic full replacement delivery"})).statusCode,200);
        }
        assert.equal((await review(exchange.requestId,"complete")).statusCode,200);
        assert.equal((await review(exchange.requestId,"complete")).statusCode,409);
        const records=(await view(customerCookies)).requests.filter(r=>r.order_number===number);
        assert.deepEqual(records.map(r=>r.status).sort(),["completed","declined"]);
        assert.equal(records.filter(r=>r.replacement_order_number).length,1);
        assert.equal(await eligible(),undefined);

        const second=await send("POST","/checkout/orders",customerCookies,{
          ...payload,idempotencyKey:randomUUID(),items:[{variantId:products[2].variants[1].id,quantity:2}],
        });
        assert.equal(second.statusCode,201);
        const refundNumber=second.json().order.orderNumber;
        for(const status of ["processing","shipped","delivered"]){
          if(status==="shipped")await pack(app,adminCookies,refundNumber);
          assert.equal((await send("PATCH","/admin/orders/"+refundNumber+"/status",adminCookies,
            {status,reason:"Synthetic full refund"})).statusCode,200);
        }
        const delivered=(await view(customerCookies)).orders.find(o=>o.order_number===refundNumber);
        const monetary={...full,requestId:randomUUID(),orderId:delivered.id,items:[{...full.items[0],id:delivered.items[0].id}]};
        await db.query("UPDATE orders SET delivered_at=now()-interval '7 days 1 minute' WHERE id=$1",[delivered.id]);
        assert.equal((await file(monetary)).statusCode,409);
        await db.query("UPDATE orders SET delivered_at=now()-interval '6 days 23 hours 59 minutes' WHERE id=$1",[delivered.id]);
        const submitted=await file(monetary);
        assert.equal(submitted.statusCode,201);
        assert.equal(submitted.json().creditMinor,delivered.items[0].remainingMinor);
        for(const action of ["approve","receive","inspect_pass","authorize_refund"]){
          assert.equal((await review(monetary.requestId,action)).statusCode,200,action);
        }
        const bank="/returns/"+monetary.requestId+"/bank-details";
        assert.equal((await send("PUT","/account"+bank,customerCookies,bankData)).statusCode,200);
        const confirmed=await send("POST","/admin"+bank,adminCookies);
        assert.equal(confirmed.statusCode,200);
        const settle=()=>send("PATCH","/admin/returns/"+monetary.requestId,adminCookies,
          {action:"complete",note:"Synthetic settlement",bankRevision:confirmed.json().revision});
        const before=BigInt((await summary()).refunded);
        assert.equal((await settle()).statusCode,200);
        assert.equal((await settle()).statusCode,409);
        assert.equal(BigInt((await summary()).refunded)-before,BigInt(delivered.items[0].remainingMinor));
        const done=(await view(customerCookies)).requests.find(r=>r.id===monetary.requestId);
        assert.equal(done.status,"completed");
        assert.equal(done.refund_minor,submitted.json().creditMinor);
        const reset=await send("POST","/auth/password/request-reset-code",{},{email:fixture.email});
        assert.equal(reset.statusCode,503);
        assert.equal(reset.json().error,"EMAIL_DELIVERY_UNAVAILABLE");
      }
      const finalReport=await dashboard();
      assert.ok(finalReport.leaders.length>0&&finalReport.leaders.length<=5);
      assert.ok(finalReport.leaders.every(row=>row.units>0));
      assert.ok(Number(finalReport.revenue.paidMinor)>0);
      const remoteAddress = "192.0.2.115";
      for (const [prefix,cookies] of [["auth",customerCookies],["admin",adminCookies]]) {
        const logout = {method:"POST",url:"/"+prefix+"/logout",cookies,remoteAddress};
        assert.equal((await app.inject({...logout,headers:{origin:"https://other.invalid"}})).statusCode,403);
        const me = {url:"/"+prefix+"/me",cookies,remoteAddress};
        assert.equal((await app.inject(me)).statusCode,200);
        assert.ok((await app.inject(logout)).statusCode < 300);
        assert.equal((await app.inject(me)).statusCode,401);
      }


    }
  } finally {
    await app.close();
    await db.end();
    if (setup) {
      await setup.query('DROP SCHEMA "' + schema + '" CASCADE');
      await setup.end();
    }
  }
});
