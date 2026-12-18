(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const API = window.WA_API_BASE || ((location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "http://127.0.0.1:4000" : "/api");
  let previewClaim=null;
  let previewEnabled=false;
  const state = { customer:null, active:"profile", orders:[], addresses:[], loyalty:null, busy:false };
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = (minor, currency="PKR") => {
    try { return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(Number(minor||0)/100); }
    catch { return currency+" "+(Number(minor||0)/100).toFixed(2); }
  };
  const date = value => value ? new Date(value).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}) : "—";
  // A closed panel or changed identity must never accept an older response.
  let generation=0;
  function clearView(){
    generation++;
    Object.assign(state,{customer:null,orders:[],orderOffset:0,orderTotal:0,addresses:[],loyalty:null,busy:false});
    tabs.hidden=true;
    $("#waSignOut",root).hidden=true;
    $("#waAccountTitle",root).textContent="WA Circle";
    $("#waAccountNotice",root).textContent="Member access";
    content.replaceChildren();
    panel.scrollTop=0;
  }
  async function api(path, options={}) {
    const started=generation;
    const headers = new Headers(options.headers);
    if(options.body != null && !headers.has("Content-Type"))headers.set("Content-Type","application/json");
    let response;
    try{
      response=await fetch(API+path,{credentials:"include",...options,headers});
    }catch{
      throw new Error("Connection interrupted. Reopen WA Circle to check your latest changes.");
    }
    const body = await response.json().catch(()=>({}));
    if(started!==generation)throw new Error("Account view closed.");
    if(response.status===401&&state.customer&&path.startsWith("/account/")){
      previewClaim=null;
      state.active="profile";
      authScreen("login","Your session has expired. Please sign in again.");
    }
    if(response.status===429){
      const seconds=Number(response.headers.get("Retry-After"));
      const wait=seconds>0&&seconds<=3600?Math.ceil(seconds/60):null;
      const message=wait?"Try again in "+wait+(wait===1?" minute.":" minutes."):"Please wait a few minutes before trying again.";
      throw Object.assign(new Error("Too many requests. "+message),{status:429});
    }
    if (!response.ok) { const error=new Error(body.message||body.error||"We couldn't complete that request."); error.status=response.status; throw error; }
    return body;
  }
  const root=document.createElement("div");
  root.id="waAccountRoot";
  root.innerHTML='<div class="wa-account-backdrop" data-account-close></div><section class="wa-account-panel" role="dialog" aria-modal="true" aria-labelledby="waAccountTitle" aria-hidden="true"><header class="wa-account-head"><div class="circle-identity"><img src="logo-white.svg" alt="" width="44" height="41"><div><p class="eyebrow">WAQAR AL ANABI</p><h2 id="waAccountTitle">WA Circle</h2></div></div><div class="wa-account-head-actions"><button type="button" class="wa-account-signout" id="waSignOut" hidden>Sign out</button><button type="button" class="wa-account-close" aria-label="Close account" data-account-close>×</button></div></header><div class="wa-account-preview" id="waAccountNotice">YOUR WA ACCOUNT · SECURE CUSTOMER ACCESS</div><div class="wa-account-layout"><nav class="wa-account-tabs" id="waAccountTabs" aria-label="Account sections" hidden><button type="button" data-tab="profile">Profile</button><button type="button" data-tab="orders">Orders</button><button type="button" data-tab="addresses">Addresses</button><button type="button" data-tab="loyalty">Membership</button><button type="button" data-tab="returns" hidden>Returns &amp; exchanges</button><button type="button" data-tab="support" hidden>Client Services</button><button type="button" data-tab="wishlist" hidden>Wishlist</button><button type="button" data-tab="updates" hidden>Updates</button></nav><div class="wa-account-content" id="waAccountContent" aria-live="polite"></div></div></section>';
  document.body.appendChild(root);
  root.inert=true;
  let accountOpener=null;
  const panel=$(".wa-account-panel",root), content=$("#waAccountContent",root), tabs=$("#waAccountTabs",root);
  function feedback(message,kind="") { const el=$("#waAccountFeedback",content); if(el){el.textContent=message;el.className="wa-account-feedback"+(kind?" "+kind:"");} }
  let checkoutCustomer = null;
  function syncCheckoutCustomer(customer) {
    const identity = customer?.email?.trim().toLowerCase() ?? null;
    if (identity === checkoutCustomer) return;
    checkoutCustomer = identity;
    window.dispatchEvent(new Event("wa:checkout-identity-changed"));
  }
  function authScreen(mode="login",message="") {
    syncCheckoutCustomer(null);
    clearView();
    if(mode!=="verify")delete state.registration;
    const login=mode==="login";
    const register=mode==="register";
    const verify=mode==="verify";
    const reset=mode==="reset";
    let body="";
    if(mode==="preview" && previewClaim){
      body='<p class="eyebrow">PREVIEW ACCOUNT</p><h3>Create your account.</h3><p class="wa-account-muted">Register with your completed test order. Use a synthetic account name and a password dedicated to this preview.</p><form id="waPreviewRegisterForm" class="wa-account-form"><label>Test order email<input type="email" disabled value="'+safe(previewClaim.email)+'"></label><label>Full name<input name="fullName" maxlength="120" required></label><label>Create password<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button class="wa-account-primary" type="submit">Create preview account ↗</button></form><div class="wa-account-auth-links"><button type="button" data-auth="login">Back to sign in</button></div>';
    }
    if(login) body='<p class="eyebrow">WELCOME BACK</p><h3>Sign in.</h3><p class="wa-account-muted">Access your orders, personal details and saved delivery addresses.</p><form id="waLoginForm" class="wa-account-form"><label>Email address<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="wa-account-primary" type="submit">Sign in ↗</button></form><div class="wa-account-auth-links"><button type="button" data-auth="register">Create an account after your first order</button><button type="button" data-auth="reset">Forgot password?</button></div>';
    if(register) body='<p class="eyebrow">FIRST ORDER, THEN YOUR WA ACCOUNT</p><h3>Create your account.</h3><p class="wa-account-muted">Use the order number and email address from your first purchase. We will verify that you own the email before creating your account.</p><form id="waRegisterForm" class="wa-account-form"><label>Order number<input name="orderNumber" autocomplete="off" placeholder="Your order number" required></label><label>Order email address<input name="email" type="email" autocomplete="email" placeholder="Email used at checkout" required></label><button class="wa-account-primary" type="submit">Send verification code ↗</button></form><div class="wa-account-auth-links"><button type="button" data-auth="login">Already have an account? Sign in</button></div>';
    if(verify) body='<p class="eyebrow">EMAIL VERIFICATION</p><h3>Check your inbox.</h3><p class="wa-account-muted">Enter the six-digit code sent to your order email, then choose your account name and password.</p><form id="waVerifyForm" class="wa-account-form"><label>Verification code<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><label>Full name<input name="fullName" autocomplete="name" required></label><label>Create password<input name="password" type="password" minlength="12" autocomplete="new-password" required><small>Use at least 12 characters.</small></label><button class="wa-account-primary" type="submit">Create account ↗</button></form><div class="wa-account-auth-links"><button type="button" data-auth="register">Back to order details</button></div>';
    if(reset) body='<p class="eyebrow">ACCOUNT RECOVERY</p><h3>Reset password.</h3><p class="wa-account-muted">Request a verification code using your account email, then choose a new password.</p><form id="waResetRequestForm" class="wa-account-form"><label>Email address<input name="email" type="email" autocomplete="email" required></label><button class="wa-account-primary" type="submit">Send reset code ↗</button></form><form id="waResetCompleteForm" hidden class="wa-account-form wa-account-reset-complete"><label>Six-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><label>New password · 12 characters minimum<input name="newPassword" type="password" minlength="12" autocomplete="new-password" required></label><button class="wa-account-primary" type="submit">Update password ↗</button></form><div class="wa-account-auth-links"><button type="button" data-auth="login">Back to sign in</button></div>';
    if(previewEnabled && login){
      body=body.replace('<button type="button" data-auth="register">Create an account after your first order</button><button type="button" data-auth="reset">Forgot password?</button>',previewClaim?'<button type="button" data-auth="preview">Create an account from your test order</button>':'<p class="wa-account-muted">Place a test order to create a preview account. Use a unique example.test email for each new account.</p>');
    }
    if(previewEnabled&&login){
      body+='<details class="circle-recovery"><summary>Forgot password?</summary><p>Reset emails are unavailable on this test site. Use a new example.test address with your next test order to create a separate preview account.</p></details>';
    }
    content.innerHTML=body+'<p class="wa-account-feedback" id="waAccountFeedback" role="status">'+safe(message)+'</p><p class="wa-account-security">Your account details are securely stored with WA. Never share your password or verification code.</p>';
    content.querySelectorAll("[data-auth]").forEach(button=>button.addEventListener("click",()=>authScreen(button.dataset.auth)));
    const previewForm=$("#waPreviewRegisterForm",content);
    if(previewForm)previewForm.addEventListener("submit",async event=>{
      event.preventDefault();
      const fields=new FormData(previewForm), claim=previewClaim;
      await run(async()=>{
        const password=fields.get("password");
        await api("/auth/register/preview",{method:"POST",body:JSON.stringify({...claim,fullName:fields.get("fullName"),password})});
        previewClaim=null;
        state.active="orders";
        await signIn(claim.email,password,true);
      });
    });
    const loginForm=$("#waLoginForm",content);
    if(loginForm)loginForm.addEventListener("submit",event=>{
      event.preventDefault();
      const fields=new FormData(loginForm);
      void run(()=>signIn(fields.get("email"),fields.get("password")));
    });
    const registerForm=$("#waRegisterForm",content);
    if(registerForm) registerForm.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(registerForm);await run(async()=>{await api("/auth/register/request-code",{method:"POST",body:JSON.stringify({orderNumber:f.get("orderNumber"),email:f.get("email")})});state.registration={orderNumber:String(f.get("orderNumber")).trim(),email:String(f.get("email")).trim()};authScreen("verify","If the order is eligible, a code has been generated for its email address.");});});
    const verifyForm=$("#waVerifyForm",content);
    if(verifyForm) verifyForm.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(verifyForm);await run(async()=>{await api("/auth/register/complete",{method:"POST",body:JSON.stringify({...state.registration,code:f.get("code"),fullName:f.get("fullName"),password:f.get("password")})});await signIn(state.registration.email,f.get("password"),true);});});
    const resetRequest=$("#waResetRequestForm",content);
    if(resetRequest) resetRequest.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(resetRequest);await run(async()=>{await api("/auth/password/request-reset-code",{method:"POST",body:JSON.stringify({email:f.get("email")})});resetComplete.dataset.email=String(f.get("email"));resetComplete.hidden=false;resetComplete.elements.code.focus();feedback("If your account is active, enter the code for this email.")});});
    const resetComplete=$("#waResetCompleteForm",content);
    if(resetComplete) resetComplete.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(resetComplete);await run(async()=>{await api("/auth/password/complete-reset",{method:"POST",body:JSON.stringify({email:resetComplete.dataset.email,code:f.get("code"),newPassword:f.get("newPassword")})});authScreen("login","Password updated. Please sign in with your new password.");});});
  }
  async function signIn(email,password,registered=false){
    const started=generation;
    try{
      await api("/auth/login",{method:"POST",body:JSON.stringify({email,password})});
    }catch(error){
      if(!registered)throw error;
      if(started===generation)authScreen("login","Account created. Please sign in to continue. "+error.message);
      return;
    }
    await loadAccount();
  }
  async function run(task) {
    if(state.busy)return;state.busy=true;
    const started=generation;
    const buttons=content.querySelectorAll("form button:not([type=button]):enabled");buttons.forEach(b=>{b.disabled=true;b.dataset.oldText=b.textContent;b.textContent="Please wait…";});
    try{return await task();}catch(error){if(started===generation)feedback(error.message,"error");}
    finally{if(started===generation)state.busy=false;buttons.forEach(b=>{b.disabled=false;if(b.dataset.oldText)b.textContent=b.dataset.oldText;});}
  }
  async function loadAccount(knownProfile) {
    const started=generation;
    content.innerHTML='<p role="status">Signed in. Loading your WA Circle details…</p>';
    $("#waSignOut",root).hidden=false;
    try{
      const [profile,orders,addresses,loyalty]=await Promise.all([
        knownProfile||api("/account/profile"),api("/account/orders?limit=50&offset=0"),api("/account/addresses"),api("/account/loyalty")
      ]);
      if(generation!==started)return;
      previewClaim=null;
      delete state.registration;
      syncCheckoutCustomer(profile.customer);
      state.customer=profile.customer;
      setOrderPage(orders);
      state.addresses=addresses.addresses||[];
      state.loyalty=loyalty.loyalty;
      renderAccount();
    }catch(error){
      if(generation!==started)return;
      if(error.status===401){authScreen("login","Your session has expired. Please sign in again.");return;}
      content.innerHTML='<p role="status"></p><button type="button" class="wa-account-primary">Reload account</button>';
      $("p",content).textContent=error.status===429?error.message:"Your account details couldn’t load. Check your connection and try again.";
      $("button",content).onclick=open;
    }
  }
  function setOrderPage({orders=[],pagination}){
    state.orders=orders;
    state.orderOffset=pagination?.offset||0;
    state.orderTotal=pagination?.total??orders.length;
  }
  function renderAccount(supportOrder) {
    tabs.hidden=false;$("#waSignOut",root).hidden=false;
    $('[data-tab="returns"]',root).hidden=!previewEnabled;
    $('[data-tab="support"]',root).hidden=!previewEnabled;
    $('[data-tab="wishlist"]',root).hidden=!previewEnabled;
    $('[data-tab="updates"]',root).hidden=!previewEnabled;
    tabs.classList.toggle("has-returns",previewEnabled);
    $("#waAccountTitle",root).textContent=state.customer.fullName||"WA Circle";
    $("#waAccountNotice",root).textContent="WA Circle"+(state.customer.memberSince?" · Member since "+date(state.customer.memberSince):"");
    tabs.querySelectorAll("[data-tab]").forEach(b=>{
      const selected=b.dataset.tab===state.active;
      b.classList.toggle("active",selected);
      if(selected)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
    });
    if(state.active==="profile") renderProfile();
    else if(state.active==="orders") renderOrders();
    else if(state.active==="addresses") renderAddresses();
    else if(state.active==="returns")void renderReturns();
    else if(state.active==="support")void renderSupport(null,supportOrder);
    else if(state.active==="wishlist")void renderWishlist();
    else if(state.active==="updates")void renderUpdates();
    else renderLoyalty();
  }
  function renderProfile() {
    const c=state.customer;
    content.innerHTML='<p class="eyebrow">ACCOUNT DETAILS</p><h3>Your details.</h3><p class="wa-account-muted">Keep your contact information up to date for a smoother experience.</p><form id="waProfileForm" class="wa-account-form"><label>Full name<input name="fullName" autocomplete="name" value="'+safe(c.fullName)+'" required></label><label>Email address<input value="'+safe(c.email)+'" type="email" disabled><small>Email changes require a separate verification process.</small></label><label>Phone number<input name="phone" type="tel" autocomplete="tel" value="'+safe(c.phone||"")+'" placeholder="+92 3XX XXXXXXX"></label><button class="wa-account-primary" type="submit">Save details ↗</button></form><p class="wa-account-feedback" id="waAccountFeedback" role="status"></p><p class="wa-account-security">Member since '+safe(date(c.memberSince))+'. '+(c.emailVerifiedAt?'Your email address is verified.':'Email verification is pending.')+'</p>';
    $("#waProfileForm",content).addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await run(async()=>{const result=await api("/account/profile",{method:"PATCH",body:JSON.stringify({fullName:f.get("fullName"),phone:f.get("phone")||null})});state.customer={...state.customer,...result.customer};renderAccount();feedback("Your details have been updated.");});});
  }
  function renderOrders() {
    const steps=[["confirmed","Confirmed"],["processing","Preparing"],["shipped","Shipped"],["delivered","Delivered"]];
    const html=state.orders.length?state.orders.map(o=>{
      const current=steps.findIndex(s=>s[0]===o.status);
      const stepMarkup=([,label],index)=>{
        const active=index===current;
        const className=active?"is-current":index<current?"is-complete":"";
        return `<li class="${className}"${active?' aria-current="step"':""}><span class="wa-order-step-dot" aria-hidden="true"></span><span>${label}</span></li>`;
      };
      const stage={picked:"Items picked",packed:"Packed for dispatch",failed_attempt:"Delivery attempt unsuccessful",
        returning:"Returning to WA",returned:"Parcel returned to WA",review:"Parcel returned · Client Services review"}[o.warehouse_stage];
      const cancelled=o.status==="cancelled";
      const progress=cancelled?'<p class="wa-order-cancelled">This order was cancelled. Contact WA if you need assistance.</p>':
        '<ol class="wa-order-progress" aria-label="Order progress">'+steps.map(stepMarkup).join("")+'</ol>'+
        (o.status==="pending_payment"?'<p class="wa-order-pending">Awaiting payment confirmation. Your order will move into fulfilment once payment is confirmed.</p>':"");

      const tracking=o.courier_name&&o.tracking_number
        ? '<p>Courier '+safe(o.courier_name)+' · Tracking '+safe(o.tracking_number)+'</p>' : '';
      const dates=(o.shipped_at?'<p>Shipped '+safe(date(o.shipped_at))+'</p>':'')+
        (o.delivered_at?'<p>Delivered '+safe(date(o.delivered_at))+'</p>':'');
      let receipt="";
      if(o.payment_method==="bank_transfer"&&o.status==="pending_payment"){
        if(o.receipt_status==="pending")receipt='<p class="wa-order-pending">Receipt uploaded. Awaiting admin review.</p>';
        else receipt='<form class="wa-account-form" data-transfer-order="'+safe(o.order_number)+'"><p class="wa-order-pending">'+(o.receipt_status==="rejected"?"The receipt was rejected. You can upload a replacement.":"Upload a payment screenshot for admin review.")+'</p><label>Payment screenshot<input type="file" name="receipt" accept="image/png,image/jpeg,image/webp,application/pdf" required></label><button class="wa-account-primary" type="submit">Upload receipt</button><p role="status" aria-live="polite"></p></form>';
      }
      return '<article class="wa-account-order"><div class="wa-account-order-head"><div><b>'+safe(o.order_number)+'</b><small>'+safe(date(o.placed_at))+'</small></div><span class="wa-account-status">'+safe(stage||String(o.status).replace(/_/g," "))+'</span></div>'+(["returned","review","returning"].includes(o.warehouse_stage)?'<p>Contact WA Client Services for assistance with this delivery.</p>':progress)+tracking+dates+receipt+'<div class="wa-account-order-lines">'+(o.items||[]).map(i=>'<div><span>'+safe(i.productName)+' · '+safe(i.color||"")+' / '+safe(i.size||"")+' × '+safe(i.quantity)+'</span><b>'+money(i.lineTotalMinor,o.currency)+'</b></div>').join("")+'</div>'+'<p>Delivery: '+money(o.shipping_minor,o.currency)+(o.delivery_estimate?' · '+safe(o.delivery_estimate):'')+'</p>'+(Number(o.discount_minor)?'<p>Discount: '+money(o.discount_minor,o.currency)+'</p>':'')+(Number(o.store_credit_minor)>0?'<p>Store credit applied: '+money(o.store_credit_minor,o.currency)+'</p>':'')+'<div class="wa-account-order-total"><span>Payment · '+safe(String(o.payment_status||"pending").replace(/_/g," "))+'</span><b>'+money(o.total_minor,o.currency)+'</b></div>'+
        (Number(o.refunded_minor)>0?'<p>'+(Number(o.refunded_minor)<Number(o.total_minor)?'Partial refund recorded: ':'Refund recorded: ')+money(o.refunded_minor,o.currency)+'</p>':'')+
        (Number(o.return_credit_minor)>0?'<p>Return settled to WA Circle: '+money(o.return_credit_minor,o.currency)+'</p>':'')+
        '<a class="wa-order-help" href="'+safe(API+"/account/orders/"+encodeURIComponent(o.order_number)+"/invoice")+'">Download invoice</a> <a class="wa-order-help" href="#help" data-order-support>NEED HELP WITH THIS ORDER? ↗</a></article>';
    }).join(""):'<div class="wa-account-empty"><span>WA / 00</span><h4>Your first order is waiting.</h4><p>Once you place an order, its details and updates will appear here.</p></div>';
    content.innerHTML='<p class="eyebrow">YOUR PURCHASES</p><h3>Order history.</h3><p class="wa-account-muted">Follow each order from confirmation to delivery. Status updates appear here when WA processes your order.</p><div class="wa-account-orders">'+html+'</div>';
    content.insertAdjacentHTML("afterbegin",'<p id="waAccountFeedback" role="status"></p>');
    if(state.orderOffset||state.orderTotal>state.orders.length){
      const nav=document.createElement("nav");
      nav.setAttribute("aria-label","Order history pages");
      for(const [label,offset] of [["Newer orders",state.orderOffset-50],["Older orders",state.orderOffset+50]]){
        if(offset<0||offset>=state.orderTotal)continue;
        const button=document.createElement("button");
        button.type="button";button.className="wa-account-primary";button.textContent=label;
        button.onclick=()=>void run(async()=>{
          const page=await api("/account/orders?limit=50&offset="+offset);
          if(!nav.isConnected)return;
          setOrderPage(page);
          renderOrders();
          panel.scrollTop=0;
        });
        nav.append(button);
      }
      content.append(nav);
    }
    if(previewEnabled)content.querySelectorAll("[data-order-support]").forEach(link=>{
      link.href="#waAccountContent";
      link.onclick=event=>{event.preventDefault();
        const order=link.closest("article").querySelector(".wa-account-order-head b").textContent;
        state.active="support";panel.scrollTop=0;renderAccount(order);};
    });
    content.querySelectorAll("[data-transfer-order]").forEach(form=>form.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=form.querySelector("button"), message=form.querySelector("[role=status]");
      button.disabled=true;
      message.textContent="Uploading receipt…";
      try{
        await window.WAUploadTransferReceipt(form.dataset.transferOrder,form.elements.receipt.files[0]);
        if(!form.isConnected)return;
        setOrderPage(await api("/account/orders?limit=50&offset="+state.orderOffset));
        if(state.active==="orders")renderOrders();
      }catch(error){
        message.textContent=error.message;
        button.disabled=false;
      }
    }));
  }
  function renderAddresses() {
    const list=state.addresses.length?state.addresses.map(a=>'<article class="wa-address-card"><div><b>'+safe(a.label||"Delivery address")+(a.is_default?' <span class="wa-address-default">DEFAULT</span>':'')+'</b><p>'+safe(a.recipient_name)+' · '+safe(a.phone||"")+'<br>'+safe(a.address_line_1)+' '+safe(a.address_line_2||"")+'<br>'+safe(a.city)+' '+safe(a.region||"")+' '+safe(a.postal_code||"")+' · '+safe(a.country_code)+'</p><div class="wa-address-actions">'+(!a.is_default?'<button type="button" data-default-address="'+safe(a.id)+'">Make default</button>':'')+'<button type="button" data-edit-address="'+safe(a.id)+'">Edit</button><button type="button" data-delete-address="'+safe(a.id)+'">Remove</button></div></div></article>').join(""):'<p class="wa-account-empty-note">No saved addresses yet.</p>';
    content.innerHTML='<p class="eyebrow">DELIVERY DETAILS</p><h3>Saved addresses.</h3><p class="wa-account-muted">Manage the places where your WA orders are delivered.</p><form id="waAddressForm" class="wa-account-form"><label>Address label<input name="label" placeholder="Home, Work…" maxlength="40"></label><label>Recipient name<input name="recipientName" autocomplete="name" required></label><label>Phone number<input name="phone" type="tel" required></label><label>Address line 1<input name="addressLine1" autocomplete="address-line1" required></label><label>Address line 2<input name="addressLine2" autocomplete="address-line2"></label><div class="wa-account-two"><label>City<input name="city" autocomplete="address-level2" required></label><label>Region / province<input name="region" autocomplete="address-level1"></label></div><div class="wa-account-two"><label>Postcode<input name="postalCode" autocomplete="postal-code"></label><label>Country code<input name="countryCode" value="PK" maxlength="2" required></label></div><label class="wa-account-check"><input type="checkbox" name="isDefault"> Set as default address</label><button class="wa-account-primary" type="submit">Save address ↗</button></form><div class="wa-address-list">'+list+'</div><p class="wa-account-feedback" id="waAccountFeedback" role="status"></p>';
    const addressForm=$("#waAddressForm",content);
    content.querySelectorAll("[data-edit-address]").forEach(button=>button.onclick=()=>{
      const a=state.addresses.find(address=>address.id===button.dataset.editAddress);
      for(const [field,key] of Object.entries({label:"label",recipientName:"recipient_name",phone:"phone",addressLine1:"address_line_1",addressLine2:"address_line_2",city:"city",region:"region",postalCode:"postal_code",countryCode:"country_code"}))
        addressForm.elements[field].value=a[key]||"";
      addressForm.dataset.id=a.id;
      addressForm.elements.isDefault.closest("label").hidden=true;
      addressForm.querySelector("[type=submit]").textContent="Save address changes";
      let cancel=addressForm.querySelector("[data-cancel]");
      if(!cancel){cancel=document.createElement("button");cancel.type="button";cancel.dataset.cancel="";cancel.textContent="Cancel editing";cancel.onclick=renderAddresses;addressForm.append(cancel);}
      addressForm.elements.label.focus();
    });
    $("#waAddressForm",content).addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await run(async()=>{await api("/account/addresses"+(addressForm.dataset.id?"/"+addressForm.dataset.id:""),{method:addressForm.dataset.id?"PATCH":"POST",body:JSON.stringify({label:f.get("label")||null,recipientName:f.get("recipientName"),phone:f.get("phone"),addressLine1:f.get("addressLine1"),addressLine2:f.get("addressLine2")||null,city:f.get("city"),region:f.get("region")||null,postalCode:f.get("postalCode")||null,countryCode:f.get("countryCode"),isDefault:f.get("isDefault")==="on"})});state.addresses=(await api("/account/addresses")).addresses;renderAddresses();feedback("Address saved successfully.");});});
    content.querySelectorAll("[data-delete-address]").forEach(b=>b.addEventListener("click",async()=>run(async()=>{if(!confirm("Remove this saved delivery address?"))return;await api("/account/addresses/"+encodeURIComponent(b.dataset.deleteAddress),{method:"DELETE"});state.addresses=(await api("/account/addresses")).addresses;renderAddresses();feedback("Address removed.");})));
    content.querySelectorAll("[data-default-address]").forEach(b=>b.addEventListener("click",async()=>run(async()=>{await api("/account/addresses/"+encodeURIComponent(b.dataset.defaultAddress)+"/default",{method:"POST"});state.addresses=(await api("/account/addresses")).addresses;renderAddresses();feedback("Default address updated.");})));
  }
  async function renderStoreCredit(offset=0) {
    const panel=$("#waStoreCredit",content);
    if(!panel)return;
    try {
      const wallet=await api("/account/store-credit?offset="+offset);
      if(!panel.isConnected)return;
      const labels={promotion:"Promotional credit",refund:"Refund credit",exchange:"Exchange credit",checkout:"Checkout"};
      panel.innerHTML='<h4>Store credit</h4><strong>'+money(wallet.balanceMinor)+'</strong>'+
        (wallet.enabled?'':'<p>Simulated store credit is currently disabled.</p>')+
        (wallet.entries.length?'<ul>'+wallet.entries.map(entry=>'<li><b>'+safe(entry.kind)+' · '+safe(labels[entry.source])+' · '+money(entry.deltaMinor)+'</b><br>'+safe(date(entry.created_at))+(entry.order_number?' · '+safe(entry.order_number):"")+'</li>').join("")+'</ul>':'<p>No transactions on this page.</p>')+
        (offset?'<button type="button" data-credit-previous>Previous</button>':'')+
        (wallet.hasMore?'<button type="button" data-credit-next>Next</button>':'');
      $("[data-credit-previous]",panel)?.addEventListener("click",()=>void renderStoreCredit(offset-50));
      $("[data-credit-next]",panel)?.addEventListener("click",()=>void renderStoreCredit(offset+50));
    }catch{if(panel.isConnected)panel.textContent="Store credit is temporarily unavailable.";}
  }
  function renderLoyalty() {
    const l=state.loyalty||{};
    const member=l.membership?.current,next=l.membership?.next;
    const tiers=["WA Classic","WA Signature","WA Privé"];
    const earned=Number(l.lifetimeEarned||0);
    const sample=!member&&!next;
    const progress=next?`<p>Next tier: ${safe(next.name)} · ${safe(Math.max(0,next.minimumPoints-earned))} points to go</p>
      <progress aria-label="Lifetime points towards ${safe(next.name)}" max="${safe(next.minimumPoints)}" value="${earned}"></progress>
      <small>${earned} of ${safe(next.minimumPoints)} lifetime points</small>`:member?"<p>You’re at the highest configured tier.</p>":"";
    content.innerHTML=`<p class="eyebrow">WA CIRCLE</p><h3>Membership</h3>
      <section class="circle-membership">
        <div class="circle-card" aria-live="polite"></div>
        ${sample?`<div class="circle-tiers" role="group" aria-label="Preview membership cards">
          ${tiers.map((name,i)=>`<button type="button" data-tier="${i}">${safe(name.slice(3))}</button>`).join("")}</div>
          <p>Explore the three cards. Tier benefits and points thresholds haven’t been set for this preview.</p>`:""}
        ${member&&!member.benefits?"<p>Benefits haven’t been configured for this tier.</p>":""}
        ${member?.benefits?`<p>${safe(member.benefits)}</p>`:""}${progress}
        ${next?.benefits?`<details><summary>${safe(next.name)} benefits</summary><p>${safe(next.benefits)}</p></details>`:""}
      </section>
      <section class="circle-record"><h4>Points balance</h4><strong>${safe(l.balance||"0")}</strong><p>Lifetime earned: ${safe(l.lifetimeEarned||"0")}</p></section>`+'<div class="wa-account-loyalty-grid"><div><small>Pending</small><b>'+safe(l.pendingPoints||"0")+'</b></div><div><small>Available earned</small><b>'+safe(l.availableEarned||"0")+'</b></div><div><small>Redeemed</small><b>'+safe(l.redeemedPoints||"0")+'</b></div><div><small>Expired</small><b>'+safe(l.expiredPoints||"0")+'</b></div></div><p class="wa-account-security">'+'Points cannot currently be redeemed at checkout.'+'</p>'+ (previewEnabled?'<section class="circle-record" id="waStoreCredit"><h4>Store credit</h4><p>Loading balance…</p></section>':'');
    const choices=content.querySelectorAll("[data-tier]");
    function card(name){
      const face=$(".circle-card",content);
      face.dataset.finish=["classic","signature","prive"][tiers.indexOf(name)]||"classic";
      face.innerHTML=`<div><img src="logo-white.svg" width="52" height="48" alt=""><small>${sample?"Card preview":"WA Circle"}</small></div>
        <h4>${safe(name)}</h4><span>${safe(state.customer.fullName)}</span>`;
      choices.forEach(b=>b.setAttribute("aria-pressed",String(tiers[b.dataset.tier]===name)));
    }
    choices.forEach(b=>b.onclick=()=>card(tiers[b.dataset.tier]));
    card(sample?tiers[0]:member?.name||"Member");
    const history=document.createElement("section");
    history.className="circle-record";content.append(history);
    async function loadHistory(offset=0){
      history.innerHTML="<h4>Points history</h4><p>Loading transactions…</p>";
      try{
        const {transactions}=await api("/account/loyalty/transactions?limit=21&offset="+offset);
        if(!history.isConnected)return;
        history.innerHTML="<h4>Points history</h4>"+(transactions.length?transactions.slice(0,20).map(row=>"<p><b>"+safe(row.points)+" points · "+safe(row.type)+"</b><br>"+safe(date(row.created_at))+" · "+safe(row.status)+(row.reason?" · "+safe(row.reason):"")+"</p>").join(""):"<p>No points transactions yet.</p>");
        for(const [label,next,visible] of [["Previous",offset-20,offset>0],["Next",offset+20,transactions.length>20]]){
          if(!visible)continue;const button=document.createElement("button");button.type="button";button.textContent=label;button.onclick=()=>loadHistory(next);history.append(button);
        }
      }catch{history.textContent="Points history is temporarily unavailable.";}
    }
    void loadHistory();void renderStoreCredit();
  }
  function showPanel(){
    if(!root.classList.contains("open"))accountOpener=document.activeElement;
    root.inert=false;root.classList.add("open");panel.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";
    $(".wa-account-close",root).focus({preventScroll:true});
  }
  document.addEventListener("wa-preview-order",event=>{previewClaim=event.detail;previewEnabled=true;});
  document.addEventListener("wa-preview-account",event=>{
    previewClaim=event.detail;previewEnabled=true;showPanel();authScreen("preview");
  });
  function preferencePanel() {
    const section=document.createElement("section");
    section.className="wa-account-order wa-preferences";
    section.innerHTML='<h4>Communication preferences</h4><p>Optional collection news and reminders. Your service and order updates stay available.</p><button type="button" class="wa-account-primary">Manage preferences</button><p role="status"></p>';
    content.append(section);
    const open=$("button",section),result=$('[role="status"]',section);
    open.onclick=async()=>{
      open.disabled=true;
      try{
        let settings=await api("/account/preferences");
        if(!section.isConnected)return;
        const form=document.createElement("form");
        const options=[["active","Collection updates"],["wishlist","Saved pieces"],["restock","Back in stock"],
          ["checkout","Unfinished checkout"],["followup","After delivery"]];
        form.innerHTML=options.map(([key,name])=>'<label><input type="checkbox" name="'+key+'">'+name+'</label>').join("")+
          '<p>Preview only. No messages will be sent. Checkout reminders save the time you opened checkout for up to seven days. Unsubscribing clears it.</p>'+
          '<button class="wa-account-primary">Save preferences</button><button type="button" class="wa-unsubscribe">Unsubscribe from all</button>';
        open.replaceWith(form);
        const f=form.elements;
        function toggle(){
          for(const [key] of options.slice(1)){
            f[key].disabled=!f.active.checked;
            if(f[key].disabled)f[key].checked=false;
          }
        }
        for(const [key] of options)f[key].checked=settings[key];
        f.active.onchange=toggle;toggle();
        $(".wa-unsubscribe",form).onclick=()=>{f.active.checked=false;toggle();form.requestSubmit();};
        form.onsubmit=async e=>{
          e.preventDefault();
          if(form.inert)return;
          form.inert=true;result.textContent="Saving…";
          try{
            const payload=Object.fromEntries(options.map(([key])=>[key,f[key].checked]));
            settings=await api("/account/preferences",{method:"PUT",body:JSON.stringify({...payload,revision:settings.revision})});
            result.textContent=settings.active?"Preferences saved.":"Unsubscribed from marketing updates.";
          }catch(error){result.textContent=error.message;}
          finally{form.inert=false;}
        };
      }catch(error){open.disabled=false;result.textContent=error.message;}
    };
  }
  async function renderUpdates() {
    content.innerHTML='<h3>Account updates</h3><p role="status">Loading updates…</p>';
    const loading=$('[role="status"]',content);
    try{
      const {notifications}=await api("/account/notifications");
      if(!loading.isConnected)return;
      content.innerHTML='<h3>Account updates</h3>'+
        (notifications.length?notifications.map(update=>'<article class="wa-account-order"><b>'+safe(update.summary)+'</b><p>'+
          (update.read_at?"":"New · ")+safe(date(update.created_at))+'</p>'+
          '<button class="wa-account-primary" type="button" data-update-target="'+safe(update.category)+'" data-update-id="'+safe(update.id)+'">View '+safe(update.category)+'</button></article>').join(""):
          '<div class="wa-account-empty"><h4>You’re up to date.</h4><p>Your order, return, and support updates will appear here.</p></div>')+'<p id="waAccountFeedback" role="status"></p>';
      if(previewEnabled)preferencePanel();
      content.querySelectorAll("[data-update-id]").forEach(button=>button.onclick=async()=>{
        const saved=await run(async()=>{
          await api("/account/notifications/"+encodeURIComponent(button.dataset.updateId),{method:"PATCH"});
          return true;
        });
        if(!saved||!button.isConnected)return;
        const tab=Array.from(tabs.querySelectorAll("[data-tab]")).find(item=>item.dataset.tab===button.dataset.updateTarget);
        tab?.click();
      });
    }catch(error){if(loading.isConnected)loading.textContent=error.message;}
  }

  async function renderWishlist() {
    content.innerHTML='<h3>Your wishlist</h3><p role="status">Loading saved pieces…</p>';
    const loading=$('[role="status"]',content);
    try{
      const {products}=await api("/account/wishlist");
      if(!loading.isConnected)return;
      content.innerHTML='<h3>Your wishlist</h3>'+
        (products.length?products.map(product=>'<article class="wa-account-order"><b>'+safe(product.name)+'</b><p>'+
          (product.is_active?money(product.price_minor,product.currency):"Unavailable")+(product.is_active&&!product.available?" · Sold out":"")+'</p>'+
          (product.is_active?'<button type="button" class="wa-account-primary" data-open-piece="'+safe(product.id)+'">View options</button> ':"")+
          '<button type="button" class="wa-account-primary" data-remove-piece="'+safe(product.id)+'">Remove</button></article>').join(""):
          '<div class="wa-account-empty"><h4>Your edit starts here.</h4><p>Save a piece from its product options to keep it here.</p><button type="button" class="wa-account-primary" data-browse>Back to the collection</button></div>')+'<p id="waAccountFeedback" role="status"></p>';
      $("[data-browse]",content)?.addEventListener("click",close);
      content.querySelectorAll("[data-open-piece]").forEach(button=>button.onclick=()=>{
        close();
        document.dispatchEvent(new CustomEvent("wa-wishlist-product",{detail:button.dataset.openPiece}));
      });
      content.querySelectorAll("[data-remove-piece]").forEach(button=>button.onclick=()=>void run(async()=>{
        await api("/account/wishlist/"+encodeURIComponent(button.dataset.removePiece),{method:"DELETE"});
        if(state.active==="wishlist"&&state.customer)await renderWishlist();
      }));
    }catch(error){if(loading.isConnected)loading.textContent=error.message;}
  }
  document.addEventListener("wa-wishlist-save",async ({detail})=>{
    try {
      await api("/account/wishlist/"+encodeURIComponent(detail.productId),{method:"POST"});
      detail.onResult("Saved to your WA wishlist.",true);
    }catch(error){
      if(error.status===401){
        detail.onSignIn();
        state.active="wishlist";
        await open();
        if(!state.customer)authScreen("login","Sign in, then save the piece to your wishlist.");
      }else detail.onResult(error.message,false);
    }
  });

  async function renderSupport(ticketId=null,supportOrder="") {
    content.innerHTML='<h3>WA Client Services</h3><p role="status">Loading…</p>';
    const loading=$('[role="status"]',content);
    try {
      const data=await api("/account/support"+(ticketId?"/"+encodeURIComponent(ticketId):""));
      if(!loading.isConnected)return;
      if(ticketId){
        const {ticket,messages}=data;
        content.innerHTML='<button class="wa-account-primary" type="button" data-ticket-back>All tickets</button><h3>'+safe(ticket.subject)+'</h3><p>'+safe(ticket.status)+'</p>'+
          messages.map(item=>'<article class="wa-account-order"><b>'+(item.author==="staff"?"WA Client Services":"You")+'</b> · '+safe(date(item.created_at))+'<p class="wa-ticket-message">'+safe(item.body)+'</p></article>').join("")+
          (ticket.status==="open"?'<form class="wa-account-form"><label>Reply<textarea name="body" minlength="2" maxlength="3000" required></textarea></label><button class="wa-account-primary">Send reply</button></form>':"")+
          '<p id="waAccountFeedback" role="status"></p>';
        $('[data-ticket-back]',content).onclick=()=>void renderSupport();
        if(messages.length){
          void api("/account/support/"+encodeURIComponent(ticketId)+"/read",{method:"POST",body:JSON.stringify({messageId:messages.at(-1).id})}).catch(()=>{});
        }
      }else{
        content.innerHTML='<h3>WA Client Services</h3><p class="wa-account-muted">Send a question about your order or account. Staff replies appear here.</p>'+
          data.tickets.map(item=>'<article class="wa-account-order"><b>'+safe(item.subject)+'</b><p>'+safe(item.status)+(item.unread?' · New reply':'')+'</p><button class="wa-account-primary" type="button" data-ticket="'+safe(item.id)+'">Open ticket</button></article>').join("")+
          '<h4>Start a ticket</h4><form class="wa-account-form"><label>Subject<input name="subject" minlength="5" maxlength="120" required></label><label>Message<textarea name="body" minlength="2" maxlength="3000" required></textarea></label><button class="wa-account-primary">Send to Client Services</button></form><p id="waAccountFeedback" role="status"></p>';
        if(supportOrder)$('[name="subject"]',content).value="Order "+supportOrder;
        content.querySelectorAll("[data-ticket]").forEach(button=>button.onclick=()=>void renderSupport(button.dataset.ticket));
      }
      $("form",content)?.addEventListener("submit",event=>{
        event.preventDefault();
        const fields=new FormData(event.currentTarget);
        void run(async()=>{
          const result=await api("/account/support"+(ticketId?"/"+encodeURIComponent(ticketId)+"/messages":""),{
            method:"POST",body:JSON.stringify(Object.fromEntries(fields)),
          });
          if(state.active==="support"&&state.customer)await renderSupport(ticketId||result.id);
        });
      });
    }catch(error){if(loading.isConnected)loading.textContent=error.message;}
  }

  async function renderReturns(){
    content.innerHTML='<h3>Returns & exchanges</h3><p role="status">Loading eligible orders…</p>';
    const loading=$('[role="status"]',content);
    try{
      const data=await api("/account/returns");
      if(!loading.isConnected)return;
      const {orders,requests}=data;
      const bankForm=item=>{
        if(!item.bank_required)return "";
        const saved=item.bank_suffix;
        return '<section><h4>Refund bank details</h4><p>'+ (saved?'Confirmed · account ending '+safe(saved):'Your monetary refund is authorised. Add the account for your refund.')+
          '</p><p>Processing takes 7–10 days after final approval and successful inspection. Use synthetic details on this preview.</p><details><summary>'+
          (saved?'Update bank details':'Add bank details')+'</summary><form class="wa-account-form" autocomplete="off" data-bank-form="'+safe(item.id)+'">'+
          '<label>Bank name<input name="bank" maxlength="100" required></label><label>Account holder’s name<input name="holder" maxlength="100" required></label>'+
          '<label>Account number or Pakistani IBAN<input name="account" spellcheck="false" maxlength="48" required></label>'+
          '<label>Confirm account number or IBAN<input name="confirmation" spellcheck="false" maxlength="48" required></label>'+
          '<button class="wa-account-primary">Confirm bank details</button><p role="status"></p></form></details>'+
          (saved?'<button type="button" data-bank-delete="'+safe(item.id)+'">Remove bank details</button>':'')+'</section>';
      };
      const requestDetails=requests.map(item=>{
        const describe=lines=>lines.map(line=>safe([line.name,line.colour,line.size].filter(Boolean).join(" · "))+" × "+safe(line.quantity)).join(", ");
        const products=describe(item.items);
        const selection=item.replacement_items?.length?'<p>Requested replacement · '+describe(item.replacement_items)+'</p>':"";
        const handover=item.status==="approved"&&!item.original_parcel_dispatched_at?
          '<p>Keep the original tags attached. Follow WA Client Services’ handover instructions and keep the rider’s tracking receipt for inspection.</p>':"";
        const dispatch=item.replacement_order_number&&item.replacement_status&&item.replacement_status!=="cancelled"?
          '<p>Replacement status · '+safe(item.replacement_status.replaceAll("_"," "))+'</p>':"";
        const payment=item.replacement_order_number
          ? '<p>Replacement '+safe(item.replacement_order_number)+(item.replacement_status==="cancelled"?" · Cancelled. No payment due.":' · '+money(item.replacement_total_minor)+' total, including '+money(item.shipping_minor)+' exchange shipping.')+'</p>'
          : "";
        const refund=Number(item.store_credit_issued_minor)>0?'<p>Issued to WA Circle: '+money(item.store_credit_issued_minor)+'</p>':Number(item.refund_minor)>0?'<p>'+ (item.status==="completed"?"Refund recorded: ":"Refund amount: ")+money(item.refund_minor)+'</p>':"";
        const progress=item.replacement_expired_at?"Replacement reservation expired":item.status==="received"?
          (item.inspection_passed===null?"Awaiting physical inspection":!item.inspection_passed?"Inspection failed":item.refund_authorized_at?"Refund authorized":"Inspection passed"):
          ({requested:"Awaiting review",approved:"Approved · awaiting return parcel",declined:"Declined",completed:"Completed"}[item.status]||item.status);
        return '<article class="wa-account-order"><b>'+safe(item.kind==="refund"?"Refund":"Exchange")+' · '+safe(item.order_number)+'</b><p>'+products+'</p><p>'+safe(progress)+' · '+money(item.credit_minor)+' item credit</p>'+selection+handover+payment+dispatch+refund+
          (item.status==="approved"&&item.replacement_expires_at?'<p>Have the original parcel delivered to WA by '+safe(date(item.replacement_expires_at))+' to keep your replacement reserved.</p>':"")+(item.original_parcel_dispatched_at?'<p>Original parcel sent back via '+safe(item.original_parcel_courier)+' · Tracking '+safe(item.original_parcel_tracking)+'</p>':'')+(item.admin_note?'<p>'+safe(item.admin_note)+'</p>':"")+bankForm(item)+'</article>';
      }).join("");
      content.innerHTML='<h3>Returns & exchanges</h3><p class="wa-account-muted">Select the items you want to return within 7 days of delivery. Keep each piece unused, unwashed and tagged. Allow 7–10 days for a refund after inspection and final approval.</p>'+
        (orders.length?'<label>Choose an order<select id="waReturnOrder">'+orders.map(order=>'<option value="'+safe(order.id)+'">'+safe(order.order_number)+'</option>').join("")+'</select></label><div id="waReturnEditor"></div>':'<p>No delivered, paid orders are eligible right now.</p>')+
        (requestDetails?'<h4>Your requests</h4>'+requestDetails:"");
      for(const form of content.querySelectorAll("[data-bank-form]")) form.onsubmit=async event=>{
        event.preventDefault();
        const button=form.querySelector("button");
        button.disabled=true;
        try{
          if(!window.isSecureContext)throw Error("Open the secure preview to submit bank details.");
          await api("/account/returns/"+form.dataset.bankForm+"/bank-details",{method:"PUT",body:JSON.stringify(Object.fromEntries(new FormData(form)))});
          form.reset();
          if(form.isConnected)await renderReturns();
        }catch(error){form.querySelector("[role=status]").textContent=error.message;button.disabled=false;}
      };
      for(const button of content.querySelectorAll("[data-bank-delete]")) button.onclick=async ()=>{
        if(!confirm("Remove these bank details? You can submit new details before settlement."))return;
        try{await api("/account/returns/"+button.dataset.bankDelete+"/bank-details",{method:"DELETE"});if(button.isConnected)await renderReturns();}
        catch(error){button.after(document.createTextNode(error.message));}
      };
      if(!orders.length)return;
      const picker=$("#waReturnOrder",content);
      const editor=$("#waReturnEditor",content);
      let catalogue=null;
      async function edit(){
        const order=orders.find(item=>item.id===picker.value);
        if(!order)return;
        const requestId=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),(byte,index)=>
          ((index===6?(byte&15)|64:index===8?(byte&63)|128:byte).toString(16).padStart(2,"0"))
        ).join("").replace(/^(........)(....)(....)(....)/,"$1-$2-$3-$4-");
        editor.innerHTML='<p class="wa-account-muted">Delivered '+safe(date(order.delivered_at))+'</p><form class="wa-account-form" id="waReturnForm"><fieldset><legend>Items to send back</legend>'+order.items.map(item=>'<label>'+safe(item.name)+' · '+safe(item.colour||"")+' '+safe(item.size||"")+'<select data-return-item="'+safe(item.id)+'" aria-label="'+safe(item.name+' '+(item.colour||"")+' '+(item.size||"")+' quantity')+'">'+Array.from({length:Math.min(item.remainingQuantity,10)+1},(_,i)=>'<option value="'+i+'">'+(i===0?"Keep this item":"Return "+i)+'</option>').join("")+'</select></label>').join("")+'</fieldset><fieldset id="waReturnPhotos" hidden><legend>Item photos</legend><p>Upload a clear front and back photo for each selected item. Show the original tags in the photos. Use JPG, PNG or WebP, up to 2 MB each and 5 MB total.</p><div data-photo-fields></div></fieldset><label>Request type<select name="kind"><option value="refund">Return for a refund</option><option value="exchange">Exchange for another product</option></select></label><div id="waReplacement" hidden></div><label id="waRefundChoice">Refund method<select name="refundMethod" required><option value="">Choose a refund method</option>'+(data.circleRefundAvailable?'<option value="circle_credit">WA Circle Credit</option>':"")+'<option value="money">Standard monetary refund</option></select><small>Monetary refunds are processed within 7–10 days after final approval and successful inspection.</small></label><label>Reason<textarea name="reason" minlength="3" maxlength="500" required></textarea></label><label class="wa-account-check"><input type="checkbox" name="condition" required> The selected items are unused and unwashed, with all original tags attached.</label><div id="waReturnEstimate" aria-live="polite"></div><button class="wa-account-primary" type="submit">Submit request ↗</button><p id="waAccountFeedback" role="status"></p></form>';
        const form=$("#waReturnForm",editor), replacement=$("#waReplacement",form);
        const selectedItems=()=>Array.from(form.querySelectorAll("[data-return-item]")).map(field=>({id:field.dataset.returnItem,quantity:Number(field.value)})).filter(item=>item.quantity>0);
        const photoSection=$("#waReturnPhotos",form), photoFields=photoSection.querySelector("[data-photo-fields]");
        function syncPhotos(){
          const active=new Set();
          for(const line of selectedItems()){
            const item=order.items.find(item=>item.id===line.id);
            for(let unit=1;unit<=line.quantity;unit++){
              const key=line.id+"-"+unit;
              active.add(key);
              if(photoFields.querySelector('[data-photo-key="'+key+'"]'))continue;
              const row=document.createElement("div");
              row.dataset.photoKey=key;
              row.className="wa-return-replacement";
              row.innerHTML='<b>'+safe([item.name,item.colour,item.size].filter(Boolean).join(" · "))+' · Item '+unit+'</b>'+["front","back"].map(side=>'<label>'+ (side==="front"?"Front photo":"Back photo")+'<input type="file" data-side="'+side+'" accept="image/jpeg,image/png,image/webp" required></label>').join("");
              photoFields.append(row);
            }
          }
          for(const row of photoFields.children.length?[...photoFields.children]:[]){
            if(!active.has(row.dataset.photoKey))row.remove();
          }
          photoSection.hidden=active.size===0;
        }
        async function itemsWithPhotos(){
          const items=selectedItems();
          if(!items.length)throw new Error("Select at least one item.");
          const inputs=[...photoFields.querySelectorAll("input")];
          const files=inputs.map(input=>input.files[0]);
          if(files.some(file=>!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||!file.size||file.size>2*1024*1024)){
            throw new Error("Choose a JPG, PNG or WebP file up to 2 MB for every front and back photo.");
          }
          if(files.reduce((total,file)=>total+file.size,0)>5*1024*1024)throw new Error("Your photos must be 5 MB or less in total.");
          const read=file=>new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve({mime:file.type,data:String(reader.result).split(",")[1]});
            reader.onerror=()=>reject(new Error("Could not read a photo. Please choose it again."));
            reader.readAsDataURL(file);
          });
          return Promise.all(items.map(async item=>({...item,photos:await Promise.all(
            Array.from({length:item.quantity},async (_,index)=>{
              const row=photoFields.querySelector('[data-photo-key="'+item.id+'-'+(index+1)+'"]');
              const [front,back]=await Promise.all(["front","back"].map(side=>read(row.querySelector('[data-side="'+side+'"]').files[0])));
              return {front,back};
            })
          )})));
        }
        const chosenReplacement=()=>Array.from(replacement.querySelectorAll("[data-replacement-row]")).map(row=>({
          id:row.querySelector("[data-size]").value,quantity:Number(row.querySelector("input").value)
        })).filter(row=>row.id);
        const available=new Map();
        function estimate(){
          const credit=selectedItems().reduce((sum,line)=>{
            const item=order.items.find(item=>item.id===line.id);
            return sum+Math.floor(Number(item.remainingMinor)*line.quantity/item.remainingQuantity);
          },0);
          let summary="Selected item credit: "+money(credit);
          if(form.elements.kind.value==="refund" && form.elements.refundMethod.value==="circle_credit" &&
             data.circleRefundAvailable && data.refundRewardBasisPoints>0){
            const rate=Number(data.refundRewardBasisPoints);
            summary+=" · Estimated promotional reward ("+(rate/100)+"%): "+money(Math.floor((credit*rate+5000)/10000));
          }
          if(form.elements.kind.value==="exchange"){
            const chosen=chosenReplacement();
            if(!chosen.length||chosen.length!==replacement.querySelectorAll("[data-replacement-row]").length){
              $("#waReturnEstimate",form).textContent=summary+" · Choose a replacement to see the difference.";
              return;
            }
            const subtotal=chosen.reduce((sum,line)=>sum+available.get(line.id)*line.quantity,0);
            summary+=" · Replacement total: "+money(subtotal)+" · Difference: "+money(Math.max(0,subtotal-credit))+" before exchange shipping.";
            if(credit>subtotal)summary+=" Remaining credit for refund: "+money(credit-subtotal)+".";
          }
          $("#waReturnEstimate",form).textContent=summary;
        }
        function addReplacement(){
          const row=document.createElement("div");
          row.className="wa-return-replacement";
          row.dataset.replacementRow="";
          row.innerHTML='<label>Product<select data-product required></select></label>'+
            '<label>Colour<select data-colour required disabled></select></label>'+
            '<label>Size<select data-size required disabled></select></label>'+
            '<label>Quantity<input type="number" min="1" max="10" value="1" required></label><button type="button">Remove</button>';
          const product=$("[data-product]",row),colour=$("[data-colour]",row),size=$("[data-size]",row);
          const reset=(select,text)=>{
            select.replaceChildren(new Option(text,""));
            select.disabled=true;
          };
          reset(product,"Choose a product");
          reset(colour,"Choose a colour");
          reset(size,"Choose a size");
          catalogue.forEach((p,i)=>{
            if(p.variants.some(v=>v.available))product.add(new Option(p.name,String(i)));
          });
          product.disabled=false;
          product.onchange=()=>{
            reset(colour,"Choose a colour");
            reset(size,"Choose a size");
            const variants=catalogue[product.value]?.variants||[];
            for(const name of new Set(variants.filter(v=>v.available).map(v=>v.colour))){
              colour.add(new Option(name,name));
            }
            colour.disabled=!variants.length;
            estimate();
          };
          colour.onchange=()=>{
            reset(size,"Choose a size");
            for(const v of catalogue[product.value].variants){
              if(v.available&&v.colour===colour.value)size.add(new Option(v.size+" · "+money(available.get(v.id)),v.id));
            }
            size.disabled=!colour.value;
            estimate();
          };
          replacement.insertBefore(row,replacement.querySelector("[data-add-replacement]"));
          row.querySelector("button").onclick=()=>{row.remove();estimate();};
          estimate();
        }
        async function showReplacement(){
          const exchange=form.elements.kind.value==="exchange";
          replacement.hidden=!exchange;
          if(!exchange){replacement.innerHTML="";estimate();return;}
          if(!replacement.children.length){
            replacement.textContent="Loading replacement products…";
            try{catalogue??=(await api("/catalog")).products;}
            catch(error){
              replacement.textContent="Couldn’t load replacement options. ";
              const retry=document.createElement("button");
              retry.type="button";retry.textContent="Try again";
              retry.onclick=()=>{replacement.replaceChildren();void showReplacement();};
              replacement.append(retry);return;
            }
            if(!form.isConnected||form.elements.kind.value!=="exchange"||replacement.children.length)return;
            for(const p of catalogue)for(const v of p.variants){
              if(v.available)available.set(v.id,Number(v.price_minor??p.price_minor));
            }
            if(!available.size){replacement.textContent="No replacements are available right now. Please try again later.";return;}
            replacement.innerHTML='<p>Choose the products for your replacement order. WA will confirm stock and the courier charge before approval.</p><button type="button" data-add-replacement>Add another product</button>';
            replacement.querySelector("button").onclick=addReplacement;
            addReplacement();
          }
        }
        form.addEventListener("input",event=>{
          if(event.target.matches("[data-return-item]"))syncPhotos();
          estimate();
        });
        form.elements.kind.addEventListener("change",()=>{
          const exchange=form.elements.kind.value==="exchange";
          $("#waRefundChoice",form).hidden=exchange;
          form.elements.refundMethod.disabled=exchange;
          void showReplacement();
        });
        form.addEventListener("submit",async event=>{
          event.preventDefault();
          const fields=new FormData(form);
          await run(async()=>{
            const choices=fields.get("kind")==="exchange"?chosenReplacement():[];
            if(fields.get("kind")==="exchange"&&(!choices.length||choices.length!==replacement.querySelectorAll("[data-replacement-row]").length)){
              throw Error("Choose a product, colour and size for each replacement.");
            }
            if(new Set(choices.map(line=>line.id)).size!==choices.length)throw Error("Use the quantity field for identical replacements.");
            const items=await itemsWithPhotos();
            if(!form.isConnected)return;
            await api("/account/returns",{method:"POST",body:JSON.stringify({
              requestId,orderId:order.id,kind:fields.get("kind"),reason:fields.get("reason"),
              refundMethod:fields.get("refundMethod")||undefined,
              eligibleCondition:fields.get("condition")==="on",items,replacement:choices,
            })});
            if(form.isConnected){panel.scrollTop=0;await renderReturns();}
          });
        });
        estimate();
      }
      picker.addEventListener("change",()=>void edit());
      void edit();
    }catch(error){
      if(loading.isConnected)content.innerHTML='<h3>Returns & exchanges</h3><p role="status">'+safe(error.message)+'</p>';
    }
  }
  async function open() {
    clearView();
    const started=generation;
    content.innerHTML='<p role="status">Opening WA Circle…</p>';
    showPanel();
    try{
      const [config,profile]=await Promise.allSettled([typeof window.WARequestCheckoutConfig==="function"?window.WARequestCheckoutConfig():api("/checkout/config"),api("/account/profile")]);
      if(generation!==started)return;
      if(config.status==="fulfilled")previewEnabled=Boolean(config.value.previewOrdersEnabled);
      if(profile.status==="rejected")throw profile.reason;
      await loadAccount(profile.value);
    }
    catch(error){if(generation!==started)return;if(error.status===401)authScreen("login");else authScreen("login",error.status===429?error.message:"Account service is currently unavailable. Please try again.");}
  }
  function close(){if(!root.classList.contains("open"))return;clearView();delete state.registration;accountOpener?.focus({preventScroll:true});root.inert=true;root.classList.remove("open");panel.setAttribute("aria-hidden","true");document.body.style.overflow="";}
  root.querySelectorAll("[data-account-close]").forEach(b=>b.addEventListener("click",close));
  let pendingOrders;
  root.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",async()=>{
    const tab=button.dataset.tab;
    if(!state.customer||state.busy||state.active===tab)return;
    const customer=state.customer;
    panel.scrollTop=0;
    state.active=tab;
    renderAccount();
    if(tab!=="orders")return;

    const request=pendingOrders?.customer===customer?pendingOrders:{
      customer,promise:api("/account/orders?limit=50&offset=0")
    };
    pendingOrders=request;
    const currentView=content.firstElementChild;
    try{
      const page=await request.promise;
      if(state.customer!==customer||!currentView?.isConnected)return;
      setOrderPage(page);
      if(state.active==="orders"&&currentView?.isConnected)renderOrders();
    }catch(error){
      if(state.customer!==customer||state.active!=="orders"||!currentView?.isConnected)return;
      if(error.status===401){authScreen("login","Your session has expired. Please sign in again.");return;}
      feedback("Order history could not be refreshed. Showing the last loaded statuses.","error");
    }finally{
      if(pendingOrders===request)pendingOrders=null;
    }
  }));
  $("#waSignOut",root).addEventListener("click",async event=>{
    const button=event.currentTarget,started=generation;
    button.disabled=true;
    try{
      await api("/auth/logout",{method:"POST"});
    }catch(error){
      if(started!==generation)return;
      if(error.status!==401){
        let status=$("#waAccountFeedback",content);
        if(!status){status=document.createElement("p");status.setAttribute("role","status");content.append(status);}
        status.textContent="Sign-out could not be confirmed. Please try again.";
        return;
      }
    }finally{button.disabled=false;}
    previewClaim=null;state.active="profile";
    authScreen("login","You have been signed out.");
  });
  panel.addEventListener("keydown",event=>{
    if(event.key!=="Tab")return;
    const controls=Array.from(panel.querySelectorAll("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)")).filter(el=>el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(first&&event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(last&&!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&root.classList.contains("open"))close();});
  document.querySelectorAll("[data-client-services]").forEach(link=>link.addEventListener("click",event=>{
    event.preventDefault();state.active="support";void open();
  }));
  const headerActions=document.querySelector(".header-actions");
  if(headerActions){const button=document.createElement("button");button.type="button";button.className="wa-account-trigger";button.textContent="Account";button.setAttribute("aria-label","Open customer account");button.addEventListener("click",open);headerActions.insertBefore(button,headerActions.firstChild);}
  const mobileNav=document.querySelector(".mobile-app-nav");
  if(mobileNav){const button=document.createElement("button");button.type="button";button.className="app-nav-item wa-mobile-account";button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21c.5-4.1 3.2-6.2 7.5-6.2"/></svg><span>Account</span>';button.addEventListener("click",open);mobileNav.appendChild(button);}
})();
