import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import pg from "pg";

test("order verification and password recovery use single-use codes and revoke all sessions",
  {skip:!process.env.TEST_DATABASE_URL},async()=>{
    const url=new URL(process.env.TEST_DATABASE_URL);
    assert.ok(["localhost","127.0.0.1"].includes(url.hostname));
    const pool=new pg.Pool({connectionString:url.href});
    const schema="circle_recovery_"+randomUUID().replaceAll("-","");
    await pool.query('CREATE SCHEMA "'+schema+'"');
    url.searchParams.set("options","-c search_path="+schema+",public");
    Object.assign(process.env,{NODE_ENV:"development",DATABASE_URL:url.href,DATABASE_SSL:"false",
      STOREFRONT_ORIGIN:"http://localhost:8080",PREVIEW_CHECKOUT_ENABLED:"false",
      COMMERCE_LAUNCH_READY:"false",LOG_LEVEL:"error"});
    const {buildApp}=await import("../src/app.ts");
    const {db}=await import("../src/db/pool.ts");
    const {initializePreviewDatabase}=await import("../src/db/initialize-preview.ts");
    const app=await buildApp();
    try{
      await initializePreviewDatabase();
      const email="circle@example.test",orderNumber="WAT-RECOVERY-TEST";
      await db.query(`INSERT INTO orders(order_number,guest_email,currency,subtotal_minor,total_minor,shipping_address_snapshot)
        VALUES ($1,$2,'PKR',650000,650000,'{}')`,[orderNumber,email]);
      // Keep simulator codes in this process. Never log them or modify verification records.
      let code;
      app.addHook("onRequest",async req=>{
        req.log.info=entry=>{if(entry?.verificationCode)code=entry.verificationCode;};
      });
      const post=(path,payload)=>app.inject({method:"POST",url:"/auth/"+path,payload});
      assert.equal((await post("register/request-code",{email,orderNumber})).statusCode,202);
      assert.match(code,/^\d{6}$/);
      const password=randomUUID();
      const registration={email,orderNumber,code,password,fullName:"Synthetic Member"};
      assert.equal((await post("register/complete",registration)).statusCode,201);
      assert.equal((await post("register/complete",registration)).statusCode,400);
      const session=async()=>{
        const login=await post("login",{email,password});
        assert.equal(login.statusCode,200);
        const [cookie]=login.cookies;
        assert.ok(cookie.httpOnly);
        return {url:"/account/profile",cookies:{[cookie.name]:cookie.value}};
      };
      const sessions=[await session(),await session()];
      for(const req of sessions)assert.equal((await app.inject(req)).statusCode,200);
      code=undefined;
      const unknown=await post("password/request-reset-code",{email:"other@example.test"});
      assert.equal(code,undefined);
      const known=await post("password/request-reset-code",{email});
      assert.equal(known.statusCode,202);
      assert.deepEqual(unknown.json(),known.json());
      assert.match(code,/^\d{6}$/);
      const reset={email,code,newPassword:randomUUID()};
      assert.equal((await post("password/complete-reset",reset)).statusCode,200);
      assert.equal((await post("password/complete-reset",reset)).statusCode,400);
      for(const req of sessions)assert.equal((await app.inject(req)).statusCode,401);
      assert.equal((await post("login",{email,password})).statusCode,401);
      assert.equal((await post("login",{email,password:reset.newPassword})).statusCode,200);
    }finally{
      await app.close();await db.end();
      await pool.query('DROP SCHEMA "'+schema+'" CASCADE');await pool.end();
    }
  });
