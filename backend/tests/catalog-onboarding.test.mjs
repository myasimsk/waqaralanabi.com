import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import pg from "pg";
import sharp from "sharp";

test("Synthetic catalogue onboarding preserves draft privacy, scoped photographs and checkout prices", {skip:!process.env.TEST_DATABASE_URL},async()=>{
  const target=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(["localhost","127.0.0.1"].includes(target.hostname));
  const setup=new pg.Pool({connectionString:target.href});
  const schema="onboarding_"+randomUUID().replaceAll("-","");
  target.searchParams.set("options","-c search_path="+schema+",public");
  Object.assign(process.env,{DATABASE_URL:target.href,DATABASE_SSL:"false",NODE_ENV:"test",LOG_LEVEL:"error",
    PREVIEW_CHECKOUT_ENABLED:"true",COMMERCE_LAUNCH_READY:"false",STOREFRONT_ORIGIN:"https://waqar-al-anabi-preview.pages.dev"});
  const {buildApp}=await import("../src/app.ts");
  const {db}=await import("../src/db/pool.ts");
  const {initializePreviewDatabase,initializePreviewAdmin}=await import("../src/db/initialize-preview.ts");
  const app=await buildApp();
  try{
    await setup.query("CREATE SCHEMA "+schema);
    await initializePreviewDatabase();
    const password=randomUUID();
    process.env.PREVIEW_ADMIN_PASSWORD=password;await initializePreviewAdmin();delete process.env.PREVIEW_ADMIN_PASSWORD;
    const call=async(method,url,status,payload,cookies,headers)=>{
      const response=await app.inject({method,url,payload,cookies,headers});
      assert.equal(response.statusCode,status,method+" "+url);
      return response;
    };
    const login=await call("POST","/admin/login",200,{email:"admin@example.test",password});
    const cookies=Object.fromEntries(login.cookies.map(c=>[c.name,c.value]));
    const slug="test-master-onboarding",root="/admin/inventory/products";
    // Pixel-only documents, not apparel photography or production catalogue assets.
    const png=async background=>(await sharp({create:{width:24,height:24,channels:3,background}}).png().toBuffer()).toString("base64");
    const burgundy=await png("#5c1930"),cream=await png("#f6e6cf");
    const variants=["Burgundy","Cream"].flatMap(colour=>["S","M"].map(size=>({
      sku:"TEST-MASTER-"+colour.toUpperCase()+"-"+size,colour,size,stockOnHand:colour==="Cream"&&size==="S"?0:3,priceMinor:720000,costMinor:210000
    })));
    const photo=(colour,alt,data,size)=>({colour,alt,data,size,mime:"image/png"});
    const product={name:"TEST Master onboarding",slug,category:"Unisex",description:"Synthetic catalogue verification only",priceMinor:700000,isActive:false,
      specifications:{fabric:"Synthetic fixture",gsm:240,fit:"Synthetic fit",care:"Synthetic care",sizeGuide:"S 100, M 106"},
      variants,photos:[photo("Burgundy","TEST burgundy front",burgundy),photo("Burgundy","TEST burgundy back",burgundy,"M"),photo("Cream","TEST cream front",cream),photo("Cream","TEST cream back",cream)]};
    const created=(await call("POST",root,201,product,cookies)).json().product;
    assert.equal(created.variant_count,4);assert.equal(created.photo_count,4);
    await call("POST",root,409,product,cookies);
    await call("GET","/catalog/"+slug,404);
    const rows=(await call("GET","/admin/inventory",200,undefined,cookies)).json().inventory.filter(x=>x.product_id===created.id);
    assert.equal(rows.length,4);assert.ok(rows.every(r=>Number(r.cost_minor)===210000));
    const id=rows.find(r=>r.colour==="Burgundy"&&r.size==="M").variant_id;
    const photos=(await db.query("SELECT id,colour,variant_id,alt_text FROM catalog_photos WHERE product_id=$1 ORDER BY created_at",[created.id])).rows;
    assert.equal(photos[1].variant_id,id);
    const publicPhoto="/catalog/photos/"+photos[0].id,privatePhoto=root+"/"+created.id+"/photos/"+photos[0].id;
    await call("GET",publicPhoto,404);await call("GET",privatePhoto,401);
    await call("GET",privatePhoto,200,undefined,cookies);
    const path=root+"/"+created.id;
    // Complete four-colour-style photo capacity without a large multipart
    // initial request. Add additional colour/size details on the saved draft.
    const extra=photo("Cream","TEST extra detail",cream);
    for(let i=0;i<12;i++)await call("POST",path+"/photos",201,{...extra,alt:"TEST extra detail "+i},cookies);
    await call("POST",path+"/photos",409,extra,cookies);
    const fullGallery=(await db.query("SELECT id FROM catalog_photos WHERE product_id=$1 ORDER BY created_at,id",[created.id])).rows;
    assert.equal(fullGallery.length,16);
    await call("PATCH",path+"/photos",200,{ids:fullGallery.map(x=>x.id).reverse()},cookies);
    for(const extraPhoto of fullGallery.filter(x=>!photos.some(p=>p.id===x.id)))await call("DELETE",path+"/photos/"+extraPhoto.id,200,undefined,cookies);
    await call("PATCH",path+"/photos",200,{ids:photos.map(x=>x.id)},cookies);
    await call("PATCH",path+"/status",200,{isActive:true},cookies);
    const live=(await call("GET","/catalog/"+slug,200)).json().product;
    assert.equal(live.specifications.gsm,240);assert.equal(live.specifications.fabric,"Synthetic fixture");
    assert.equal(live.uploaded_photos.length,4);
    assert.equal(live.variants.find(v=>v.colour==="Cream"&&v.size==="S").available,false);
    const quote=(await call("POST","/checkout/quote",200,{region:"Punjab",code:"",items:[{variantId:id,quantity:1}]})).json();
    assert.equal(quote.shipping,0);
    const unavailable=live.variants.find(v=>v.colour==="Cream"&&v.size==="S");
    for(const items of [[{variantId:unavailable.id,quantity:1}],[{variantId:id,quantity:4}],[{variantId:id,quantity:1},{variantId:id,quantity:1}]]){
      await call("POST","/checkout/quote",409,{region:"Punjab",code:"",items});
    }
    assert.equal((await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1",[id])).rows[0].reserved_quantity,0);
    const card=await call("GET",publicPhoto+"?size=card",200);
    assert.match(card.headers["content-type"],/image\/webp/);
    await call("GET",publicPhoto+"?size=card",304,undefined,undefined,{"if-none-match":card.headers.etag});
    await call("PUT",privatePhoto,200,{mime:"image/png",data:cream,alt:"TEST replaced photo"},cookies);
    const replaced=await call("GET",publicPhoto+"?size=card",200,undefined,undefined,{"if-none-match":card.headers.etag});
    assert.notEqual(replaced.headers.etag,card.headers.etag);
    await call("PATCH",path+"/photos",200,{ids:photos.map(x=>x.id).reverse()},cookies);
    const reordered=(await call("GET","/catalog/"+slug,200)).json().product.uploaded_photos;
    assert.equal(reordered[0].id,photos.at(-1).id);
    await call("DELETE",path+"/photos/"+photos.at(-1).id,200,undefined,cookies);
    await call("GET","/catalog/photos/"+photos.at(-1).id,404);
    const orderInput={email:"onboarding@example.test",fullName:"Synthetic Customer",phone:"03000000000",addressLine1:"123 Test Street",city:"Test City",region:"Punjab",countryCode:"PK",paymentMethod:"cod",idempotencyKey:randomUUID(),items:[{variantId:id,quantity:1}]};
    const order=(await call("POST","/checkout/orders",201,orderInput)).json().order;
    assert.equal(order.totalMinor,"720000");assert.equal(order.shippingMinor,"0");
    assert.equal((await db.query("SELECT reserved_quantity FROM product_variants WHERE id=$1",[id])).rows[0].reserved_quantity,1);
    await call("POST","/checkout/quote",409,{region:"Punjab",code:"",items:[{variantId:id,quantity:3}]});
    await call("PATCH",path+"/status",200,{isActive:false},cookies);
    await call("GET","/catalog/"+slug,404);await call("GET",publicPhoto,404);
    await call("POST","/checkout/orders",409,{...orderInput,idempotencyKey:randomUUID()});
    assert.equal((await db.query("SELECT count(*)::int AS n FROM orders WHERE order_number=$1",[order.orderNumber])).rows[0].n,1);
  }finally{
    await app.close();await db.end();await setup.query("DROP SCHEMA "+schema+" CASCADE");await setup.end();
  }
});
