(() => {
"use strict";
const $ = (selector, root=document) => root.querySelector(selector);
const setTheme=dark=>{
  document.documentElement.dataset.theme=dark?"dark":"light";
  $("#adminTheme").textContent=dark?"Light mode":"Dark mode";
};
try{setTheme(localStorage.getItem("wa-theme")==="dark");}catch{setTheme(false);}
$("#adminTheme").onclick=()=>{
  setTheme(document.documentElement.dataset.theme!=="dark");
  try{localStorage.setItem("wa-theme",document.documentElement.dataset.theme);}catch{}
};
const API = window.WA_API_BASE || ((location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "http://127.0.0.1:4000" : "/api");
const state = {admin:null,customerOffset:0,orderOffset:0,limit:20,customerSearch:"",orderSearch:"",orderStatus:"",newsletterOffset:0,newsletterSearch:"",currentView:"overview"};
const escapeHtml = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const number = value => Number(value || 0).toLocaleString();
const money = (minor,currency) => {
  const amount = Number(minor || 0) / 100;
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency:currency || "PKR",maximumFractionDigits:2}).format(amount); }
  catch { return (currency || "") + " " + amount.toFixed(2); }
};
const date = value => value ? new Date(value).toLocaleString() : "—";
const notice = message => { const el=$("#notice"); el.textContent=message || ""; el.classList.toggle("show",Boolean(message)); };
async function api(path, options={}) {
  const headers=new Headers(options.headers);
  if(options.body != null && !headers.has("Content-Type"))headers.set("Content-Type","application/json");
  const session=state.admin;
  const response=await fetch(API+path,{credentials:"include",...options,headers});
  const body = await response.json().catch(()=>({}));
  if(session&&session!==state.admin)throw Error("Session closed.");
  if(session&&response.status===401&&path!=="/admin/logout")endSession();
  if (!response.ok) { const error = new Error(body.message || body.error || "The request could not be completed."); error.status=response.status; throw error; }
  return body;
}
function endSession(){
  clearRecovery();
  state.admin=null;
  $(".admin-shell").inert=true;
  $("#controlReview").close();
  // Drop rendered records, file references and closures before a different staff sign-in.
  $(".admin-shell").replaceChildren();
  location.reload();
}
window.addEventListener("pageshow",event=>{if(event.persisted&&state.admin)endSession();});
function showLogin(show) { if(show)$("#returnRequests").replaceChildren(); $(".admin-shell").inert=show; $("#loginScreen").classList.toggle("hidden",!show); }
const mobileWorkspace=$("#mobileWorkspace");
function syncMobileWorkspace(){
  const buttons=[...document.querySelectorAll(".side-nav [data-view]:not([hidden])")];
  mobileWorkspace.replaceChildren(...buttons.map(button=>{
    const label=button.cloneNode(true);
    label.querySelector("span")?.remove();
    return new Option(label.textContent.trim(),button.dataset.view);
  }));
  mobileWorkspace.value=state.currentView;
}
mobileWorkspace.addEventListener("change",()=>setView(mobileWorkspace.value));

const editSnapshots=new WeakMap();
const editForms=()=>[$("#editProductForm"),$("#editVariantForm")];
function editorSnapshot(form){
  return JSON.stringify([Array.from(new FormData(form)),form.readVariantChanges?.()]);
}
function editorHasChanges(form){
  return !form.hidden&&editSnapshots.has(form)&&editSnapshots.get(form)!==editorSnapshot(form);
}
function discardEditorChanges(forms=editForms()){
  if(forms.some(editorHasChanges)&&!window.confirm("Discard unsaved inventory changes?"))return false;
  forms.forEach(form=>{form.hidden=true;});
  if(forms.includes($("#editProductForm")))$("#productPhotoForm").hidden=true;
  return true;
}
window.addEventListener("beforeunload",event=>{
  if(!state.admin||(!editForms().some(editorHasChanges)&&!hasNewEdits&&!queuedPhotos.length&&!contentDirty&&!warehouse?.dirty()))return;
  event.preventDefault();
  event.returnValue="";
});

const warehouse=window.waStockroom?.({api,API,$,esc:escapeHtml,management:()=>management(),money,date,
  order(number){
    $("#orderSearch").value=state.orderSearch=number;
    $("#orderStatus").value=state.orderStatus="";
    state.orderOffset=0;
    setView("orders");void loadOrderDetail(number);
  }
});
function setView(name) {
  if(state.currentView==="marketing"&&campaignDirty){
    if(!confirm("Discard unsaved campaign edits?")){syncMobileWorkspace();return;}
    campaignDirty=false;
  }
  if(state.currentView==="warehouse"&&!warehouse?.leave()){syncMobileWorkspace();return;}
  if(state.currentView==="inventory"&&name!=="inventory"&&!discardEditorChanges()){
    syncMobileWorkspace();
    return;
  }
  if(state.currentView==="content"&&contentDirty){
    if(copyForm.inert||!confirm("Discard the unpublished website changes?")){syncMobileWorkspace();return;}
    contentDirty=false;
  }
  if(name!=="returns")$("#returnRequests").replaceChildren();
  state.currentView=name;
  syncMobileWorkspace();
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
  document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  const titles={overview:"Overview",operations:"Operations",customers:"Customers",inventory:"Inventory",warehouse:"Warehouse",orders:"Orders",returns:"Returns & exchanges",support:"Client Services",content:"Storefront copy",circle:"WA Circle",marketing:"Marketing",commercial:"Delivery & discounts",finance:"Finance",staff:"Staff access","activity":"Activity log",newsletter:"Newsletter"};
  $("#pageTitle").textContent=titles[name] || "Overview";
  notice("");
  if(name==="overview")void loadOverview();
  if(name==="operations")void loadOperations();
  if(name==="inventory") loadInventory();
  if(name==="warehouse")void warehouse?.open();
  if(name==="customers") loadCustomers();
  if(name==="orders") loadOrders();
  if(name==="returns") void loadReturns();
  if(name==="support") void loadSupportInbox();
  if(name==="content") void loadStorefrontEditor();
  if(name==="circle") void loadCircleSettings();
  if(name==="marketing")void loadMarketing();
  if(name==="commercial") void loadCommercial();
  if(name==="finance") void loadFinance();
  if(name==="staff") void loadStaff();
  if(name==="activity") loadActivity();
  if(name==="newsletter") loadNewsletter();
}
function status(value) { const v=String(value || "unknown"); return '<span class="status '+escapeHtml(v)+'">'+escapeHtml(v.replace(/_/g," "))+'</span>'; }
const management=()=>["owner","manager"].includes(state.admin?.role);
const visibleNumber=value=>value==null?"—":number(value);
const visibleMoney=value=>value==null?"—":Number(value)%100?money(value,"PKR"):new Intl.NumberFormat("en-PK").format(Number(value)/100);
let overviewVersion=0;
async function loadOverview(){
  const version=++overviewVersion;
  const current=()=>version===overviewVersion&&state.currentView==="overview"&&state.admin;
  const manager=management();
  const report=$("#reportStatus");
  report.textContent="Updating from preview records…";
  $("#refreshOverview").disabled=true;
  $("#overviewBody").hidden=true;
  $("#managementReport").hidden=!manager;
  $("#metricRevenue").closest("article").hidden=!manager;
  $("#returnsSummary").hidden=state.admin.role==="fulfilment";
  const get=path=>api("/admin/"+path).catch(()=>null);
  try{
    const [summary,latest,audit,operations]=await Promise.all([
      get("overview"),get("orders?limit=5&offset=0"),manager?get("audit-logs?limit=4&offset=0"):null,get("operations?scope=summary"),
    ]);
    if(!current())return;
    if(!summary)throw Error("Overview unavailable. Refresh to try again.");
    // During a rolling API deployment, never mislabel partial rankings or stale stock.
    const legacy=!summary.period;
    const period=summary.period;
    const [finance,customers,stock,requests]=await Promise.all([
      manager?get("finance?from="+(period?.from||monthStart())+"&to="+(period?.to||pakistanDate())+"&scope=summary"):null,
      legacy?get("customers?limit=1&offset=0"):null,
      legacy?get("inventory"):null,
      legacy&&state.admin.role!=="fulfilment"?get("returns"):null
    ]);
    if(!current())return;
    const inventory=stock?.inventory?.filter(v=>v.product_active&&v.variant_active);
    const count=summary.customers;
    const stats=summary.orders;
    const queue=summary.returns;
    const open=requests?.requests?.filter(r=>["requested","approved","received"].includes(r.status));
    $("#metricCustomers").textContent=visibleNumber(count?.total??customers?.pagination?.total);
    $("#growth").textContent=count?number(count.joined)+" joined in 30 days · "+number(count.previous)+" in prior 30":"Registered accounts";
    $("#metricOrders").textContent=visibleNumber(stats.total);
    $("#metricRevenue").textContent=visibleMoney(summary.revenue?.paidMinor);
    $("#metricPending").textContent=visibleNumber(stats.pendingPayment);
    $("#metricFulfilment").textContent=visibleNumber(stats.inFulfilment);
    $("#metricStock").textContent=visibleNumber(legacy?inventory?.reduce((n,r)=>n+Number(r.available_quantity),0):summary.inventory.availableUnits);
    $("#lowCount").textContent=visibleNumber(summary.inventory.low??inventory?.filter(v=>v.low_stock).length);
    $("#outCount").textContent=visibleNumber(summary.inventory.soldOut??inventory?.filter(v=>Number(v.available_quantity)<=0).length);
    $("#refundCount").textContent=visibleNumber(queue?.refunds??open?.filter(r=>r.kind==="refund").length);
    $("#exchangeCount").textContent=visibleNumber(queue?.exchanges??open?.filter(r=>r.kind==="exchange").length);
    $("#reviewCount").textContent=visibleNumber(queue?.review??open?.filter(r=>r.status==="requested").length);
    $("#inspectionCount").textContent=visibleNumber(queue?.inspection??open?.filter(r=>r.status==="received"&&r.inspection_passed==null).length);
    const recent=latest?.orders;
    $("#recentOrders").innerHTML=recent?.length?recent.map(o=>`<tr><td><button class="text-action" data-recent="${escapeHtml(o.order_number)}">${escapeHtml(o.order_number)}</button></td><td>${escapeHtml(o.customer_name||o.customer_email||"Guest")}</td><td>${status(o.status)}</td><td>${money(o.total_minor,o.currency)}</td></tr>`).join(""):`<tr><td colspan="4" class="empty-cell">${recent?"No orders have been recorded yet.":"Unable to load recent orders."}</td></tr>`;
    $("#recentOrders").querySelectorAll("button").forEach(b=>b.onclick=()=>{
      $("#orderSearch").value=state.orderSearch=b.dataset.recent;
      $("#orderStatus").value=state.orderStatus="";
      state.orderOffset=0;
      setView("orders");
      void loadOrderDetail(b.dataset.recent);
    });
    if(manager){
      const f=finance?.summary;
      $("#reportPeriod").textContent=(period?period.from+" – "+period.to:"Month to date")+" · Pakistan";
      $("#netRevenue").textContent=visibleMoney(f?.net_revenue);
      $("#operatingCost").textContent=visibleMoney(f?.expenses);
      $("#grossProfit").textContent=f?.gross_profit===null?"Incomplete costs":visibleMoney(f?.gross_profit);
      $("#netEstimate").textContent=f?.gross_profit==null||f?.expenses==null?"—":visibleMoney(BigInt(f.gross_profit)-BigInt(f.expenses));
      $("#leaders").innerHTML=summary.leaders?.map(row=>`<li><span>${escapeHtml(row.name)}</span><b>${number(row.units)} units</b></li>`).join("")||`<li>${legacy?"Rankings require the updated preview API.":"No net delivered units in this period."}</li>`;
      $("#overviewAudit").innerHTML=audit?.auditLogs?.map(row=>`<li><span>${escapeHtml(row.action.replace(/[_.]/g," "))}</span><small>${escapeHtml(date(row.created_at))}</small></li>`).join("")||`<li>${audit?"No activity recorded.":"Activity unavailable."}</li>`;
      $("#financeShortcut").onclick=()=>{
        financeFilter.elements.from.value=period?.from||monthStart();
        financeFilter.elements.to.value=period?.to||pakistanDate();
        setView("finance");
      };
    }
    overviewOperations(operations);
    $("#overviewBody").hidden=false;
    const stamp=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit"}).format(new Date());
    report.textContent=(!latest||manager&&(!finance||!audit)?"Some sections are unavailable. ":"")+(legacy?"Limited report · ":"")+"Updated "+stamp+" PKT";
  }catch(error){if(current())report.textContent=error.message;}
  finally{if(version===overviewVersion)$("#refreshOverview").disabled=false;}
}
let opsVersion=0,opsTaxRows=[];
const opsEsc=escapeHtml;
const opsOptions=(rows,display)=>rows.map(r=>'<option value="'+opsEsc(r.id)+'">'+opsEsc(display(r))+'</option>').join("");
function opsActions(container,rules){
  const priority=["payment","packing","delivery","failed","returns","replacement","refund","stock","orders","supplier","support","campaign","retention"];
  const open=(rules||[]).filter(r=>r.enabled&&r.count>0).sort((a,b)=>priority.indexOf(a.key)-priority.indexOf(b.key));
  container.innerHTML=open.length?open.map(r=>'<button class="row-action" type="button" data-ops-go="'+opsEsc(r.workspace)+'"><b>'+number(r.count)+'</b> '+opsEsc(r.label)+' ↗</button>').join(""):'<p>No enabled reminders currently due.</p>';
  container.querySelectorAll("button").forEach(b=>b.onclick=()=>setView(b.dataset.opsGo));
}
function overviewOperations(result){
  $("#overviewOperations").hidden=!result?.today;
  if(!result?.today)return;
  const t=result.today;
  $("#todayOps").innerHTML='<div class="ops-measures"><div>Orders today<strong>'+number(t.orders)+'</strong></div><div>Payment pending<strong>'+number(t.pending)+'</strong></div><div>Processing<strong>'+number(t.packing)+'</strong></div>'+(management()?'<div>Net delivery revenue today<strong>'+money(t.sales)+'</strong></div><div>Expenses today<strong>'+money(t.expenses)+'</strong></div><div>Supplier balance<strong>'+money(t.supplier)+'</strong></div>':'')+'</div>';
  opsActions($("#priorityOps"),result.rules);
  if(Number(t.overdue_tasks)>0){const b=document.createElement("button");b.className="row-action";b.textContent=number(t.overdue_tasks)+" overdue assigned tasks ↗";b.onclick=()=>setView("operations");$("#priorityOps").prepend(b);}
}
const opsRequest=(path,method,body)=>api("/admin/operations"+path,{method,body:JSON.stringify(body)});
async function opsSubmit(button,fn,refresh=true){
  button.disabled=true;
  try{const result=await fn();notice(result?.state?"Check: "+result.state:"Saved.");if(refresh&&state.currentView==="operations")await loadOperations();}
  catch(e){notice(e.message);}
  finally{button.disabled=false;}
}
function opsTable(headers,rows){
  return '<div class="table-wrap" tabindex="0" role="region" aria-label="'+opsEsc(headers.join(', '))+'"><table><thead><tr>'+headers.map(h=>'<th>'+opsEsc(h)+'</th>').join("")+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="'+headers.length+'">No records in this view.</td></tr>')+'</tbody></table></div>';
}
async function loadOperations(){
  const version=++opsVersion,current=()=>version===opsVersion&&state.currentView==="operations"&&state.admin;
  const feedback=$("#opsFeedback"), manager=management(),owner=state.admin?.role==="owner";
  feedback.textContent="Loading operational records…";
  $("#opsRulesPanel").hidden=!manager;
  $("#opsTaskForm").hidden=!manager;
  $("#opsInsightsPanel").hidden=$("#opsFinancePanel").hidden=true;
  $("#opsTaxExport").disabled=true;opsTaxRows=[];
  for(const id of ["opsAlerts","opsTasks","opsRules","opsHistory"])$("#"+id).replaceChildren();
  try{
    const d=await api("/admin/operations");
    if(!current())return;
    if(!Array.isArray(d.rules))throw Error("Operational preview API unavailable.");
    opsActions($("#opsAlerts"),d.rules);
    const taskForm=$("#opsTaskForm");
    taskForm.elements.assignee.innerHTML=opsOptions(d.staff||[],r=>r.email+" · "+r.role);
    $("#opsTasks").innerHTML=(d.tasks||[]).map(t=>'<article class="ops-record"><div><b>'+opsEsc(t.reference)+'</b> · '+opsEsc(t.workspace)+'<p>'+opsEsc(t.note)+'</p><small>'+opsEsc(t.assigned_email)+' · '+opsEsc(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",dateStyle:"medium",timeStyle:"short"}).format(new Date(t.due_at))+" PKT")+' · '+(t.completed_at?"Completed":new Date(t.due_at)<new Date()?"Overdue":"Open")+'</small>'+(t.completed_at?'<p>'+opsEsc(t.completion_note)+'</p>':'')+'</div><div><button class="row-action" data-task-go="'+opsEsc(t.workspace)+'">Open workspace ↗</button>'+(!t.completed_at?'<form data-task-id="'+opsEsc(t.id)+'"><label>Completion note<input name="note" required maxlength="500"></label><button class="row-action">Complete</button></form>':'')+'</div></article>').join("")||"<p>No assigned tasks.</p>";
    $("#opsTasks").querySelectorAll("[data-task-go]").forEach(b=>b.onclick=()=>setView(b.dataset.taskGo));
    $("#opsTasks").querySelectorAll("form").forEach(f=>f.onsubmit=e=>{e.preventDefault();void opsSubmit(f.querySelector("button"),()=>opsRequest("/task/"+f.dataset.taskId,"PATCH",{note:f.elements.note.value}));});
    if(manager){
      $("#opsRules").innerHTML=d.rules.map(r=>'<form class="ops-record" data-rule="'+opsEsc(r.key)+'"><div><strong>'+opsEsc(r.label)+'</strong><p>'+number(r.count)+' currently eligible</p></div><div class="ops-rule-controls"><label class="check-label"><input name="enabled" type="checkbox" '+(r.enabled?"checked":"")+(owner?"":" disabled")+'> Enabled</label><label>'+(['replacement','campaign'].includes(r.key)?"Hours ahead":"Hours elapsed")+'<input type="number" name="hours" min="1" max="2160" value="'+number(r.hours).replaceAll(",","")+'" '+(!owner||r.key==="stock"?"disabled":"")+' required></label>'+(owner?'<button class="row-action">Save rule</button>':'')+'</div></form>').join("");
      $("#opsRules").querySelectorAll("form").forEach(f=>f.onsubmit=e=>{e.preventDefault();const r=d.rules.find(r=>r.key===f.dataset.rule);void opsSubmit(f.querySelector("button"),()=>opsRequest("/rule","PATCH",{key:r.key,revision:r.revision,enabled:f.elements.enabled.checked,hours:Number(f.elements.hours.value)}));});
      $("#opsHistory").innerHTML=opsTable(["Hour (UTC)","State","Attempts","Failure code","Snapshot"],(d.history||[]).map(h=>[opsEsc(new Date(h.bucket).toISOString().slice(0,16).replace("T"," ")),status(h.state),number(h.attempts),opsEsc(h.failure_code||"—"),h.state==="success"?'<details><summary>Rule counts</summary>'+Object.entries(h.counts||{}).map(([key,value])=>'<p>'+opsEsc(d.rules.find(r=>r.key===key)?.label||key)+': '+number(value)+'</p>').join("")+'</details>':"—"]));
      const tax=$("#opsTaxForm");if(!tax.elements.from.value){tax.elements.from.value=monthStart();tax.elements.to.value=pakistanDate();}
      const results=await Promise.allSettled([api("/admin/operations/insights"),api("/admin/operations/finance?"+new URLSearchParams(new FormData(tax)))]);
      if(!current())return;
      $("#opsInsightsPanel").hidden=$("#opsFinancePanel").hidden=false;
      if(results[0].status==="fulfilled"){
        const i=results[0].value;
        $("#opsInsights").innerHTML=opsTable(["Product","Available","Reorder gap","30d units","Contribution*","Last movement"],(i.products||[]).map(p=>[opsEsc(p.name),number(p.available),number(p.shortage),number(p.units),visibleMoney(p.gross_before_adjustments),opsEsc(date(p.latest))]))+"<h4>Return & exchange patterns</h4>"+opsTable(["Kind","State","Requests"],(i.returns||[]).map(r=>[opsEsc(r.kind),opsEsc(r.status),number(r.requests)]))+"<h4>Delivered sales trend</h4>"+opsTable(["Day (PKT)","Purchases","Net merchandise"],(i.trends||[]).map(r=>[opsEsc(r.day),number(r.purchases),money(r.net_merchandise)]));
      }else $("#opsInsights").textContent="Insights unavailable.";
      if(results[1].status==="fulfilled")renderOpsFinance(results[1].value,owner);
      else {$("#opsEvidence").textContent="Finance evidence unavailable.";$("#opsMatches").replaceChildren();$("#opsTax").replaceChildren();$("#opsTaxExport").disabled=true;}
    }
    feedback.textContent="Updated from preview records.";
  }catch(e){if(current())feedback.textContent=e.message;}
}
$("#opsRefresh").onclick=()=>void loadOperations();
$("#opsScan").onclick=e=>void opsSubmit(e.currentTarget,()=>opsRequest("/scan","POST",{}));
let taskDraftId;
$("#opsTaskForm").onsubmit=e=>{
  e.preventDefault();const form=e.currentTarget,f=form.elements;
  taskDraftId||=crypto.randomUUID();
  void opsSubmit(form.querySelector("button"),async()=>{const result=await opsRequest("/task","POST",{id:taskDraftId,workspace:f.workspace.value,reference:f.reference.value,note:f.note.value,assignee:f.assignee.value,due:new Date(f.due.value+"+05:00").toISOString()});taskDraftId=null;form.reset();return result;});
};
function renderOpsFinance(data,owner){
  const docs=[...(data.expenses||[]).map(r=>({...r,kind:"expense",label:r.description})),...(data.invoices||[]).map(r=>({...r,kind:"invoice",label:r.reference}))];
  $("#opsEvidence").innerHTML="<h4>Private receipts & supplier invoices (latest 100 each)</h4>"+opsTable(["Record","Amount","Evidence"],docs.map(r=>[opsEsc(r.label),money(r.amount_minor),r.document?'<a class="row-action" href="'+API+'/admin/operations/document/'+opsEsc(r.document)+'" download>Download</a>':owner?'<form data-evidence="'+opsEsc(r.id)+'" data-kind="'+r.kind+'"><label>PDF, JPG or PNG<input type="file" accept="application/pdf,image/png,image/jpeg" required></label><button class="row-action">Attach</button></form>':"Not attached"]));
  $("#opsEvidence").querySelectorAll("form").forEach(f=>f.onsubmit=e=>{e.preventDefault();const file=f.querySelector("input").files[0];if(!file||file.size>2097152){notice("Select a file up to 2 MB.");return;}
    void opsSubmit(f.querySelector("button"),async()=>{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.readAsDataURL(file);});return opsRequest("/document","POST",{kind:f.dataset.kind,target:f.dataset.evidence,mime:file.type,data});});});
  $("#opsMatches").innerHTML="<h4>Simulated bank matching (latest 100 eligible receipts)</h4>"+opsTable(["Order","Recorded payment","Statement match"],(data.payments||[]).map(r=>[opsEsc(r.order_number),money(r.amount_minor),r.reference?opsEsc(r.reference+" · "+r.statement_date):owner?'<form data-match="'+opsEsc(r.id)+'"><label>Synthetic reference<input name="reference" required maxlength="100"></label><label>Statement amount (PKR)<input name="amount" type="number" min=".01" step=".01" required></label><label>Statement date<input name="date" type="date" required></label><button class="row-action">Match</button></form>':"Unmatched"]));
  $("#opsMatches").querySelectorAll("form").forEach(f=>f.onsubmit=e=>{e.preventDefault();if(!confirm("Record this simulated match? No payment will be moved."))return;void opsSubmit(f.querySelector("button"),()=>opsRequest("/match","POST",{payment:f.dataset.match,reference:f.elements.reference.value,amountMinor:Math.round(Number(f.elements.amount.value)*100),statementDate:f.elements.date.value}));});
  opsTaxRows=data.tax||[];
  $("#opsTax").innerHTML=opsTable(["Pakistan date","Delivered orders","Recorded tax (PKR)"],opsTaxRows.map(r=>[opsEsc(r.day),number(r.orders),money(r.recorded_tax_minor)]));
  $("#opsTaxExport").disabled=!opsTaxRows.length;
}
$("#opsTaxForm").onsubmit=e=>{e.preventDefault();void loadOperations();};
$("#opsTaxExport").onclick=()=>{
  const csv="pakistan_date,delivered_orders,recorded_tax_minor\n"+opsTaxRows.map(r=>[r.day,r.orders,r.recorded_tax_minor].join(",")).join("\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="wa-preview-recorded-tax.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

const pakistanDate=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Karachi"}).format(new Date());
const monthStart=()=>pakistanDate().slice(0,8)+"01";
$("#refreshOverview").onclick=()=>void loadOverview();
$("#reviewPending").onclick=()=>{
  state.orderStatus=$("#orderStatus").value="pending_payment";
  state.orderSearch=$("#orderSearch").value="";
  state.orderOffset=0;
  setView("orders");
};
$("#reviewLow").onclick=()=>{
  $("#inventorySearch").value="";
  $("#inventoryFilter").value="published-low";
  setView("inventory");
};
let inventoryCache=[];
async function loadInventory(){ $("#inventoryRows").innerHTML='<tr><td colspan="9" class="empty-cell">Loading inventory…</td></tr>';try{const d=await api("/admin/inventory");inventoryCache=d.inventory||[];populateRecommendations($("#productForm"));const p=new Map();inventoryCache.forEach(x=>p.set(x.product_id,{id:x.product_id,name:x.name}));$("#inventoryProducts").textContent=number(p.size);$("#inventoryVariants").textContent=number(inventoryCache.filter(x=>x.variant_id).length);$("#inventoryAvailable").textContent=number(inventoryCache.filter(x=>x.product_active&&x.variant_active).reduce((n,x)=>n+Number(x.available_quantity||0),0));$("#inventoryReserved").textContent=number(inventoryCache.reduce((n,x)=>n+Number(x.reserved_quantity||0),0));$("#inventoryLow").textContent=number(inventoryCache.filter(x=>x.product_active&&x.variant_active&&x.low_stock).length);$("#variantProduct").innerHTML=p.size?[...p.values()].map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join(""):'<option value="">Create a product first</option>';renderInventory();}catch(e){$("#inventoryRows").innerHTML='<tr><td colspan="9" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>';}}
function renderInventory(){const term=$("#inventorySearch").value.trim().toLowerCase(),f=$("#inventoryFilter").value;const rows=inventoryCache.filter(x=>[x.name,x.slug,x.sku,x.colour,x.size].some(v=>String(v||"").toLowerCase().includes(term))&&(f==="all"||(f==="published-low"&&x.product_active&&x.variant_active&&x.low_stock)||(f==="low"&&x.low_stock)||(f==="out"&&x.variant_id&&Number(x.available_quantity||0)===0)||(f==="reserved"&&x.variant_id&&Number(x.reserved_quantity||0)>0)||(f==="inactive"&&!x.product_active)));const displayedProducts=new Set();$("#inventoryRows").innerHTML=rows.length?rows.map(x=>{const firstRow=!displayedProducts.has(x.product_id);displayedProducts.add(x.product_id);if(!x.variant_id)return '<tr><td><b>'+escapeHtml(x.name)+'</b><small class="table-subline">No variants yet</small><button class="row-action" data-edit-product="'+escapeHtml(x.product_id)+'">Edit</button></td><td colspan="7">—</td><td><button class="row-action" data-product-status="'+escapeHtml(x.product_id)+'" data-active="'+String(!x.product_active)+'">'+(x.product_active?'Deactivate':'Activate')+'</button></td></tr>';const a=Number(x.available_quantity||0),s=!x.product_active?'Inactive':(!x.variant_active?'Variant inactive':(a===0?'Out of stock':(x.low_stock?'Low stock':'In stock')));return '<tr class="'+(x.low_stock?'low-stock-row':'')+'"><td><b>'+escapeHtml(x.name)+'</b><small class="table-subline">'+escapeHtml(x.sku)+'</small>'+(firstRow?'<button class="row-action" data-edit-product="'+escapeHtml(x.product_id)+'">Edit product</button> ':'')+'<button class="row-action" data-edit-variant="'+escapeHtml(x.variant_id)+'">Edit variant</button></td><td>'+escapeHtml(x.colour)+'</td><td>'+escapeHtml(x.size)+'</td><td>'+number(x.stock_on_hand)+'</td><td>'+number(x.reserved_quantity)+'</td><td><b>'+number(a)+'</b></td><td>'+number(x.low_stock_threshold)+'</td><td><span class="stock-pill '+(x.low_stock?'warning':(a===0?'danger':'good'))+'">'+escapeHtml(s)+'</span></td><td><form class="stock-adjust" data-stock-form="'+escapeHtml(x.variant_id)+'"><input name="stockOnHand" aria-label="New total stock quantity" title="New total units on hand; cannot be below reserved units" type="number" min="'+String(x.reserved_quantity)+'" value="'+String(x.stock_on_hand)+'" required><input name="reason" aria-label="Reason for stock adjustment" placeholder="Reason required (e.g. received 12)" minlength="5" maxlength="500" required><button>Save</button></form></td></tr>';}).join(""):'<tr><td colspan="9" class="empty-cell">No matching inventory records.</td></tr>';$("#inventoryRows").querySelectorAll("[data-stock-form]").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const v=new FormData(form),b=form.querySelector("button");b.disabled=true;try{await api("/admin/inventory/variants/"+encodeURIComponent(form.dataset.stockForm)+"/stock",{method:"PATCH",body:JSON.stringify({stockOnHand:Number(v.get("stockOnHand")),expectedStockOnHand:Number(form.elements.stockOnHand.defaultValue),reason:String(v.get("reason")).trim()})});notice("Stock updated and recorded in the admin activity log.");await loadInventory();}catch(err){notice(err.message);b.disabled=false;}}));$("#inventoryRows").querySelectorAll("[data-edit-product]").forEach(b=>b.addEventListener("click",()=>{const p=inventoryCache.find(x=>x.product_id===b.dataset.editProduct);if(!p||!discardEditorChanges())return;const f=$("#editProductForm");f.elements.productId.value=p.product_id;f.elements.name.value=p.name||"";f.elements.slug.value=p.slug||"";f.elements.category.value=p.category||"Unisex";f.elements.price.value=(Number(p.price_minor||0)/100).toFixed(2);f.elements.description.value=p.description||"";f.elements.imageUrls.value=(p.image_urls|| (p.image_url?[p.image_url]:[])).join("\n");f.elements.isActive.checked=Boolean(p.product_active);f.dataset.published=String(p.product_active);loadEditableProductFields(f,p);editSnapshots.set(f,editorSnapshot(f));f.hidden=false;showProductPhotos(p.product_id);f.scrollIntoView({behavior:"smooth",block:"center"});}));
if(management())$("#inventoryRows").querySelectorAll("[data-edit-product]").forEach(edit=>{
  const copy=document.createElement("button");
  copy.type="button";copy.className="row-action";copy.textContent="Duplicate";
  copy.onclick=()=>duplicateProduct(edit.dataset.editProduct);
  edit.after(copy);
});
$("#inventoryRows").querySelectorAll("[data-edit-variant]").forEach(button=>button.onclick=()=>{
 const row=inventoryCache.find(item=>item.variant_id===button.dataset.editVariant);
 if(row&&discardEditorChanges())openVariantEditor(row);
});
$("#inventoryRows").querySelectorAll("[data-product-status]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm(b.dataset.active==="true"?"Publish this product to the preview?":"Archive this product and hide it from the catalogue?"))return;b.disabled=true;try{await api("/admin/inventory/products/"+encodeURIComponent(b.dataset.productStatus)+"/status",{method:"PATCH",body:JSON.stringify({isActive:b.dataset.active==="true"})});notice("Product status updated.");await loadInventory();}catch(e){notice(e.message);b.disabled=false;}}));}
const optionalMinor=value=>value===""||value==null?null:Math.round(Number(value)*100);
function populateRecommendations(form,product){
  const options=new Map(inventoryCache.map(row=>[row.product_id,row.name]));
  for(const group of form.querySelectorAll("[data-recommendations]")){
    const name=group.dataset.recommendations;
    const selected=product?.specifications?.[name]||[];
    const keep=new Set(product?selected:Array.from(group.querySelectorAll("input:checked"),input=>input.value));
    group.replaceChildren();
    for(const [id,title] of options){
      if(id===product?.product_id)continue;
      const label=document.createElement("label"),input=document.createElement("input");
      input.type="checkbox";input.name=name;input.value=id;input.checked=keep.has(id);
      label.append(input,document.createTextNode(" "+title));group.append(label);
    }
  }
}
function readSpecifications(fields){
  const related=fields.getAll("related"),completeLook=fields.getAll("completeLook");
  if(related.length>6||completeLook.length>6)throw new Error("Choose up to six pieces in each recommendation group.");
  return {related,completeLook,fabric:fields.get("fabric"),gsm:fields.get("gsm")?Number(fields.get("gsm")):null,
    fit:fields.get("fit"),model:fields.get("model"),care:fields.get("care"),sizeGuide:fields.get("sizeGuide")};
}
function openVariantEditor(v){
  const form=$("#editVariantForm");
  form.elements.variantId.value=v.variant_id;
  form.elements.sku.value=v.sku;
  form.elements.colour.value=v.colour;
  form.elements.size.value=v.size;
  form.elements.lowStockThreshold.value=v.low_stock_threshold;
  form.elements.isActive.checked=Boolean(v.variant_active);
  form.elements.stockOnHand.value=v.stock_on_hand;
  form.elements.stockOnHand.min=v.reserved_quantity;
  form.dataset.expectedStock=v.stock_on_hand;
  form.elements.variantPrice.value=v.variant_price_minor==null?"":Number(v.variant_price_minor)/100;
  form.elements.cost.value=v.cost_minor==null?"":Number(v.cost_minor)/100;
  editSnapshots.set(form,editorSnapshot(form));
  form.hidden=false;
  form.scrollIntoView({block:"center"});
}
function loadEditableProductFields(form,product){
  populateRecommendations(form,product);
  for(const key of ["fabric","gsm","fit","model","care","sizeGuide"])form.elements[key].value=product.specifications?.[key]??"";
  const list=$("#editProductVariants");
  const rows=inventoryCache.filter(row=>row.product_id===product.product_id&&row.variant_id);
  list.replaceChildren();
  const records=[];
  const scopes=[];
  for (const variant of rows) {
    const section=document.createElement("details");
    const title=document.createElement("summary");
    title.textContent=variant.colour+" · "+variant.size+" · "+variant.sku;
    section.append(title);
    const fields=document.createElement("div");
    fields.className="form-grid";
    function field(labelText,value,attrs,options){
      const label=document.createElement("label");
      label.textContent=labelText;
      const input=document.createElement(options?"select":"input");
      if(options)input.replaceChildren(...options.map(x=>new Option(x,x)));
      Object.assign(input,attrs);
      input.value=value;
      label.append(input);
      fields.append(label);
      return input;
    }
    const sku=field("SKU",variant.sku,{minLength:3,maxLength:80,required:true});
    const colour=field("Colour",variant.colour,{minLength:2,maxLength:60,required:true});
    const size=field("Size",variant.size,{},["S","M","L","XL"]);
    const stock=field("Stock on hand",variant.stock_on_hand,{type:"number",min:variant.reserved_quantity,max:1000000,required:true});
    const currency={type:"number",min:0,max:1000000,step:"0.01"};
    const price=field("Selling price (PKR)",variant.variant_price_minor==null?"":Number(variant.variant_price_minor)/100,{...currency,placeholder:"Use product price"});
    const cost=field("Unit cost (PKR)",variant.cost_minor==null?"":Number(variant.cost_minor)/100,currency);
    const read=()=>({id:variant.variant_id,revision:variant.variant_revision,sku:sku.value.trim(),colour:colour.value.trim(),
      size:size.value,stockOnHand:stock.valueAsNumber,priceMinor:optionalMinor(price.value),costMinor:optionalMinor(cost.value)});
    records.push({read,original:JSON.stringify(read()),price,cost,colour:()=>colour.value.trim()});
    section.append(fields);
    list.append(section);
  }
  renderBulk(form,records);
  form.variantPreview=()=>records.map(item=>item.read());
  const photos=product.uploaded_photos||[];
  for(const photo of photos){
    const label=document.createElement("label");
    const thumb=document.createElement("img");
    thumb.src=API+"/admin/inventory/products/"+product.product_id+"/photos/"+photo.id;
    thumb.width=48;thumb.height=60;thumb.alt="";thumb.loading="lazy";
    label.dataset.savedPhotoAssignment = photo.id;
    label.append(thumb,document.createTextNode(" Gallery for "+photo.alt_text));
    const select=document.createElement("select");
    const original=photo.variant_id?"v:"+photo.variant_id:photo.colour?"c:"+photo.colour:"";
    function refresh(){
      const selected=select.options.length?select.value:original;
      const variants=records.map(item=>item.read());
      const colours=new Set(variants.map(v=>v.colour).filter(Boolean));
      if(selected.startsWith("c:"))colours.add(selected.slice(2));
      select.replaceChildren(new Option("General gallery",""),...[...colours].map(c=>new Option(c+" · all sizes","c:"+c)),
        ...variants.map(v=>new Option(v.colour+" · "+v.size,"v:"+v.id)));
      select.value=selected;
    }
    refresh();
    select.onfocus=refresh;
    scopes.push(()=>!label.isConnected||select.value===original?[]:[{id:photo.id,expectedColour:photo.colour,expectedVariant:photo.variant_id,
      colour:select.value.startsWith("c:")?select.value.slice(2):null,variantId:select.value.startsWith("v:")?select.value.slice(2):null}]);
    label.append(select);
    list.append(label);
  }
  form.readVariantChanges=()=>({variants:records.map(({read,original})=>({row:read(),original})).filter(({row,original})=>JSON.stringify(row)!==original).map(({row})=>row),
    assignments:scopes.flatMap(read=>read())});
}
const newProductForm=$("#productForm");
const newVariantRows=$("#newVariantRows");
const variantBuildFeedback=$("#variantBuildFeedback");
const variantSelection=()=>JSON.stringify([
  $("#newProductColours").value.trim(),
  Array.from(newProductForm.querySelectorAll("[data-new-size]:checked"),input=>input.value),
]);
const queuedPhotos=[];
const photoQueue=$("#newProductPhotoQueue");
const queueFeedback=$("#newProductPhotoFeedback");
const photoPicker=$("#newProductPhotos");
const supportedPhotoTypes=["image/jpeg","image/png","image/webp"];
function renderPhotoQueue(){
  const colours=[...new Set(Array.from(newVariantRows.rows,row=>row.dataset.colour))];
  photoQueue.replaceChildren();
  queuedPhotos.forEach((photo,index)=>{
    const row=document.createElement("div");
    row.className="queued-product-photo";
    row.draggable=true;
    row.innerHTML='<img alt="" width="80" height="80"><label>Image description<input required minlength="2" maxlength="160"></label>'+
      '<label>Photo colour<select></select></label><label>Photo size<select data-photo-size></select></label><div class="queued-photo-actions">'+
      '<button type="button" class="row-action" data-move="-1">Move up</button> '+
      '<button type="button" class="row-action" data-move="1">Move down</button> '+
      '<button type="button" class="row-action" data-remove>Remove</button></div>';
    row.querySelector("img").src=photo.url;
    const alt=row.querySelector("input"), colour=row.querySelector("select");
    alt.value=photo.alt;
    alt.oninput=()=>{photo.alt=alt.value;};
    colour.replaceChildren(new Option("General product photo",""),...colours.map(value=>new Option(value,value)));
    if(photo.colour&&!colours.includes(photo.colour))colour.add(new Option(photo.colour+" (regenerate or change) ",photo.colour));
    colour.value=photo.colour;
    const size=row.querySelector("[data-photo-size]");
    function loadSizes(){
      const sizes=Array.from(newVariantRows.rows).filter(variant=>variant.dataset.colour===photo.colour).map(variant=>variant.dataset.size);
      size.replaceChildren(new Option("All sizes",""),...sizes.map(value=>new Option(value,value)));
      if(photo.size&&!sizes.includes(photo.size))size.add(new Option(photo.size+" (regenerate or change)",photo.size));
      size.value=photo.size||"";
      size.disabled=!photo.colour;
    }
    loadSizes();
    colour.onchange=()=>{photo.colour=colour.value;photo.size="";loadSizes();};
    size.onchange=()=>{photo.size=size.value;};
    function move(to){
      if(to<0||to>=queuedPhotos.length||to===index)return;
      queuedPhotos.splice(index,1);
      queuedPhotos.splice(to,0,photo);
      renderPhotoQueue();
      photoQueue.children[to]?.querySelector("[data-move]")?.focus();
    }
    row.querySelectorAll("[data-move]").forEach(button=>{
      const to=index+Number(button.dataset.move);
      button.disabled=to<0||to>=queuedPhotos.length;
      button.onclick=()=>move(to);
    });
    row.ondragstart=event=>event.dataTransfer.setData("text/plain",String(index));
    row.ondragover=event=>event.preventDefault();
    row.ondrop=event=>{
      event.preventDefault();
      const source=event.dataTransfer.getData("text/plain");
      if(!/^\d+$/.test(source)||Number(source)>=queuedPhotos.length)return;
      const [entry]=queuedPhotos.splice(Number(source),1);
      queuedPhotos.splice(index,0,entry);
      renderPhotoQueue();
    };
    row.querySelector("[data-remove]").onclick=()=>{
      URL.revokeObjectURL(photo.url);
      queuedPhotos.splice(index,1);
      renderPhotoQueue();
    };
    photoQueue.append(row);
  });
}
photoPicker.onchange=()=>{
  queueFeedback.textContent="";
  for(const file of photoPicker.files){
    if(queuedPhotos.length>=6){queueFeedback.textContent="Add up to six photos to the initial draft, then save and add more (16 total).";break;}
    if(!supportedPhotoTypes.includes(file.type)||file.size>1_048_576||file.size<16){
      queueFeedback.textContent="Choose JPEG, PNG or WebP photos up to 1 MB each.";
      continue;
    }
    queuedPhotos.push({file,url:URL.createObjectURL(file),alt:"",colour:""});
  }
  photoPicker.value="";
  renderPhotoQueue();
};
function readCataloguePhoto(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(",")[1]);
    reader.onerror=()=>reject(new Error("The selected file could not be read."));
    reader.readAsDataURL(file);
  });
}
let generatedSelection="";
// New product drafts are private to this tab. Never persist costs, stock, files or staff data.
let saver, hasNewEdits=false, contentDirty=false;
const draftFields=["name","slug","description","category","price","fabric","gsm","fit","model","care","sizeGuide"];
const draftKey=()=>"wa:catalogue:"+state.admin.id;
function clearRecovery(){
  clearTimeout(saver);
  if(state.admin)try{sessionStorage.removeItem(draftKey());}catch{}
  hasNewEdits=false;
  $("#restoreDraft").hidden=true;
  $("#draftStatus").textContent="";
}
function recoverable(){
  if(!management()||!state.admin.id)return;
  try{$("#restoreDraft").hidden=!sessionStorage.getItem(draftKey());}catch{}
}
function saveDraft(){
  if(!management())return;
  hasNewEdits=true;
  const fields=Object.fromEntries(draftFields.map(key=>[key,newProductForm.elements[key].value]));
  try{
    if(!state.admin.id)throw Error("Administrator identity missing");
    sessionStorage.setItem(draftKey(),JSON.stringify({fields,selection:JSON.parse(variantSelection())}));
    $("#draftStatus").textContent="Product text, price and options saved in this tab. Save a draft to keep photos and variant edits.";
    $("#restoreDraft").hidden=true;
  }catch{$("#draftStatus").textContent="Tab storage unavailable. Save a draft before leaving.";}
}
function resetNew(){
  newProductForm.reset();
  $("[data-bulk-tools]",newProductForm).hidden=true;
  queuedPhotos.splice(0).forEach(photo=>URL.revokeObjectURL(photo.url));
  renderPhotoQueue();
  generatedSelection="";newVariantRows.replaceChildren();
  $("#newVariantTable").hidden=true;
  queueFeedback.textContent=variantBuildFeedback.textContent="";
  clearRecovery();
}
$("#discardDraft").onclick=()=>{
  if(confirm("Clear the new product, its unsaved photos and this tab’s draft?"))resetNew();
};
function startDraft(fields,colours,sizes){
  resetNew();
  for(const key of draftFields)newProductForm.elements[key].value=fields[key]??"";
  newProductForm.elements.isActive.checked=false;
  $("#newProductColours").value=colours;
  newProductForm.querySelectorAll("[data-new-size]").forEach(box=>box.checked=sizes.includes(box.value));
  if(colours&&sizes.length)$("#buildProductVariants").click();
  newProductForm.elements.name.focus();
}
$("#restoreDraft").onclick=()=>{
  try{
    const {fields,selection}=JSON.parse(sessionStorage.getItem(draftKey()));
    startDraft(fields,...selection);
    saveDraft();
    $("#draftStatus").textContent="Text draft restored. Review SKUs and re-enter stock, costs and photos before saving.";
  }catch{notice("Could not restore the draft in this tab.");}
};
newProductForm.addEventListener("input",()=>{
  hasNewEdits=true;
  clearTimeout(saver);
  saver=setTimeout(saveDraft,250);
});
function duplicateProduct(id){
  if(!management())return;
  const data=inventoryCache.filter(p=>p.product_id===id);
  const source=data[0],variants=data.filter(v=>v.variant_id);
  if(!source||!discardEditorChanges())return;
  if((hasNewEdits||!$("#restoreDraft").hidden||queuedPhotos.length)&&!confirm("Replace the current new product draft with a copy?"))return;
  const base=source.slug.slice(0,106).replace(/-+$/,"")+"-copy";
  let slug=base;
  for(let i=2;inventoryCache.some(p=>p.slug===slug);i++)slug=base+"-"+i;
  startDraft({...source.specifications,name:(source.name+" copy").slice(0,160),slug,
    description:source.description,category:source.category,price:Number(source.price_minor)/100},
    [...new Set(variants.map(v=>v.colour))].join(", "),variants.map(v=>v.size));
  populateRecommendations(newProductForm,source);
  // Retain sparse colour/size combinations without inventing sellable stock.
  const used=new Set(inventoryCache.map(v=>v.sku?.toUpperCase()));
  for(const row of [...newVariantRows.rows]){
    const v=variants.find(item=>item.colour===row.dataset.colour&&item.size===row.dataset.size);
    if(!v){row.remove();continue;}
    const sku=$("[data-sku]",row),baseSku=sku.value;
    for(let i=2;used.has(sku.value);i++)sku.value=baseSku+"-"+i;
    used.add(sku.value);
    for(const [key,amount] of [["price",v.variant_price_minor],["cost",v.cost_minor]]){
      row.querySelector("[data-"+key+"]").value=amount==null?"":Number(amount)/100;
    }
  }
  newVariantBulk();
  saveDraft();
  variantBuildFeedback.textContent="Unpublished copy · "+newVariantRows.rows.length+" options. Stock starts at zero. Review the new slug and SKUs, then add photos.";
}
function newVariantBulk(){
  renderBulk(newProductForm,Array.from(newVariantRows.rows,row=>({
    price:$("[data-price]",row),cost:$("[data-cost]",row),colour:()=>row.dataset.colour
  })));
}
function renderBulk(form,items){
  const area=$("[data-bulk-tools]",form);
  area.hidden=items.length<2;
  const colours=[...new Set(items.map(item=>item.colour()))];
  const picker=$("[data-bulk-colour]",area);
  picker.replaceChildren(new Option("All colours",""),...colours.map(c=>new Option(c,c)));
  const price=$("[data-bulk-price]",area),cost=$("[data-bulk-cost]",area);
  price.value=cost.value="";
  const message=$("[role=status]",area);
  message.textContent="";
  $("button",area).onclick=()=>{
    if(!price.value&&!cost.value){message.textContent="Enter a price or cost to apply.";return;}
    if(!price.reportValidity()||!cost.reportValidity())return;
    const rows=items.filter(item=>!picker.value||item.colour()===picker.value);
    if(!rows.length||!confirm("Change "+rows.length+" variant rows in this form? Review them before saving."))return;
    for(const row of rows){
      if(price.value)row.price.value=price.value;
      if(cost.value)row.cost.value=cost.value;
    }
    message.textContent=rows.length+" variants edited. Save the product to apply.";
    price.value=cost.value="";
    if(form===newProductForm)saveDraft();
  };
}
function showReview(title,lines,images=[]){
  const dialog=$("#controlReview");
  $("#reviewTitle").textContent=title;
  const body=$("#reviewBody");
  body.replaceChildren();
  for(const src of images){
    const img=document.createElement("img");img.src=src;img.alt="Product preview";body.append(img);
  }
  for(const [label,text] of lines){
    const group=document.createElement("div"),key=document.createElement("small"),value=document.createElement("p");
    key.textContent=label;value.textContent=text||"—";group.append(key,value);body.append(group);
  }
  dialog.showModal();
}
for(const form of [newProductForm,$("#editProductForm")]){
  const editor=form!==newProductForm;
  const last=editor?$("#editProductVariants"):$("#newVariantTable").closest(".table-wrap");
  last.insertAdjacentHTML("beforebegin",`<fieldset class="bulk-fields" data-bulk-tools hidden><legend>Bulk pricing · leave unchanged fields empty</legend>
    <label>Apply to<select data-bulk-colour></select></label>
    <label>New price (PKR)<input type="number" min="0" max="1000000" step="0.01" data-bulk-price></label>
    <label>New cost (PKR)<input type="number" min="0" max="1000000" step="0.01" data-bulk-cost></label>
    <button type="button" class="row-action">Apply to rows</button><p role="status"></p></fieldset>`);
  const preview=document.createElement("button");
  preview.className="row-action";preview.type="button";preview.textContent="Review product";
  form.querySelector('[type="submit"]').before(preview);
  preview.onclick=()=>{
    const f=form.elements;
    const images=editor?Array.from(form.querySelectorAll("[data-saved-photo-assignment] img"),i=>i.src):queuedPhotos.map(p=>p.url);
    const variants=editor?form.variantPreview():Array.from(newVariantRows.rows,r=>({colour:r.dataset.colour,size:r.dataset.size,stockOnHand:$("[data-stock]",r).value,priceMinor:optionalMinor($("[data-price]",r).value)}));
    showReview(f.name.value||"Product preview",[
      ["Visibility",f.isActive.checked?"Publish to preview on save":"Unpublished draft"],
      ["Collection",f.category.value],["Description",f.description.value],["Base price",visibleMoney(optionalMinor(f.price.value))],
      ["Fabric",[f.fabric.value,f.gsm.value&&f.gsm.value+" GSM"].filter(Boolean).join(" · ")],
      ["Fit",f.fit.value],["Model",f.model.value],["Care",f.care.value],["Size guide",f.sizeGuide.value],
      ...variants.map(v=>[v.colour+" / "+v.size,visibleMoney(v.priceMinor??optionalMinor(f.price.value))+" · "+v.stockOnHand+" on hand"])
    ],images);
  };
}

$("#buildProductVariants").addEventListener("click",()=>{
  const [colourEntry,sizes]=JSON.parse(variantSelection());
  const uniqueColours=new Map();
  for(const colour of colourEntry.split(",").map(value=>value.trim()).filter(Boolean)){
    uniqueColours.set(colour.toLowerCase(),colour);
  }
  const colours=[...uniqueColours.values()];
  const stock=$("#newProductStock");
  if(!colours.length||!sizes.length||colours.length*sizes.length>80||
     colours.some(colour=>colour.length<2||colour.length>60)||!stock.checkValidity()){
    variantBuildFeedback.textContent="Enter valid colours, choose sizes, and generate up to 80 variants.";
    return;
  }
  const stem=(newProductForm.elements.slug.value.trim()||"product").slice(0,49).toUpperCase();
  const existing=new Map(Array.from(newVariantRows.rows,row=>[
    JSON.stringify([row.dataset.colour,row.dataset.size]),
    {sku:row.querySelector("[data-sku]").value,stock:row.querySelector("[data-stock]").value,price:row.querySelector("[data-price]").value,cost:row.querySelector("[data-cost]").value},
  ]));
  newVariantRows.innerHTML=colours.flatMap((colour,index)=>sizes.map(size=>{
    const previous=existing.get(JSON.stringify([colour,size]));
    const sku=previous?.sku||stem+"-"+(index+1)+"-"+size;
    return '<tr data-colour="'+escapeHtml(colour)+'" data-size="'+escapeHtml(size)+'"><td>'+escapeHtml(colour)+'</td><td>'+size+
      '</td><td><input data-sku aria-label="'+escapeHtml(colour+" "+size+" SKU")+'" minlength="3" maxlength="80" required value="'+escapeHtml(sku)+
      '"></td><td><input data-stock aria-label="'+escapeHtml(colour+" "+size+" stock")+'" type="number" min="0" max="1000000" required value="'+
      escapeHtml(previous?.stock??stock.value)+'"></td>'+["price","cost"].map(field=>
      '<td><input data-'+field+' aria-label="'+escapeHtml(colour+" "+size+" "+field)+'" type="number" min="0" max="1000000" step=".01" value="'+escapeHtml(previous?.[field]??"")+'"></td>').join("")+'</tr>';
  })).join("");
  newVariantBulk();
  generatedSelection=variantSelection();
  renderPhotoQueue();
  $("#newVariantTable").hidden=false;
  variantBuildFeedback.textContent=colours.length*sizes.length+" variants ready.";
});
newProductForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const fields=new FormData(newProductForm),button=newProductForm.querySelector('button[type="submit"]');
  if(($("#newProductColours").value.trim()||newVariantRows.rows.length)&&generatedSelection!==variantSelection()){
    variantBuildFeedback.textContent="Generate variants for the current colours and sizes before saving.";
    return;
  }
  const variants=Array.from(newVariantRows.rows,row=>({
    colour:row.dataset.colour,size:row.dataset.size,sku:row.querySelector("[data-sku]").value.trim(),
    stockOnHand:Number(row.querySelector("[data-stock]").value),priceMinor:optionalMinor(row.querySelector("[data-price]").value),costMinor:optionalMinor(row.querySelector("[data-cost]").value),
  }));
  if(button.disabled)return;
  if(new Set(variants.map(row=>row.sku.toLowerCase())).size!==variants.length){
    variantBuildFeedback.textContent="Each option needs a unique SKU.";return;
  }
  if(queuedPhotos.some(photo=>photo.colour&&!variants.some(variant=>variant.colour===photo.colour&&(!photo.size||photo.size===variant.size)))){
    queueFeedback.textContent="Assign each photo to a colour and size included in the generated variants.";
    return;
  }
  button.disabled=true;
  try{
    const photos=await Promise.all(queuedPhotos.map(async photo=>({
      mime:photo.file.type,data:await readCataloguePhoto(photo.file),alt:photo.alt.trim(),colour:photo.colour||null,size:photo.size||null,
    })));
    const {product}=await api("/admin/inventory/products",{method:"POST",body:JSON.stringify({
      name:String(fields.get("name")).trim(),slug:String(fields.get("slug")).trim(),description:String(fields.get("description")||"").trim(),
      category:fields.get("category"),priceMinor:Math.round(Number(fields.get("price"))*100),currency:"PKR",
      imageUrls:String(fields.get("imageUrls")||"").split(/\r?\n/).map(value=>value.trim()).filter(Boolean),
      isActive:fields.get("isActive")==="on",variants,photos,specifications:readSpecifications(fields),
    })});
    queuedPhotos.splice(0).forEach(photo=>URL.revokeObjectURL(photo.url));
    renderPhotoQueue();
    queueFeedback.textContent="";
    newProductForm.reset();
    $("[data-bulk-tools]",newProductForm).hidden=true;
    clearRecovery();
    newVariantRows.replaceChildren();
    $("#newVariantTable").hidden=true;
    generatedSelection="";
    variantBuildFeedback.textContent="";
    notice("Product saved with "+product.variant_count+" variants and "+product.photo_count+" photos.");
    await loadInventory();
    showProductPhotos(product.id);
    $("#productPhotoForm").scrollIntoView({block:"center"});
  }catch(error){notice(error.message);}
  finally{button.disabled=false;}
});
$("#editProductForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,v=new FormData(f),b=f.querySelector("button[type=submit]");if(b.disabled)return;
if(f.dataset.published==="true"&&!f.elements.isActive.checked&&!confirm("Archive this product? It will be removed from the storefront. Existing orders are kept."))return;
b.disabled=true;try{await api("/admin/inventory/products/"+encodeURIComponent(v.get("productId")),{method:"PATCH",body:JSON.stringify({...f.readVariantChanges(),name:String(v.get("name")).trim(),slug:String(v.get("slug")).trim(),description:String(v.get("description")||"").trim(),category:v.get("category"),priceMinor:Math.round(Number(v.get("price"))*100),currency:"PKR",imageUrls:String(v.get("imageUrls")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean),isActive:v.get("isActive")==="on",specifications:readSpecifications(v)})});f.hidden=true;notice("Product details updated.");await loadInventory();}catch(err){notice(err.message);}finally{b.disabled=false;}});
$("#cancelProductEdit").addEventListener("click",()=>discardEditorChanges([$("#editProductForm")]));
$("#editVariantForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,v=new FormData(f),b=f.querySelector("button[type=submit]");b.disabled=true;try{await api("/admin/inventory/variants/"+encodeURIComponent(v.get("variantId")),{method:"PATCH",body:JSON.stringify({sku:String(v.get("sku")).trim(),colour:String(v.get("colour")).trim(),size:v.get("size"),lowStockThreshold:Number(v.get("lowStockThreshold")),isActive:v.get("isActive")==="on",priceMinor:optionalMinor(v.get("variantPrice")),costMinor:optionalMinor(v.get("cost")),stockOnHand:Number(v.get("stockOnHand")),expectedStockOnHand:Number(f.dataset.expectedStock)})});f.hidden=true;notice("Variant details and stock saved.");await loadInventory();}catch(err){notice(err.message);}finally{b.disabled=false;}});
$("#cancelVariantEdit").addEventListener("click",()=>discardEditorChanges([$("#editVariantForm")]));
$("#variantForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,v=new FormData(f),b=f.querySelector("button"),id=v.get("productId");b.disabled=true;try{await api("/admin/inventory/products/"+encodeURIComponent(id)+"/variants",{method:"POST",body:JSON.stringify({sku:String(v.get("sku")).trim(),colour:String(v.get("colour")).trim(),size:v.get("size"),stockOnHand:Number(v.get("stockOnHand")),lowStockThreshold:Number(v.get("lowStockThreshold"))})});f.reset();await loadInventory();$("#variantProduct").value=id;notice("Variant added to inventory.");}catch(e){notice(e.message);}finally{b.disabled=false;}});
$("#bulkStockForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const edits=[...$("#inventoryRows").querySelectorAll("[data-stock-form]")].flatMap(row=>{
    const stock=row.elements.stockOnHand;
    const expectedStockOnHand=Number(stock.defaultValue);
    return stock.valueAsNumber===expectedStockOnHand?[]:[{id:row.dataset.stockForm,stockOnHand:stock.valueAsNumber,expectedStockOnHand}];
  });
  if(!edits.length){notice("Change at least one visible stock quantity first.");return;}
  if(edits.length>80||edits.some(edit=>!Number.isInteger(edit.stockOnHand)||edit.stockOnHand<0||edit.stockOnHand>1000000)){
    notice("Enter valid whole-number counts for up to 80 visible variants.");return;
  }
  const button=form.querySelector("button");
  button.disabled=true;
  try{
    const result=await api("/admin/inventory/variants/bulk-stock",{method:"PATCH",body:JSON.stringify({reason:form.elements.reason.value,rows:edits})});
    form.reset();
    await loadInventory();
    notice("Stock saved for "+result.updated+" variants.");
  }catch(error){notice(error.message);}
  finally{button.disabled=false;}
});
$("#refreshInventory").addEventListener("click",loadInventory);$("#inventorySearch").addEventListener("input",renderInventory);$("#inventoryFilter").addEventListener("change",renderInventory);

let loadCustomersVersion=0;
async function loadCustomers() {
  const version=++loadCustomersVersion;
  $("#customerRows").innerHTML='<tr><td colspan="7" class="empty-cell">Loading customers…</td></tr>';
  try {
    const query=new URLSearchParams({segment:$("#crmSegment").value,search:state.customerSearch,limit:String(state.limit),offset:String(state.customerOffset)});
    const data=await api("/admin/customers?"+query.toString());
    if(version!==loadCustomersVersion||!state.admin)return;
    $("#customerRows").innerHTML=data.customers.length?data.customers.map(c=>'<tr><td><b>'+escapeHtml(c.full_name)+'</b><br>'+escapeHtml(c.segment||"")+'</td><td>'+escapeHtml(c.email)+'</td><td>'+number(c.order_count)+'</td><td>'+money(c.lifetime_order_value_minor,"PKR")+'</td><td>'+number(c.loyalty_points)+'</td><td>'+status(c.status)+'</td><td><button class="row-action" data-customer="'+escapeHtml(c.id)+'">View ↗</button></td></tr>').join(""):'<tr><td colspan="7" class="empty-cell">No matching customers found.</td></tr>';
    $("#customerPageInfo").textContent=(data.pagination.total?state.customerOffset+1:0)+"–"+Math.min(state.customerOffset+state.limit,data.pagination.total)+" of "+data.pagination.total;
    $("#customerPrev").disabled=state.customerOffset===0;
    $("#customerNext").disabled=state.customerOffset+state.limit>=data.pagination.total;
    $("#customerRows").querySelectorAll("[data-customer]").forEach(b=>b.addEventListener("click",()=>loadCustomerDetail(b.dataset.customer)));
  } catch(e) { if(version!==loadCustomersVersion||!state.admin)return;$("#customerRows").innerHTML='<tr><td colspan="7" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>'; }
}
async function loadCustomerWallet(panel,id,offset=0) {
  panel.textContent="Loading store-credit wallet…";
  const path="/admin/customers/"+encodeURIComponent(id)+"/store-credit";
  try {
    const wallet=await api(path+"?offset="+offset);
    if(!panel.isConnected)return;
    panel.innerHTML='<h3>Store credit</h3><p>Available: <b>'+money(wallet.balanceMinor)+'</b></p>'+
      (wallet.entries.length?'<ul>'+wallet.entries.map(entry=>'<li>'+escapeHtml(entry.kind+' · '+entry.source)+' · '+money(entry.deltaMinor)+' · '+escapeHtml(date(entry.created_at))+(entry.order_number?' · '+escapeHtml(entry.order_number):'')+'<br>'+escapeHtml(entry.reason)+'</li>').join("")+'</ul>':'<p>No wallet transactions on this page.</p>')+
      (offset?'<button type="button" class="row-action" data-credit-previous>Previous</button>':'')+
      (wallet.hasMore?'<button type="button" class="row-action" data-credit-next>Next</button>':'')+
      (wallet.enabled?'<form class="form-grid"><label>Action<select name="action"><option value="issue">Issue promotional credit</option><option value="add">Increase balance</option><option value="subtract">Reduce balance</option></select></label><label>Amount (PKR)<input type="number" name="amount" min="0.01" max="20000000" step="0.01" required></label><label>Reason<input name="reason" minlength="5" maxlength="500" required></label><button class="row-action" type="submit">Record adjustment</button><p role="status"></p></form>':'<p>Simulated credit issuance and redemption are disabled.</p>');
    $("[data-credit-previous]",panel)?.addEventListener("click",()=>void loadCustomerWallet(panel,id,offset-50));
    $("[data-credit-next]",panel)?.addEventListener("click",()=>void loadCustomerWallet(panel,id,offset+50));
    let attempt;
    $("form",panel)?.addEventListener("submit",async event=>{
      event.preventDefault();
      const form=event.currentTarget, fields=new FormData(form), button=$("button[type=submit]",form), report=$("[role=status]",form);
      const data={action:fields.get("action"),amountMinor:Math.round(Number(fields.get("amount"))*100),reason:String(fields.get("reason")).trim()};
      const fingerprint=JSON.stringify(data);
      if(!attempt||attempt.fingerprint!==fingerprint)attempt={fingerprint,id:crypto.randomUUID()};
      button.disabled=true;
      try {
        await api(path,{method:"POST",body:JSON.stringify({...data,operationId:attempt.id})});
        notice("Store-credit adjustment recorded.");
        await loadCustomerWallet(panel,id);
      }catch(error){report.textContent=error.message;button.disabled=false;}
    });
  }catch(error){panel.textContent=error.message;}
}
let loadCustomerDetailVersion=0;
async function loadCustomerDetail(id) {
  const version=++loadCustomerDetailVersion;
  const panel=$("#customerDetail"); panel.hidden=false; panel.innerHTML='<p class="empty-cell">Loading customer record…</p>';
  try {
    const data=await api("/admin/customers/"+encodeURIComponent(id));
    if(version!==loadCustomerDetailVersion||!state.admin)return;
    const c=data.customer;
    panel.innerHTML='<div class="detail-head"><div><p class="eyebrow">CUSTOMER RECORD</p><h3>'+escapeHtml(c.full_name)+'</h3><p>'+escapeHtml(c.email)+'</p></div><button class="detail-close" id="closeCustomerDetail">Close ×</button></div><div class="detail-grid"><div class="detail-item"><small>ACCOUNT STATUS</small><b>'+status(c.status)+'</b></div><div class="detail-item"><small>PHONE</small><b>'+escapeHtml(c.phone || "Not provided")+'</b></div><div class="detail-item"><small>MEMBER SINCE</small><b>'+escapeHtml(date(c.created_at))+'</b></div><div class="detail-item"><small>ORDERS</small><b>'+number(data.orders.length)+'</b></div><div class="detail-item"><small>LOYALTY BALANCE</small><b>'+number(data.loyalty && data.loyalty.points_balance)+' points</b></div><div class="detail-item"><small>EMAIL VERIFIED</small><b>'+escapeHtml(c.email_verified_at?"Yes":"No")+'</b></div></div><h3 style="margin:22px 0 10px">Recent orders</h3><div class="table-wrap"><table><thead><tr><th>ORDER</th><th>DATE</th><th>STATUS</th><th>TOTAL</th></tr></thead><tbody>'+(data.orders.length?data.orders.map(o=>'<tr><td>'+escapeHtml(o.order_number)+'</td><td>'+escapeHtml(date(o.placed_at))+'</td><td>'+status(o.status)+'</td><td>'+money(o.total_minor,o.currency)+'</td></tr>').join(""):'<tr><td colspan="4" class="empty-cell">No orders linked to this account.</td></tr>')+'</tbody></table></div>';
    if(state.admin?.role==="owner"){
      const wallet=document.createElement("section");
      wallet.className="return-request";
      panel.append(wallet);
      void loadCustomerWallet(wallet,id);
    }
    if(data.metrics){
      const m=data.metrics,crm=document.createElement("section");
      crm.className="crm-record";
      crm.innerHTML='<h3>Purchase history</h3><p>'+escapeHtml(m.segment)+' · '+number(m.frequency)+' delivered · '+money(m.lifetime)+' lifetime value · Last purchase '+escapeHtml(m.last_day||"—")+' · '+number(m.saved)+' saved pieces</p>'+
        '<h3>Recent service requests</h3>'+((data.service||[]).map(t=>'<p>'+escapeHtml(t.subject)+' · '+escapeHtml(t.status)+' · '+escapeHtml(date(t.updated_at))+'</p>').join("")||'<p>No service requests.</p>');
      if(data.notes){
        crm.innerHTML+='<h3>Private management notes</h3>'+data.notes.map(n=>'<p>'+escapeHtml(n.reason)+' · '+escapeHtml(date(n.created_at))+'</p>').join("")+
          '<form class="inventory-form"><label>Internal note · exclude sensitive details<textarea maxlength="400" minlength="3" required></textarea></label><button class="row-action">Save note</button><p role="status"></p></form>';
        let key=crypto.randomUUID();
        const form=$("form",crm);
        $("textarea",form).oninput=()=>{key=crypto.randomUUID();};
        form.onsubmit=async e=>{
          e.preventDefault();const button=$("button",form);button.disabled=true;
          try{
            await api("/admin/customers/"+encodeURIComponent(id)+"/notes",{method:"POST",body:JSON.stringify({id:key,note:$("textarea",form).value})});
            if(version===loadCustomerDetailVersion&&!panel.hidden)await loadCustomerDetail(id);
          }catch(error){$('[role="status"]',form).textContent=error.message;}
          finally{button.disabled=false;}
        };
      }
      $(".detail-grid",panel).after(crm);
    }
    $("#closeCustomerDetail").addEventListener("click",()=>panel.hidden=true);
  } catch(e) { if(version!==loadCustomerDetailVersion||!state.admin)return;panel.innerHTML='<p class="empty-cell">'+escapeHtml(e.message)+'</p>'; }
}
let loadOrdersVersion=0;
async function loadOrders() {
  const version=++loadOrdersVersion;
  $("#orderRows").innerHTML='<tr><td colspan="7" class="empty-cell">Loading orders…</td></tr>';
  try {
    const query=new URLSearchParams({search:state.orderSearch,limit:String(state.limit),offset:String(state.orderOffset)});
    if(state.orderStatus) query.set("status",state.orderStatus);
    const data=await api("/admin/orders?"+query.toString());
    if(version!==loadOrdersVersion||!state.admin)return;
    $("#orderRows").innerHTML=data.orders.length?data.orders.map(o=>'<tr><td><b>'+escapeHtml(o.order_number)+'</b></td><td>'+escapeHtml(o.customer_name || o.customer_email || "Guest")+'</td><td>'+escapeHtml(date(o.placed_at))+'</td><td>'+status(o.status)+'</td><td>'+status(o.payment_status)+'</td><td>'+money(o.total_minor,o.currency)+'</td><td><button class="row-action" data-order="'+escapeHtml(o.order_number)+'">Details ↗</button></td></tr>').join(""):'<tr><td colspan="7" class="empty-cell">No matching orders found.</td></tr>';
    $("#orderPageInfo").textContent=(data.pagination.total?state.orderOffset+1:0)+"–"+Math.min(state.orderOffset+state.limit,data.pagination.total)+" of "+data.pagination.total;
    $("#orderPrev").disabled=state.orderOffset===0;
    $("#orderNext").disabled=state.orderOffset+state.limit>=data.pagination.total;
    $("#orderRows").querySelectorAll("[data-order]").forEach(b=>b.addEventListener("click",()=>loadOrderDetail(b.dataset.order)));
  } catch(e) { if(version!==loadOrdersVersion||!state.admin)return;$("#orderRows").innerHTML='<tr><td colspan="7" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>'; }
}
let loadOrderDetailVersion=0;
async function loadOrderDetail(orderNumber) {
  const version=++loadOrderDetailVersion;
  const panel=$("#orderDetail"); panel.hidden=false; panel.innerHTML='<p class="empty-cell">Loading order…</p>';
  try {
    const data=await api("/admin/orders/"+encodeURIComponent(orderNumber));
    if(version!==loadOrderDetailVersion||!state.admin)return;
    const o=data.order;
    let receiptActions="";
    if(o.payment_method==="bank_transfer"&&state.admin.role!=="fulfilment"){
      const statusCopy={pending:"Receipt awaiting review.",approved:"Receipt approved.",rejected:"Receipt rejected. The customer can upload a replacement."};
      receiptActions='<p class="table-subline">'+(statusCopy[o.receipt_status]||"Waiting for the customer to upload a payment screenshot.")+'</p>';
      if(o.receipt_status){
        receiptActions+='<button class="row-action" id="viewTransferProof" type="button">View payment screenshot ↗</button><div id="transferProofPreview"></div>';
      }
      if(management()&&o.status==="pending_payment"&&o.receipt_status==="pending"){
        receiptActions+='<button class="row-action" id="approveTransfer" type="button">Approve payment</button><button class="row-action" id="rejectTransfer" type="button">Reject proof</button>';
      }
    }
    panel.innerHTML='<div class="detail-head"><div><p class="eyebrow">ORDER DETAILS</p><h3>'+escapeHtml(o.order_number)+'</h3><p>'+escapeHtml(o.customer_name || o.customer_email || "Guest")+'</p></div><button class="detail-close" id="closeOrderDetail">Close ×</button></div><div class="detail-grid"><div class="detail-item"><small>ORDER STATUS</small><b>'+status(o.status)+'</b></div><div class="detail-item"><small>PAYMENT STATUS</small><b>'+status(o.payment_status)+'</b></div><div class="detail-item"><small>AMOUNT PAYABLE</small><b>'+money(o.total_minor,o.currency)+'</b></div>'+(Number(o.store_credit_minor)>0?'<div class="detail-item"><small>STORE CREDIT APPLIED</small><b>'+money(o.store_credit_minor,o.currency)+'</b></div>':"")+'<div class="detail-item"><small>PAYMENT METHOD</small><b>'+escapeHtml(o.payment_method||"Not recorded")+'</b></div><div class="detail-item"><small>DELIVERY CHARGE</small><b>'+(o.shipping_quote_required?"To be confirmed":money(o.shipping_minor,o.currency))+'</b></div><div class="detail-item"><small>DISCOUNT</small><b>'+money(o.discount_minor,o.currency)+'</b></div>'+(o.delivery_estimate?'<div class="detail-item"><small>ESTIMATED DELIVERY</small><b>'+escapeHtml(o.delivery_estimate)+'</b></div>':'')+'<div class="detail-item"><small>PLACED</small><b>'+escapeHtml(date(o.placed_at))+'</b></div></div><div class="order-payment-actions">'+receiptActions+'</div><div class="order-payment-actions"><p class="table-subline">'+(o.order_number.startsWith("WAT-")?"Simulated fulfilment · no shipment or payment collection":"Order fulfilment")+'</p>'+(o.status==="pending_payment"?'<button class="row-action" data-order-status="cancelled" type="button">Cancel order</button>':o.status==="confirmed"?'<button class="row-action" data-order-status="processing" type="button">Mark processing</button><button class="row-action" data-order-status="cancelled" type="button">Cancel order</button>':o.status==="processing"?'<button class="row-action" data-order-status="shipped" type="button">Mark shipped</button><button class="row-action" data-order-status="cancelled" type="button">Cancel order</button>':o.status==="shipped"?'<button class="row-action" data-order-status="delivered" type="button">Mark delivered</button>':'<span class="table-subline">No further fulfilment actions.</span>')+'</div><h3 style="margin:22px 0 10px">Items</h3><div class="table-wrap"><table><thead><tr><th>PRODUCT</th><th>SKU</th><th>SIZE</th><th>COLOUR</th><th>QTY</th><th>LINE TOTAL</th></tr></thead><tbody>'+(data.items.length?data.items.map(i=>'<tr><td>'+escapeHtml(i.product_name_snapshot)+'</td><td>'+escapeHtml(i.sku_snapshot || "—")+'</td><td>'+escapeHtml(i.size_snapshot || "—")+'</td><td>'+escapeHtml(i.color_snapshot || "—")+'</td><td>'+number(i.quantity)+'</td><td>'+money(i.line_total_minor,o.currency)+'</td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">No line items recorded.</td></tr>')+'</tbody></table></div>';
    if(state.admin.role==="support")panel.querySelectorAll("[data-order-status]").forEach(b=>b.remove());
    if(management()&&Array.isArray(data.notes)){
      const notes=document.createElement("section");
      notes.className="ops-notes";
      notes.innerHTML='<h3>Internal notes</h3><p>Owners and managers only. Keep payment and customer details out of notes.</p>'+
        data.notes.map(n=>'<p><small>'+escapeHtml(date(n.created_at))+'</small><br>'+escapeHtml(n.body)+'</p>').join("")+
        '<form><label>New note<textarea required minlength="2" maxlength="500"></textarea></label><button class="row-action">Add note</button><p role="status"></p></form>';
      panel.append(notes);
      const form=$("form",notes),id=crypto.randomUUID();
      form.onsubmit=async event=>{
        event.preventDefault();
        const button=$("button",form);
        if(button.disabled)return;
        button.disabled=true;
        try{
          await api("/admin/orders/"+encodeURIComponent(orderNumber)+"/notes",{method:"POST",body:JSON.stringify({id,body:$("textarea",form).value})});
          if(form.isConnected)await loadOrderDetail(orderNumber);
        }catch(error){$("[role=status]",form).textContent=error.message;button.disabled=false;}
      };
    }
    const address=o.shipping_address_snapshot||{};
    const deliveryLines=[address.addressLine1,address.addressLine2,
      [address.city,address.region,address.postalCode].filter(Boolean).join(", "),
      address.countryCode].filter(Boolean);
    const delivery=document.createElement("section");
    delivery.innerHTML='<h3>Delivery details</h3><p>'+ (o.customer_id?'Linked to WA Circle':'Guest order')+
      '</p><div class="detail-grid">'+[
        ["Recipient",address.recipientName],["Phone",address.phone],["Order email",o.guest_email],
        ["Delivery address",deliveryLines.join("\n")]
      ].map(([label,value])=>'<div class="detail-item"><small>'+label+'</small><b style="white-space:pre-line;overflow-wrap:anywhere">'+escapeHtml(value||"Not recorded")+'</b></div>').join("")+
      '</div><div class="order-payment-actions"></div><p role="status"></p>';
    const copyStatus=delivery.querySelector('[role="status"]');
    for(const [label,value] of [["Copy phone number",address.phone],["Copy delivery address",deliveryLines.join("\n")]]){
      if(!value)continue;
      const button=document.createElement("button");
      button.type="button";
      button.className="row-action";
      button.textContent=label;
      button.addEventListener("click",async()=>{
        try{
          await navigator.clipboard.writeText(value);
          copyStatus.textContent="Copied.";
        }catch{
          copyStatus.textContent="Could not copy. Select and copy the details manually.";
        }
      });
      delivery.querySelector(".order-payment-actions").append(button);
    }
    for(const [label,amount] of [["Refund recorded",o.refunded_minor],["Return settled to WA Circle",o.return_credit_minor]]){
      if(Number(amount)<=0||!amount)continue;
      const summary=document.createElement("p");
      summary.textContent=label+" · "+money(amount,o.currency);
      delivery.append(summary);
    }
    panel.querySelector(".detail-grid").after(delivery);
    if(warehouse&&state.admin.role!=="support"&&"warehouse_stage" in o&&["processing","shipped"].includes(o.status)){
      const stage=o.warehouse_stage;
      if(o.status==="processing"&&stage!=="packed")panel.querySelector('[data-order-status="shipped"]')?.remove();
      if(o.status==="shipped"&&stage)panel.querySelector('[data-order-status="delivered"]')?.remove();
      const button=document.createElement("button");
      button.className="row-action";
      button.textContent="Open warehouse · "+(stage||o.status).replaceAll("_"," ")+" ↗";
      button.onclick=()=>{warehouse.focus(orderNumber);setView("warehouse");};
      delivery.prepend(button);
    }
    if(o.status==="processing"){
      const dispatch=panel.querySelector('[data-order-status="shipped"]');
      if(dispatch){
        dispatch.insertAdjacentHTML("beforebegin",'<div class="dispatch-fields"><label>Courier <input id="dispatchCourier" maxlength="80"></label><label>Tracking number <input id="dispatchTracking" maxlength="100"></label></div>');
      }
    }
    if(o.courier_name&&o.tracking_number){
      const delivery=document.createElement("p");
      delivery.textContent="Courier: "+o.courier_name+" · Tracking: "+o.tracking_number;
      panel.querySelector(".detail-grid").after(delivery);
    }
    $("#closeOrderDetail").addEventListener("click",()=>panel.hidden=true);
    const proofButton=$("#viewTransferProof");
    if(proofButton)proofButton.addEventListener("click",async()=>{
      const preview=$("#transferProofPreview");
      proofButton.disabled=true;
      preview.textContent="Loading receipt…";
      try{
        const response=await fetch(API+"/admin/orders/"+encodeURIComponent(orderNumber)+"/bank-transfer-proof",{credentials:"include"});
        if(response.status===401)return endSession();
        if(!response.ok)throw new Error("No transfer proof is available.");
        const blob=await response.blob(),url=URL.createObjectURL(blob);
        const download=document.createElement("a");
        download.href=url;
        download.download=response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1]||"payment-receipt";
        download.textContent="Download receipt";
        preview.replaceChildren(download);
        if(["image/png","image/jpeg","image/webp"].includes(blob.type)){
          const image=document.createElement("img");
          image.src=url;
          image.alt="Uploaded payment screenshot";
          image.style.display="block";
          image.style.maxWidth="100%";
          preview.prepend(image);
        }
        setTimeout(()=>URL.revokeObjectURL(url),300000);
      }catch(error){preview.textContent=error.message;}
      finally{proofButton.disabled=false;}
    });
    panel.querySelectorAll("[data-order-status]").forEach(action=>action.addEventListener("click",async()=>{const next=action.dataset.orderStatus;const courier=$("#dispatchCourier",panel)?.value.trim(),trackingNumber=$("#dispatchTracking",panel)?.value.trim();
      const tracking=next==="shipped"&&(courier||trackingNumber)?{courier,number:trackingNumber}:undefined;
      if(tracking&&(!courier||!trackingNumber)){notice("Enter both the courier and tracking number, or leave both blank.");return;}
      const promptText=next==="cancelled"?"Reason for cancelling this order:":"Operational note for this status change:";const reason=window.prompt(promptText);if(!reason||reason.trim().length<5)return;action.disabled=true;try{await api("/admin/orders/"+encodeURIComponent(orderNumber)+"/status",{method:"PATCH",body:JSON.stringify({status:next,reason:reason.trim(),tracking})});notice(next==="shipped"?"Order marked shipped. COD stock has been deducted from available inventory.":next==="cancelled"?"Order cancelled and reserved stock released.":"Order status updated.");await loadOrders();await loadOrderDetail(orderNumber);if(state.currentView==="inventory")await loadInventory();}catch(error){notice(error.message);}finally{action.disabled=false;}}));
    for(const [kind,label] of [["invoice","Download invoice"],["packing-slip","Download packing slip"]]){
      const link=document.createElement("a");
      link.className="row-action";
      link.href=API+"/admin/orders/"+encodeURIComponent(orderNumber)+"/documents/"+kind;
      link.textContent=label;
      panel.querySelector(".order-payment-actions").append(link);
    }
    for(const [id,decision] of [["approveTransfer","approve"],["rejectTransfer","reject"]]){const action=$("#"+id);if(action)action.addEventListener("click",async()=>{const reason=window.prompt(decision==="approve"?"Enter the bank transaction reference or verification note:":"Enter the reason for rejecting this receipt:");if(!reason||reason.trim().length<5)return;action.disabled=true;try{await api("/admin/orders/"+encodeURIComponent(orderNumber)+"/bank-transfer-review",{method:"PATCH",body:JSON.stringify({decision,reason:reason.trim()})});notice(decision==="approve"?"Payment approved and inventory committed.":"Receipt rejected. The customer can submit a replacement.");await loadOrders();await loadOrderDetail(orderNumber);}catch(error){notice(error.message);}finally{action.disabled=false;}});}
  } catch(e) { if(version!==loadOrderDetailVersion||!state.admin)return;panel.innerHTML='<p class="empty-cell">'+escapeHtml(e.message)+'</p>'; }
}
const expiryPolicyForm=$("#replacementExpiryPolicy");
async function loadExpiryPolicy(){
  expiryPolicyForm.hidden=true;
  if(state.admin?.role!=="owner")return;
  try{
    const policy=await api("/admin/replacement-expiry");
    expiryPolicyForm.elements.enabled.checked=policy.enabled;
    expiryPolicyForm.elements.hours.value=policy.hours;
    expiryPolicyForm.hidden=false;
  }catch(error){notice(error.message);}
}
expiryPolicyForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const {enabled,hours}=expiryPolicyForm.elements;
  const button=$("button[type=submit]",expiryPolicyForm), result=$("[role=status]",expiryPolicyForm);
  button.disabled=true;
  try{
    await api("/admin/replacement-expiry",{method:"PATCH",body:JSON.stringify({enabled:enabled.checked,hours:hours.valueAsNumber})});
    result.textContent="Expiry policy saved.";
  }catch(error){result.textContent=error.message;}
  finally{button.disabled=false;}
});
async function loadReturns(){
  void loadExpiryPolicy();
  const panel=$("#returnRequests");
  panel.textContent="Loading requests…";
  try{
    const {requests,creditSettlement}=await api("/admin/returns");
    panel.innerHTML=requests.length?requests.map(item=>{
      const exchange=item.kind==="exchange";
      const editable=["owner","manager"].includes(state.admin?.role);
      const hasRefund=Number(item.refund_minor)>0;
      const owner=state.admin?.role==="owner";
      const canSettleCredit=item.refund_method!=="money"&&!item.bank_required&&owner&&hasRefund&&(exchange?creditSettlement?.exchange_to_credit:creditSettlement?.refund_to_credit);
      const available={
        requested:["approve","decline"],approved:["receive"],
        received:item.inspection_passed===null?["inspect_pass","inspect_fail"]:
          !item.inspection_passed?[]:
          hasRefund?(owner?[item.refund_authorized_at?"complete":"authorize_refund"]:[]):["complete"],
      }[item.status]||[];
      const labels={approve:exchange?"Approve and create replacement":"Approve return",decline:"Decline request",receive:"Record parcel received",inspect_pass:"Pass physical inspection",inspect_fail:"Fail physical inspection",authorize_refund:"Authorize simulated refund",complete:hasRefund?"Record simulated refund":exchange?"Complete exchange":"Complete return"};
      const products=item.items.map(line=>'<li>'+escapeHtml(line.name+' · '+(line.colour||"")+' '+(line.size||"")+' × '+line.quantity)+' · '+money(line.creditMinor)+'</li>').join("");
      const replacements=item.replacement_items.map(line=>'<li>'+escapeHtml(line.name+' · '+line.colour+' '+line.size+' × '+line.quantity)+' · '+money(Number(line.price_minor)*line.quantity)+'</li>').join("");
      const photos=(item.photos||[]).map(photo=>{
        const url=API+"/admin/returns/"+encodeURIComponent(item.id)+"/photos/"+encodeURIComponent(photo.id);
        const label=escapeHtml(photo.name+" · Item "+photo.unit+" · "+(photo.side==="front"?"Front":"Back"));
        return '<a href="'+escapeHtml(url)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+escapeHtml(url)+'" alt="'+label+'"><span>'+label+'</span></a>';
      }).join("");
      return '<article class="return-request"><h3>'+escapeHtml(exchange?"Exchange":"Refund")+' · '+escapeHtml(item.order_number)+'</h3><p>'+status(item.replacement_expired_at?'reservation expired':item.status)+' · Item credit '+money(item.credit_minor)+'</p><ul>'+products+'</ul><p>'+escapeHtml(item.reason)+'</p>'+
        (photos?'<h4>Item photos</h4><div class="return-photo-grid">'+photos+'</div>':'<p>No item photos submitted.</p>')+
        (replacements?'<h4>Replacement items</h4><ul>'+replacements+'</ul>':"")+
        (item.replacement_order_number?'<p>Replacement '+escapeHtml(item.replacement_order_number)+(item.replacement_status==="cancelled"?" · Cancelled. No payment due.":' · '+money(item.replacement_total_minor)+' total including '+money(item.shipping_minor)+' shipping.')+'</p>':"")+
        (Number(item.store_credit_issued_minor)>0?'<p>Issued to WA Circle: '+money(item.store_credit_issued_minor)+'</p>':hasRefund?'<p>Refund amount: '+money(item.refund_minor)+'</p>':"")+
        (item.status==="approved"&&item.replacement_expires_at?'<p>Record parcel receipt by '+escapeHtml(date(item.replacement_expires_at))+'</p>':"")+
        (item.inspected_at?'<p>Inspection '+(item.inspection_passed?"passed":"failed")+'.</p>':"")+
        (item.original_parcel_dispatched_at?'<p>Original parcel sent back via '+escapeHtml(item.original_parcel_courier)+' · Tracking '+escapeHtml(item.original_parcel_tracking)+'</p>':
         editable&&item.inspection_passed===false?'<form data-original-parcel="'+escapeHtml(item.id)+'"><h4>Send the original parcel back</h4><label>Courier<input name="courier" required minlength="2" maxlength="80"></label><label>Tracking reference<input name="tracking" required minlength="2" maxlength="120"></label><button type="submit">Record parcel dispatch</button><p role="status"></p></form>':"")+
        (owner&&item.bank_required?(item.bank_suffix?'<section><p>Refund account ending '+escapeHtml(item.bank_suffix)+'</p><button type="button" class="row-action" data-bank-review="'+escapeHtml(item.id)+'">Review bank details</button><p role="status" style="overflow-wrap:anywhere"></p></section>':'<p>Waiting for the customer to confirm their bank details in WA Circle.</p>'):"")+
        (item.refund_authorized_at?'<p>Simulated refund authorized.</p>':"")+
        (owner&&item.bank_required&&item.bank_suffix?'<p>Review the account before recording the simulated payment. If the customer updates it, review the new details first.</p>':"")+
        (item.admin_note?'<p>'+escapeHtml(item.admin_note)+'</p>':"")+
        (editable&&available.length?'<form data-return-review="'+escapeHtml(item.id)+'"><label>Action<select name="action">'+available.map(action=>'<option value="'+action+'">'+escapeHtml(labels[action])+'</option>').join("")+'</select></label>'+
          (exchange&&item.status==="requested"?'<label data-return-shipping>Exchange shipping charge (PKR)<input name="shipping" type="number" min="0" max="10000" step="0.01" required></label>':"")+
          (available.includes("inspect_pass")?'<label data-return-restock><input type="checkbox" name="restock"> Classify inspected items for stock</label><div data-grade hidden><p>Enter damaged units. Remaining units go back on sale.</p>'+item.items.filter(l=>l.line).map(l=>'<label>Damaged · '+escapeHtml(l.name+" "+l.colour+" "+l.size+" / "+l.quantity)+'<input data-grade-line="'+escapeHtml(l.line)+'" type="number" min="0" max="'+Number(l.quantity)+'" value="0" required></label>').join("")+'</div>':"")+
          (canSettleCredit&&available.includes("complete")?'<label><input type="checkbox" name="settleAsCredit"> Settle as store credit with customer consent</label>':"")+
          '<label>Note for customer<input name="note" minlength="5" maxlength="500" required></label><button class="row-action" type="submit">Save review</button><p role="status"></p></form>':"")+'</article>';
    }).join(""):"<p>No return or exchange requests yet.</p>";
    for(const button of panel.querySelectorAll("[data-bank-review]")) button.onclick=async ()=>{
      const output=button.nextElementSibling;
      if(output.dataset.visible){output.replaceChildren();delete output.dataset.visible;button.textContent="Review bank details";return;}
      button.disabled=true;
      try{
        const details=await api("/admin/returns/"+button.dataset.bankReview+"/bank-details",{method:"POST"});
        if(!button.isConnected||document.hidden)return;
        const form=button.closest("article").querySelector("[data-return-review]");
        form.dataset.bankRevision=details.revision;
        output.textContent=[details.bank,details.holder,details.account].join(" · ");
        output.dataset.visible="true";
        button.textContent="Hide bank details";
        const hide=()=>{output.replaceChildren();delete output.dataset.visible;button.textContent="Review bank details";document.removeEventListener("visibilitychange",hide);};
        document.addEventListener("visibilitychange",hide);
        setTimeout(hide,30000);
      }catch(error){output.textContent=error.message;}finally{button.disabled=false;}
    };
    panel.querySelectorAll("[data-original-parcel]").forEach(form=>form.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=form.querySelector("button");
      button.disabled=true;
      try{
        await api("/admin/returns/"+encodeURIComponent(form.dataset.originalParcel)+"/original-parcel",{
          method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        await loadReturns();
        notice("Original parcel dispatch recorded.");
      }catch(error){form.querySelector("[role=status]").textContent=error.message;button.disabled=false;}
    }));
    panel.querySelectorAll("[data-return-review]").forEach(form=>{
      const {action,shipping,restock}=form.elements;
      const updateFields=()=>{
        if(shipping){shipping.disabled=action.value!=="approve";shipping.closest("label").hidden=shipping.disabled;}
        if(restock){restock.disabled=action.value!=="inspect_pass";restock.closest("label").hidden=restock.disabled;
          const grade=$("[data-grade]",form);
          grade.hidden=restock.disabled||!restock.checked;
          grade.querySelectorAll("input").forEach(input=>input.disabled=grade.hidden);
        }
      };
      restock?.addEventListener("change",updateFields);
      action.addEventListener("change",updateFields);
      updateFields();
      form.addEventListener("submit",async event=>{
        event.preventDefault();
        const fields=new FormData(form),button=form.querySelector("button"),report=form.querySelector("[role=status]");
        button.disabled=true;
        try{
          await api("/admin/returns/"+encodeURIComponent(form.dataset.returnReview),{method:"PATCH",body:JSON.stringify({
            damage:[...form.querySelectorAll("[data-grade-line]:enabled")].map(input=>({line:input.dataset.gradeLine,units:input.valueAsNumber})),
            bankRevision:form.dataset.bankRevision,action:fields.get("action"),note:fields.get("note"),restock:fields.has("restock"),settleAsCredit:fields.has("settleAsCredit"),
            shippingMinor:fields.has("shipping")?Math.round(Number(fields.get("shipping"))*100):undefined
          })});
          await loadReturns();
          notice("Request updated.");
        }catch(error){report.textContent=error.message;button.disabled=false;}
      });
    });
  }catch(error){panel.textContent=error.message;}
}
async function loadNewsletter(){
  $("#newsletterRows").innerHTML='<tr><td colspan="3" class="empty-cell">Loading subscribers…</td></tr>';
  try {
    const query=new URLSearchParams({search:state.newsletterSearch,limit:String(state.limit),offset:String(state.newsletterOffset)});
    const data=await api("/admin/newsletter?"+query.toString());
    $("#newsletterRows").innerHTML=data.subscribers.length?data.subscribers.map(x=>'<tr><td><b>'+escapeHtml(x.email)+'</b></td><td>'+escapeHtml(date(x.consented_at))+'</td><td>'+escapeHtml(date(x.created_at))+'</td></tr>').join(""):'<tr><td colspan="3" class="empty-cell">No active subscribers found.</td></tr>';
    $("#newsletterPageInfo").textContent=(data.pagination.total?state.newsletterOffset+1:0)+"–"+Math.min(state.newsletterOffset+state.limit,data.pagination.total)+" of "+data.pagination.total;
    $("#newsletterPrev").disabled=state.newsletterOffset===0;
    $("#newsletterNext").disabled=state.newsletterOffset+state.limit>=data.pagination.total;
  } catch(e) { $("#newsletterRows").innerHTML='<tr><td colspan="3" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>'; }
}
async function loadSupportInbox(offset=0) {
  const inbox=$("#supportInbox");
  inbox.innerHTML='<p role="status">Loading tickets…</p>';
  const loading=$('[role="status"]',inbox);
  try {
    const {tickets,hasMore}=await api("/admin/support?"+new URLSearchParams({status:$("#supportStatus").value,offset}));
    if(!loading.isConnected||state.currentView!=="support")return;
    inbox.innerHTML=(tickets.length?tickets.map(ticket=>'<article class="return-request"><b>'+escapeHtml(ticket.subject)+'</b><p>'+escapeHtml(ticket.status)+' · '+escapeHtml(date(ticket.updated_at))+'</p><button class="row-action" data-ticket="'+escapeHtml(ticket.id)+'">Open ticket</button></article>').join(""):"<p>No tickets in this view.</p>")+
      (offset?'<button class="row-action" data-support-prev>Previous</button> ':"")+
      (hasMore?'<button class="row-action" data-support-next>Next</button>':"");
    inbox.querySelectorAll("[data-ticket]").forEach(button=>button.onclick=()=>void openSupportTicket(button.dataset.ticket,offset));
    $("[data-support-prev]",inbox)?.addEventListener("click",()=>void loadSupportInbox(offset-50));
    $("[data-support-next]",inbox)?.addEventListener("click",()=>void loadSupportInbox(offset+50));
  }catch(error){if(loading.isConnected)loading.textContent=error.message;}
}
async function openSupportTicket(id,offset) {
  const inbox=$("#supportInbox");
  inbox.innerHTML='<p role="status">Loading conversation…</p>';
  const loading=$('[role="status"]',inbox);
  const path="/admin/support/"+encodeURIComponent(id);
  try {
    const {ticket,messages}=await api(path);
    if(!loading.isConnected||state.currentView!=="support")return;
    const open=ticket.status==="open";
    inbox.innerHTML='<button class="row-action" data-support-back>Back to inbox</button><h3>'+escapeHtml(ticket.subject)+'</h3><p>'+escapeHtml(ticket.full_name)+' · '+escapeHtml(ticket.status)+'</p>'+
      messages.map(item=>'<article class="return-request"><b>'+(item.author==="staff"?"Staff":"Customer")+'</b> · '+escapeHtml(date(item.created_at))+'<p class="wa-ticket-message">'+escapeHtml(item.body)+'</p></article>').join("")+
      (open?'<form class="return-request"><label>Reply<textarea name="body" minlength="2" maxlength="3000" required></textarea></label><button class="row-action">Send reply</button></form>':"")+
      '<button class="row-action" data-support-state>'+(open?"Close ticket":"Reopen ticket")+'</button><p role="status"></p>';
    $("[data-support-back]",inbox).onclick=()=>void loadSupportInbox(offset);
    const report=$('[role="status"]',inbox);
    const action=async (button,endpoint,method,body)=>{
      button.disabled=true;
      try{await api(endpoint,{method,body:JSON.stringify(body)});if(report.isConnected&&state.currentView==="support")await openSupportTicket(id,offset);}
      catch(error){report.textContent=error.message;button.disabled=false;}
    };
    $("[data-support-state]",inbox).onclick=event=>void action(event.currentTarget,path,"PATCH",{status:open?"closed":"open"});
    $("form",inbox)?.addEventListener("submit",event=>{
      event.preventDefault();
      void action($("button",event.currentTarget),path+"/messages","POST",Object.fromEntries(new FormData(event.currentTarget)));
    });
  }catch(error){if(loading.isConnected)loading.textContent=error.message;}
}
$("#supportStatus").addEventListener("change",()=>void loadSupportInbox());

const circleForm=$("#circleSettings"),circleRows=$("#circleTierRows"),circleFeedback=$("#circleFeedback");
const circleAdd=$("#circleAddTier");
function addCircleTier(tier={}){
  const row=document.createElement("fieldset");
  row.className="circle-tier-fields form-grid";
  row.innerHTML='<legend>Membership tier</legend><label>Tier name<input name="tierName" maxlength="40" minlength="2" required></label>'+
    '<label>Lifetime points required<input name="minimumPoints" type="number" min="0" max="1000000000" required></label>'+
    '<label class="form-wide">Customer benefits<textarea name="benefits" maxlength="500"></textarea></label>'+
    '<button type="button" class="row-action">Remove tier</button>';
  row.querySelector('[name="tierName"]').placeholder=["WA Classic","WA Signature","WA Privé"][circleRows.children.length]||"";
  row.querySelector('[name="tierName"]').value=tier.name??"";
  row.querySelector('[name="minimumPoints"]').value=tier.minimumPoints??(circleRows.children.length? "":"0");
  row.querySelector('[name="benefits"]').value=tier.benefits??"";
  row.querySelector("button").onclick=()=>{row.remove();circleAdd.disabled=false;};
  circleRows.append(row);
  circleAdd.disabled=circleRows.children.length>=5;
  return row;
}
async function loadCircleSettings(){
  circleForm.hidden=true;
  circleFeedback.textContent="Loading membership settings…";
  try{
    const settings=await api("/admin/circle");
    circleRows.replaceChildren();
    circleAdd.disabled=false;
    settings.tiers.forEach(addCircleTier);
    circleForm.elements.refundRewardEnabled.checked=settings.refundRewardEnabled===true;
    circleForm.elements.refundRewardPercent.value=(settings.refundRewardBasisPoints??500)/100;
    circleForm.elements.refundToCredit.checked=settings.refundToCredit===true;
    circleForm.elements.exchangeToCredit.checked=settings.exchangeToCredit===true;
    circleForm.elements.earnSpend.value=settings.earnSpendMinor==null?"":settings.earnSpendMinor/100;
    circleForm.elements.redeemValue.value=settings.redeemValueMinor==null?"":settings.redeemValueMinor/100;
    circleForm.dataset.revision=settings.revision;
    circleForm.hidden=false;
    circleFeedback.textContent="";
  }catch(error){circleFeedback.textContent=error.message;}
}
circleAdd.onclick=()=>addCircleTier().querySelector("input").focus();
circleForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const button=circleForm.querySelector('button[type="submit"]');
  const tiers=Array.from(circleRows.children,row=>({
    name:row.querySelector('[name="tierName"]').value,
    minimumPoints:Number(row.querySelector('[name="minimumPoints"]').value),
    benefits:row.querySelector('[name="benefits"]').value,
  }));
  if(["refundRewardEnabled","refundToCredit","exchangeToCredit"].some(k=>circleForm.elements[k].checked)&&
    !confirm("Save these simulated credit settings for preview orders? No live benefits will be enabled."))return;
  button.disabled=true;
  try{
    const updated=await api("/admin/circle",{method:"PATCH",body:JSON.stringify({
      tiers,revision:Number(circleForm.dataset.revision),
      refundRewardEnabled:circleForm.elements.refundRewardEnabled.checked,
      refundRewardBasisPoints:Math.round(Number(circleForm.elements.refundRewardPercent.value)*100),
      refundToCredit:circleForm.elements.refundToCredit.checked,
      exchangeToCredit:circleForm.elements.exchangeToCredit.checked,
      earnSpendMinor:circleForm.elements.earnSpend.value===""?null:Math.round(circleForm.elements.earnSpend.valueAsNumber*100),
      redeemValueMinor:circleForm.elements.redeemValue.value===""?null:Math.round(circleForm.elements.redeemValue.valueAsNumber*100),
    })});
    circleForm.dataset.revision=updated.revision;
    circleFeedback.textContent="WA Circle settings saved.";
  }catch(error){circleFeedback.textContent=error.message;}
  finally{button.disabled=false;}
});

const copyForm=$("#storefrontCopy"), copyFeedback=$("#copyFeedback");
let editorVersionRequest=0;
function configureCampaign(data,products,enabled){
  $("#campaignTools").hidden=$("#campaignTools").disabled=!enabled;
  $("#editingLimit").hidden=enabled;
  const frames=$("#lookEditors");
  frames.replaceChildren();
  if(!enabled)return;
  for(const field of ["seoTitle","seoDescription","rackLead"])copyForm.elements[field].value=data[field]||(field==="rackLead"?"polo":"");
  for(let i=0;i<3;i++){
    const look=data.looks?.[i]||{};
    const row=document.createElement("fieldset");
    row.innerHTML='<legend>Look '+(i+1)+'</legend><label>Caption<input maxlength="22"></label><label>Product<select data-piece></select></label><label>Photograph<select data-image></select></label>';
    const piece=$("[data-piece]",row),photo=$("[data-image]",row);
    $("input",row).value=look.title||"";
    piece.replaceChildren(new Option("Original collection",""),...products.map(p=>new Option(p.name,p.id)));
    if(products.some(p=>p.id===look.product))piece.value=look.product;
    function loadPhotos(){
      const product=products.find(p=>p.id===piece.value);
      photo.replaceChildren(new Option(product?"First product image":"Original frame",""),
        ...(product?.uploaded_photos||[]).map(p=>new Option(p.alt_text||"Uploaded image",p.id)));
      photo.disabled=photo.options.length<2;
    }
    piece.onchange=loadPhotos;
    loadPhotos();
    if(look.photo&&[...photo.options].some(o=>o.value===look.photo))photo.value=look.photo;
    frames.append(row);
  }
}
function campaign(){
  if($("#campaignTools").disabled)return {};
  const {seoTitle,seoDescription,rackLead}=copyForm.elements;
  const looks=Array.from($("#lookEditors").children,row=>({title:$("input",row).value,
    product:$("[data-piece]",row).value||null,photo:$("[data-image]",row).value||null}));
  return {seoTitle:seoTitle.value,seoDescription:seoDescription.value,rackLead:rackLead.value,looks};
}
copyForm.addEventListener("input",()=>{contentDirty=true;});
$("#previewCopy").onclick=()=>{
  const data=Object.fromEntries(new FormData(copyForm)),extra=campaign();
  const photos=[data.heroPhoto,...(extra.looks||[]).map(l=>l.photo)].filter(Boolean);
  showReview("Storefront review",[
    ["Announcement",data.announcement],["Headline",[data.firstLine,data.secondLine,data.accent].join(" ")],
    ["Collection",data.collection],["Promotion",data.banner],["Story",data.story],["Signature",data.footer],
    ["Contact",data.contact],["Social",data.social],
    ...Array.from($("#editorFaqs").children,r=>[$("input",r).value,$("textarea",r).value]),
    ...Array.from($("#lookEditors").children,(r,i)=>["Look "+(i+1),[$("input",r).value,$("[data-piece]",r).selectedOptions[0].text].join(" · ")]),
    ...(extra.rackLead?[["Opening piece",copyForm.elements.rackLead.selectedOptions[0].text],["Page title",extra.seoTitle],["Description",extra.seoDescription]]:[]),
    ["Private drafts","Privacy and terms stay private."]
  ],photos.map(id=>API+"/catalog/photos/"+encodeURIComponent(id)));
};
async function loadStorefrontEditor() {
  const request=++editorVersionRequest;
  copyForm.hidden=true;
  copyFeedback.textContent="Loading the published copy…";
  try{
    const [{content,editorVersion},{products}]=await Promise.all([api("/admin/storefront/content"),api("/catalog")]);
    if(request!==editorVersionRequest||state.currentView!=="content")return;
    const data=content.editorial||{};
    configureCampaign(data,products,editorVersion>=2);
    contentDirty=false;
    copyForm.elements.heroPhoto.replaceChildren(new Option("Original campaign artwork",""),...products.flatMap(product=>
      (product.uploaded_photos||[]).map(photo=>new Option(product.name+" · "+photo.alt_text,photo.id))));
    for(const key of ["story","footer","social","contact","banner","heroPhoto","collection"])copyForm.elements[key].value=data[key]||(key==="collection"?"All":"");
    for(const key of ["privacy","terms"])copyForm.elements[key].value=content.policyDrafts?.[key]||"";
    $("#editorFaqs").replaceChildren();
    (data.faqs||[]).forEach(addFaq);
    if(state.currentView!=="content")return;
    for(const key of ["announcement","firstLine","secondLine","accent"])copyForm.elements[key].value=content[key];
    copyForm.dataset.revisedAt=content.revisedAt;
    copyForm.hidden=false;
    copyFeedback.textContent="";
  }catch(error){copyFeedback.textContent=error.message;}
}
function addFaq(entry={}){
  const parent=$("#editorFaqs");
  if(parent.children.length>=12)return;
  const row=document.createElement("div");
  row.innerHTML='<label>Question<input required minlength="2" maxlength="160"></label><label>Answer<textarea required minlength="2" maxlength="800"></textarea></label><button type="button" class="row-action">Remove question</button>';
  row.querySelector("input").value=entry.question||"";
  row.querySelector("textarea").value=entry.answer||"";
  row.querySelector("button").onclick=()=>{contentDirty=true;row.remove();};
  parent.append(row);
}
$("#addEditorialFaq").onclick=()=>{contentDirty=true;addFaq();};
copyForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const button=copyForm.querySelector('[type="submit"]');
  if(button.disabled||!confirm("Publish these storefront changes to the test preview? Policy drafts will stay private."))return;
  copyForm.inert=true;
  button.disabled=true;
  try{
    const fields=Object.fromEntries(new FormData(copyForm));
    const {content}=await api("/admin/storefront/content",{method:"PATCH",
      body:JSON.stringify({...fields,editorial:{...campaign(),story:fields.story,footer:fields.footer,contact:fields.contact,social:fields.social,
        banner:fields.banner,collection:fields.collection,heroPhoto:fields.heroPhoto||null,
        faqs:[...$("#editorFaqs").children].map(row=>({question:row.querySelector("input").value,answer:row.querySelector("textarea").value}))},
        policyDrafts:{privacy:fields.privacy,terms:fields.terms},revisedAt:copyForm.dataset.revisedAt}),
    });
    copyForm.dataset.revisedAt=content.revisedAt;
    contentDirty=false;
    copyFeedback.textContent="Published to the preview storefront.";
  }catch(error){copyFeedback.textContent=error.message;}
  finally{button.disabled=false;copyForm.inert=false;}
});

const photoForm=$("#productPhotoForm"), photoFeedback=$("#productPhotoFeedback");
function showProductPhotos(productId) {
  if(!["owner","manager"].includes(state.admin?.role))return;
  const product=inventoryCache.find(item=>item.product_id===productId);
  if(!product)return;
  photoForm.reset();
  delete photoForm.dataset.replacePhoto;
  photoForm.querySelector('[type="submit"]').textContent="Upload photo";
  $("#cancelPhotoReplacement").hidden=true;
  const colours=[...new Set(inventoryCache.filter(item=>item.product_id===productId&&item.colour).map(item=>item.colour))];
  photoForm.elements.colour.replaceChildren(new Option("General product photo",""),...colours.map(colour=>new Option(colour,colour)));
  const variants=inventoryCache.filter(item=>item.product_id===productId&&item.variant_id);
  photoForm.elements.variantId.replaceChildren(new Option("All sizes of the selected colour",""),
    ...variants.map(variant=>new Option(variant.colour+" · "+variant.size,variant.variant_id)));
  photoForm.elements.variantId.onchange=()=>{
    photoForm.elements.colour.disabled=Boolean(photoForm.elements.variantId.value);
  };
  photoForm.elements.colour.disabled=false;
  photoForm.elements.variantId.disabled=false;
  photoForm.dataset.productId=productId;
  photoForm.hidden=false;
  photoFeedback.textContent="";
  const list=$("#uploadedProductPhotos");
  list.innerHTML=(product.uploaded_photos||[]).map(photo=>
    '<p data-photo-row="'+escapeHtml(photo.id)+'" draggable="true"><img class="saved-product-thumbnail" loading="lazy" width="64" height="80" alt="" src="'+escapeHtml(API+'/admin/inventory/products/'+encodeURIComponent(productId)+'/photos/'+encodeURIComponent(photo.id))+'"> '+(photo.id===product.uploaded_photos[0].id?'Main photo · ':'')+escapeHtml(photo.alt_text)+' · '+escapeHtml(variants.find(row=>row.variant_id===photo.variant_id)?.size ? photo.colour+' · '+variants.find(row=>row.variant_id===photo.variant_id).size : photo.colour||'General')+' <button type="button" class="row-action" data-photo-up>Move up</button> <button type="button" class="row-action" data-photo-replace>Replace</button> <button class="row-action" type="button" data-remove-photo="'+escapeHtml(photo.id)+'">Remove photo</button></p>').join("")||"<p>No photos uploaded.</p>";
  const missing=colours.filter(colour=>!(product.uploaded_photos||[]).some(photo=>photo.colour===colour));
  if(missing.length){
    const status=document.createElement("p");
    status.textContent="Missing colour photos: "+missing.join(", ");
    list.append(status);
  }
  const photoRows=[...list.querySelectorAll("[data-photo-row]")];
  const ids=photoRows.map(row=>row.dataset.photoRow);
  async function moveSavedPhoto(from,to){
    if(from===to||from<0||from>=ids.length||to<0||to>=ids.length)return;
    const order=ids.slice();
    const [photo]=order.splice(from,1);
    order.splice(to,0,photo);
    try{
      await api("/admin/inventory/products/"+encodeURIComponent(productId)+"/photos",{
        method:"PATCH",body:JSON.stringify({ids:order}),
      });
      await loadInventory();
      if(photoForm.dataset.productId===productId&&!photoForm.hidden){
        showProductPhotos(productId);
        photoFeedback.textContent="Photo order saved.";
      }
    }catch(error){photoFeedback.textContent=error.message;}
  }
  photoRows.forEach((row,index)=>{
    const up=row.querySelector("[data-photo-up]");
    row.querySelector("[data-photo-replace]").onclick=()=>{
      const photo=product.uploaded_photos.find(entry=>entry.id===row.dataset.photoRow);
      photoForm.dataset.replacePhoto=photo.id;
      photoForm.elements.colour.disabled=true;
      photoForm.elements.variantId.disabled=true;
      photoForm.elements.alt.value=photo.alt_text;
      photoForm.querySelector('[type="submit"]').textContent="Replace photo";
      $("#cancelPhotoReplacement").hidden=false;
      photoForm.elements.photo.focus();
    };
    up.disabled=index===0;
    up.onclick=()=>void moveSavedPhoto(index,index-1);
    row.ondragstart=event=>event.dataTransfer.setData("text/plain",String(index));
    row.ondragover=event=>event.preventDefault();
    row.ondrop=event=>{
      event.preventDefault();
      const source=event.dataTransfer.getData("text/plain");
      if(/^\d+$/.test(source))void moveSavedPhoto(Number(source),index);
    };
  });
  list.querySelectorAll("[data-remove-photo]").forEach(button=>button.onclick=async()=>{
    if(!window.confirm("Remove this photo from the product gallery?"))return;
    button.disabled=true;
    try{
      await api("/admin/inventory/products/"+encodeURIComponent(productId)+"/photos/"+encodeURIComponent(button.dataset.removePhoto),{method:"DELETE"});
      $("#editProductVariants").querySelector(`[data-saved-photo-assignment="${CSS.escape(button.dataset.removePhoto)}"]`)?.remove();
      await loadInventory();
      if(photoForm.dataset.productId===productId&&!photoForm.hidden){
        showProductPhotos(productId);
        photoFeedback.textContent="Photo removed.";
      }
    }catch(error){photoFeedback.textContent=error.message;button.disabled=false;}
  });
}
$("#cancelPhotoReplacement").onclick=()=>showProductPhotos(photoForm.dataset.productId);
photoForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const productId=photoForm.dataset.productId, button=$('button[type="submit"]',photoForm);
  const file=photoForm.elements.photo.files[0], alt=photoForm.elements.alt.value, colour=photoForm.elements.colour.value||null;
  if(!file||file.size>1_048_576||!["image/jpeg","image/png","image/webp"].includes(file.type)){
    photoFeedback.textContent="Choose a JPEG, PNG or WebP photo up to 1 MB.";
    return;
  }
  button.disabled=true;
  try{
    const data=await readCataloguePhoto(file);
    const photoId=photoForm.dataset.replacePhoto;
    const path="/admin/inventory/products/"+encodeURIComponent(productId)+"/photos";
    await api(path+(photoId?"/"+encodeURIComponent(photoId):""),{method:photoId?"PUT":"POST",
      body:JSON.stringify(photoId?{mime:file.type,data,alt}:{mime:file.type,data,alt,colour,variantId:photoForm.elements.variantId.value||null}),
    });
    await loadInventory();
    if(photoForm.dataset.productId===productId&&!photoForm.hidden){
      showProductPhotos(productId);
      photoFeedback.textContent=photoId?"Photo replaced.":"Photo uploaded.";
    }
  }catch(error){photoFeedback.textContent=error.message;}
  finally{button.disabled=false;}
});

const marketDates=$("#marketDates"),marketReport=$("#marketReport"),marketStatus=$("#marketStatus");
let marketVersion=0,campaignDirty=false;
marketDates.onsubmit=e=>{e.preventDefault();void loadMarketing();};
async function loadMarketing(){
  if(campaignDirty&&!confirm("Discard unsaved campaign edits?"))return;
  campaignDirty=false;
  const v=++marketVersion,owner=state.admin?.role==="owner";
  if(!marketDates.elements.from.value)marketDates.elements.from.value=monthStart();
  if(!marketDates.elements.to.value)marketDates.elements.to.value=pakistanDate();
  const params=new URLSearchParams(new FormData(marketDates));
  marketStatus.textContent="Loading campaign records…";
  marketReport.replaceChildren();
  try{
    const data=await api("/admin/marketing?"+params);
    if(v!==marketVersion||!state.admin)return;
    const {summary:s,trend,categories,codes,campaigns,audience,wishes,reminders:r}=data;
    const grid=rows=>'<div class="finance-grid">'+rows.map(([label,value])=>'<div><small>'+label+'</small><strong>'+escapeHtml(value)+'</strong></div>').join("")+'</div>';
    const table=(labels,rows)=>!rows.length?'<p>No records yet.</p>':'<div class="table-wrap"><table><thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join("")+
      '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(val=>'<td>'+escapeHtml(val)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
    const box=(title,body)=>'<section class="panel"><h3>'+title+'</h3>'+body+'</section>';
    const drafts=[
      ["Wishlist",r.wishlist,"A piece you saved is available. Revisit your wishlist in WA Circle."],
      ["Restocked",r.restock,"A saved style is back in stock. Check your colour and size in WA Circle."],
      ["Checkout",r.checkout,"Still considering your selection? Revisit your bag when you’re ready."],
      ["After delivery",r.followup,"How was the fit? WA Client Services can help with your order."]
    ];
    marketReport.innerHTML=box("Delivered purchases",grid([["Merchandise sales",money(s.sales)],["Orders",number(s.orders)],
      ["Average order value",s.orders?money(s.average):"—"],["New buyers",number(s.new_buyers)],["Returning buyers",number(s.returning)],
      ["Prior buyers retained",s.previous?s.retained+" / "+s.previous+" · "+(100*s.retained/s.previous).toFixed(1)+"%":"No prior buyers"]])+
      '<p>Pakistan dates · Merchandise after discounts, before refunds and shipping. Replacement orders excluded. Buyer counts use linked accounts and their first delivery. '+number(s.guests)+' guest orders are excluded from buyer counts. Retention compares with the preceding period of equal length.</p>')+
      box("Homepage campaigns",table(["Campaign","State","Dates","Code","Orders","Sales"],campaigns.map(a=>[a.title,a.state,a.starts+" – "+a.ends,a.code||"—",a.code?a.orders:"—",a.code?money(a.sales):"—"]))+
        '<p>Sales require a matching code captured during the scheduled dates. Banner views, ad spend and conversion are unavailable.</p>'+(owner?'<div id="campaignEditor"></div>':""))+
      box("Discount performance",table(["Code","All uses / limit","Delivered","Discounts","Sales"],codes.map(d=>[d.code,d.uses+" / "+d.max_uses,d.orders,money(d.savings),money(d.sales)]))+
        '<p>Usage counts placed orders across all dates. Delivered sales and discounts follow the selected period.</p>'+(owner?'<button class="row-action" id="marketingCodes">Manage discount rules</button>':""))+
      box("Monthly purchases",table(["Month","Orders","Discounts","Sales"],trend.map(m=>[m.month,m.orders,money(m.savings),money(m.sales)])))+
      box("Category demand",table(["Category at checkout","Units","Merchandise"],categories.map(c=>[c.category,c.units,money(c.sales)])))+
      box("Customer groups · today",'<div class="segment-links">'+[["prospect","No purchases"],["new","New"],["returning","Returning"],["inactive","Inactive · 90+ days"]].map(([id,name])=>
        '<button class="row-action" data-segment="'+id+'">'+name+' · '+number(audience.find(a=>a.segment===id)?.buyers)+'</button>').join("")+'</div>')+
      box("Saved pieces · today",table(["Style","Accounts"],wishes.map(w=>[w.name,w.saves])))+
      box("Reminder previews",'<p>'+number(r.subscribers)+' newsletter signups. Topic counts require active, opted-in accounts. Drafts only. No recipients are exported or contacted.</p>'+
        drafts.map(([title,count,copy])=>'<details><summary>'+title+' · '+number(count)+' eligible</summary><p>'+copy+'</p></details>').join("")+
        '<p>Wishlist counts available styles. Restock uses SKU availability changes in the past week. Checkout means an opted-in checkout opened 1 hour to 7 days ago without a later linked order. After delivery covers the last 30 days without a return request.</p>'+
        '<button class="row-action" id="marketingFollowup">Open Client Services · '+number(r.overdue)+' awaiting reply over 24 hours</button>');
    marketStatus.textContent=params.get("from")+" – "+params.get("to")+" · Simulated results";
    $("#marketingCodes")?.addEventListener("click",()=>setView("commercial"));
    $("#marketingFollowup").onclick=()=>setView("support");
    marketReport.querySelectorAll("[data-segment]").forEach(b=>b.onclick=()=>{
      state.customerSearch=$("#customerSearch").value="";state.customerOffset=0;$("#customerDetail").hidden=true;
      $("#crmSegment").value=b.dataset.segment;setView("customers");
    });
    if(owner)campaignEditor(data);
  }catch(error){if(v===marketVersion)marketStatus.textContent=error.message;}
}
function campaignEditor({products,campaigns,codes}){
  const host=$("#campaignEditor");
  host.innerHTML=`<details><summary>Plan or edit a campaign</summary>
    <form class="inventory-form">
      <label>Campaign<select name="existing"></select></label>
      <div class="form-grid">
        <label>Internal title<input name="title" required maxlength="65" minlength="2"></label>
        <label>Discount for attribution<select name="code"></select></label>
        <label>Starts in Pakistan<input name="starts" type="date" required></label>
        <label>Ends inclusive<input name="ends" type="date" required></label>
        <label>Featured collection<select name="collection"><option>All</option><option>Men</option><option>Women</option><option>Unisex</option></select></label>
        <label>Featured product<select name="product"></select></label>
      </div>
      <label>Homepage banner<input name="banner" required maxlength="140" minlength="3"></label>
      <div class="campaign-sample" aria-live="polite"></div>
      <p>One banner at a time. Outside its dates the saved homepage returns. A linked code must be enabled for the full period. Code rules remain independent.</p>
      <label><input type="checkbox" name="enabled"> Schedule on preview</label>
      <button class="primary-button">Save campaign</button><p role="status"></p>
    </form></details>`;
  const form=$("form",host),f=form.elements,feedback=$('[role="status"]',form);
  f.existing.replaceChildren(new Option("New campaign",""),...campaigns.map(c=>new Option(c.title,c.id)));
  f.code.replaceChildren(new Option("No attribution",""),...codes.map(c=>new Option(c.code,c.code)));
  let current,key;
  const preview=()=>{
    $(".campaign-sample",form).textContent=[f.banner.value||"Banner preview",f.product.value?f.product.selectedOptions[0]?.text:""].filter(Boolean).join(" · ");
  };
  function select(){
    if(campaignDirty&&!confirm("Discard unsaved campaign edits?")){f.existing.value=current?.id||"";return;}
    current=campaigns.find(c=>c.id===f.existing.value);
    key=current?.id||crypto.randomUUID();
    f.product.replaceChildren(new Option("Collection only",""),...products.map(p=>new Option(p.name+" · "+p.category,p.id)));
    if(current?.product_id&&!products.some(p=>p.id===current.product_id))f.product.add(new Option("Unpublished piece",current.product_id));
    for(const name of ["title","code","starts","ends","banner"])f[name].value=current?.[name]||"";
    f.collection.value=current?.collection||"All";f.product.value=current?.product_id||"";f.enabled.checked=!!current?.enabled;
    feedback.textContent="";campaignDirty=false;preview();
  }
  f.existing.onchange=select;select();
  form.oninput=e=>{if(e.target!==f.existing){campaignDirty=true;preview();}};
  form.onsubmit=async e=>{
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(form));
    if((current?.enabled||f.enabled.checked)&&!confirm(f.enabled.checked?"Schedule this banner on the preview?":"Remove this banner from the preview?"))return;
    const button=$("button",form);button.disabled=true;
    try{
      await api("/admin/marketing/campaign",{method:"PUT",body:JSON.stringify({...fields,id:key,revision:current?.revision||0,
        enabled:f.enabled.checked,product:fields.product||null,code:fields.code||null})});
      campaignDirty=false;await loadMarketing();marketStatus.textContent="Campaign saved. "+marketStatus.textContent;
    }catch(error){feedback.textContent=error.message;}
    finally{button.disabled=false;}
  };
}
window.addEventListener("beforeunload",event=>{if(campaignDirty&&state.admin){event.preventDefault();event.returnValue="";}});

async function loadCommercial(){
  const feedback=$("#commercialFeedback");
  const forms=[$("#zoneRule"),$("#discountRule")];
  forms.forEach(form=>form.querySelector('[type="submit"]').disabled=true);
  try{
    const [{zones,discounts},{products}]=await Promise.all([api("/admin/commercial"),api("/catalog")]);
    forms.forEach((form,index)=>{
      const isZone=index===0;
      const rows=isZone?zones:discounts,key=isZone?"region":"code";
      const picker=form.querySelector("[data-existing]");
      picker.replaceChildren(new Option(isZone?"New zone":"New code",""),...rows.map(row=>new Option(row[key]+(row.enabled?" · enabled":" · draft"),row[key])));
      function edit(){
        const selected=picker.value;
        const row=rows.find(item=>item[key]===selected);
        form.reset();picker.value=selected;
        form.dataset.revision=row?.revision||0;
        form.elements[key].readOnly=Boolean(row);
        if(isZone)form.elements.region.disabled=Boolean(row);
        form.elements.enabled.checked=Boolean(row?.enabled);
        if(isZone){
          form.elements.region.value=row?.region||"";
          form.elements.fee.value=row?row.fee/100:"";
          form.elements.freeFrom.value=row?.free_from==null?"":row.free_from/100;
          form.elements.eta.value=row?.eta||"";
        }else{
          for(const name of ["code","starts","ends","collection"])form.elements[name].value=row?.[name]||"";
          form.elements.kind.value=row?.kind||"percent";
          form.elements.amount.value=row?row.amount/100:"";
          form.elements.minimum.value=(row?.minimum||0)/100;
          form.elements.maxUses.value=row?.max_uses||"";
          form.elements.audience.value=row?.audience||"all";
          form.elements.perCustomer.value=row?.per_customer||"";
          form.elements.audience.onchange=()=>{
            form.elements.perCustomer.disabled=form.elements.audience.value==="first";
            if(form.elements.perCustomer.disabled)form.elements.perCustomer.value="1";
          };
          form.elements.audience.onchange();
          form.querySelector("[data-uses]").textContent=row?row.uses+" redemptions recorded.":"";
          const selectedIds=new Set(row?.product_ids||[]);
          const choices=new Map(products.map(p=>[p.id,p.name]));
          selectedIds.forEach(id=>{if(!choices.has(id))choices.set(id,"Unpublished product · "+id);});
          const list=form.querySelector("[data-products]");list.replaceChildren();
          for(const [id,name] of choices){
            const label=document.createElement("label"),input=document.createElement("input");
            input.type="checkbox";input.name="products";input.value=id;input.checked=selectedIds.has(id);label.append(input,name);list.append(label);
          }
        }
      }
      picker.onchange=edit;edit();
      const save=form.querySelector('[type="submit"]');save.disabled=false;
      form.onsubmit=async event=>{
        event.preventDefault();
        const data=new FormData(form);
        const common={enabled:data.has("enabled"),revision:Number(form.dataset.revision)};
        const payload=isZone?{...common,region:form.elements.region.value,fee:optionalMinor(data.get("fee")),freeFrom:optionalMinor(data.get("freeFrom")),eta:data.get("eta")}:
          {...common,code:data.get("code"),kind:data.get("kind"),amount:optionalMinor(data.get("amount")),minimum:optionalMinor(data.get("minimum")),starts:data.get("starts"),
          ends:data.get("ends"),audience:data.get("audience"),perCustomer:Number(data.get("perCustomer"))||null,maxUses:Number(data.get("maxUses")),collection:data.get("collection")||null,productIds:data.getAll("products")};
        save.disabled=true;
        try{
          await api("/admin/commercial/"+(isZone?"zone":"discount"),{method:"PUT",body:JSON.stringify(payload)});
          await loadCommercial();feedback.textContent=common.enabled?"Rule enabled for preview orders.":"Draft saved.";
        }catch(error){feedback.textContent=error.message;}finally{save.disabled=false;}
      };
    });
  }catch(error){feedback.textContent=error.message;}
}
const financeFilter=$("#financeFilter"), expenseForm=$("#expenseForm");
function initializeFinanceDates(){
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  if(!financeFilter.elements.from.value)financeFilter.elements.from.value=today.slice(0,8)+"01";
  if(!financeFilter.elements.to.value)financeFilter.elements.to.value=today;
  if(!expenseForm.elements.date.value)expenseForm.elements.date.value=today;
}
function financeStatement({summary:s,monthly=[],purchases=[],entries=[]},dates){
  const amount=v=>v==null?"—":money(v);
  const margin=(v,r)=>v==null||Number(r)<=0?"—":(100*Number(v)/Number(r)).toFixed(1)+"%";
  const grid=rows=>'<div class="finance-grid">'+rows.map(([label,value])=>
    '<div><small>'+label+'</small><strong>'+value+'</strong></div>').join("")+'</div>';
  const table=(labels,rows)=>'<div class="table-wrap"><table><thead><tr>'+labels.map(label=>'<th>'+label+'</th>').join("")+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
  const list=rows=>'<dl>'+rows.map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+amount(v)+'</dd></div>').join("")+'</dl>';
  const total=k=>purchases.reduce((a,r)=>a+BigInt(r[k]),0n);
  const missing=Number(s.missing_delivered||0)+Number(s.missing_recovered||0);
  const categories=["shipping","packaging","supplies","marketing","salaries","operations","other"];
  const owner=state.admin.role==="owner";
  const grouped=new Map(purchases.map(po=>[po.id,[]]));
  for(const entry of entries)grouped.get(entry.purchase_id)?.push(entry);
  const register=purchases.map(po=>{
    const lines=grouped.get(po.id);
    const label=escapeHtml(po.name)+" · "+escapeHtml(po.reference);
    return '<details class="supplier-book" data-po="'+escapeHtml(po.id)+'"><summary>'+label+' · Due '+amount(po.balance)+'</summary>'+
      grid([["Received",amount(po.received)],["Damage included",amount(po.damaged)],["Open commitment",amount(po.committed)],
        ["Invoiced",amount(po.invoiced)],["Simulated paid",amount(po.paid)],["Balance",amount(po.balance)]])+
      (lines.length?table(["Recorded (PKT)","Type","Reference","Amount","Status"],lines.map(e=>[
        escapeHtml(new Date(e.recorded_at).toLocaleString("en-GB",{timeZone:"Asia/Karachi"})),escapeHtml(e.kind),
        escapeHtml(e.reference),amount(e.amount_minor),e.voided_at?"Voided · "+escapeHtml(e.void_reason):
          owner?'<button type="button" class="row-action" data-correct="'+escapeHtml(e.id)+'">Void entry</button>':"Recorded"
      ])):'<p>No supplier entries yet.</p>')+
      (owner?'<form class="form-grid"><label>Simulation<select name="kind"><option value="invoice">Invoice</option><option value="payment">Payment record</option></select></label>'+
       '<label>Reference<input name="reference" required minlength="2" maxlength="60" placeholder="INV-001"></label>'+
       '<label>PKR<input type="number" name="amount" min="0.01" max="100000000" step="0.01" required></label>'+
       '<button class="row-action">Record simulation</button></form><p role="status"></p>':"")+'</details>';
  }).join("");
  return '<article id="statement"><div class="ops-bar"><h3>WA · Simulated statement</h3><button class="row-action" id="printFinance">Print / Save PDF</button></div>'+
    '<p>'+escapeHtml(dates.get("from"))+' to '+escapeHtml(dates.get("to"))+' · Pakistan time · PKR</p>'+
    grid([["Net revenue",amount(s.net_revenue)],["Gross profit",amount(s.gross_profit)],["Gross margin",margin(s.gross_profit,s.net_revenue)],
      ["Operating expenses",amount(s.expenses)],["Operating result",amount(s.operating_result)],["Operating margin",margin(s.operating_result,s.net_revenue)]])+
    (missing?'<p class="finance-warning">Incomplete costs · '+number(missing)+' units lack historical costs. Profit and cost of sales are withheld.</p>':"")+
    '<p>Sales count on delivery, returns on settlement and recovered costs on restock. Margins require positive revenue. Operating result excludes tax and unrecorded costs.</p>'+
    '<h3>Monthly activity</h3>'+(monthly.length?table(["Month","Revenue","Cost of sales","Gross profit","Expenses","Operating result","Cash change"],
      monthly.map(m=>[escapeHtml(m.month),...[m.net_revenue,m.cost_of_sales,m.gross_profit,m.expenses,m.operating_result,m.cash_movement].map(amount)])):
      '<p>No activity for these dates.</p>')+
    '<div class="finance-cols"><section><h3>Trading</h3>'+list([["Delivered merchandise",s.merchandise],["Discounts on sales",s.discounts],["Shipping income",s.shipping],
      ["Settled returns",s.returned],["Delivered item costs (known)",s.delivered_cost],["Restocked item costs (known)",s.recovered_cost],["Cost of sales",s.cost_of_sales]])+'</section>'+
    '<section><h3>Expenses</h3>'+list(categories.map(k=>[k.charAt(0).toUpperCase()+k.slice(1),s["expense_"+k]]))+'</section>'+
    '<section><h3>Simulated cash</h3>'+list([["Payments received",s.paid],["Cash refunds",s.refunded],["Recorded expenses",s.expenses],
      ["Supplier payments",s.supplier_payment],["Cash change",s.cash_movement]])+'</section>'+
    '<section><h3>Purchases &amp; credit</h3>'+list([["Goods received",s.goods_received],["Supplier invoices",s.supplier_invoice],
      ["Returns settled in credit",s.return_credit],["Refund choice rewards",s.refund_rewards]])+'</section></div>'+
    '<p>Cash change assumes expenses were paid on the recorded date. Credit movements and unpaid invoices stay outside cash. Purchase costs flow through cost of sales when goods are delivered.</p>'+
    '<h3>Current balances · all dates</h3>'+grid([["Pending COD",amount(s.cod_pending)],["Transfers awaiting review",amount(s.bank_pending)],
      ["Credit liability",amount(s.outstanding_credit_liability)],["Open purchase orders",amount(total("committed"))],
      ["Supplier balance",amount(total("balance"))],["Received without invoice",amount(total("received")-total("invoiced"))]])+'</article>'+
    '<section id="supplierBooks"><h3>Supplier register · all dates</h3><p>Match each test reference to one purchase order. Check damage before recording invoices. No money moves. Corrections remove voided amounts from their original period.</p>'+
    (register||'<p>Purchase orders from Warehouse will appear here.</p>')+'</section><h3>Expense register</h3>';
}
function bindStatement(area,offset,selected){
  $("#printFinance",area).onclick=()=>window.print();
  for(const book of area.querySelectorAll(".supplier-book")){
    const purchase=book.dataset.po;
    if(selected===purchase){book.open=true;book.querySelector("summary").focus({preventScroll:true});book.scrollIntoView({block:"nearest"});}
    const form=$("form",book);
    if(!form)continue;
    const record=async data=>{
      const status=$('[role="status"]',book);
      status.textContent="Saving…";
      book.querySelectorAll("button").forEach(b=>b.disabled=true);
      try{
        await api("/admin/finance/supplier-entries",{method:"POST",body:JSON.stringify({purchase,...data})});
        if(book.isConnected&&state.currentView==="finance")await loadFinance(offset,purchase);
      }catch(error){status.textContent=error.message;}
      finally{book.querySelectorAll("button").forEach(b=>b.disabled=false);}
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const fields=new FormData(form),kind=fields.get("kind"),reference=fields.get("reference").trim(),amountMinor=Math.round(Number(fields.get("amount"))*100);
      if(confirm("Record simulated "+kind+" "+reference+" for "+money(amountMinor)+"? No money will move."))void record({id:crypto.randomUUID(),kind,reference,amountMinor});
    };
    book.querySelectorAll("[data-correct]").forEach(b=>b.onclick=()=>{
      const reason=prompt("Reason for voiding this simulated entry (at least 5 characters)");
      if(reason)void record({kind:"void",id:b.dataset.correct,reason});
    });
  }
}
async function loadFinance(offset=0,selected){
  initializeFinanceDates();
  const area=$("#financeResults");
  area.innerHTML='<p role="status">Loading finance records…</p>';
  const loading=$('[role="status"]',area);
  try{
    const params=new URLSearchParams(new FormData(financeFilter));
    params.set("offset",String(offset));
    const report=await api("/admin/finance?"+params);
    if(!loading.isConnected||state.currentView!=="finance")return;
    const {expenses,hasMore}=report;
    area.innerHTML=financeStatement(report,params)+
      (expenses.length?'<div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th><th>Status</th></tr></thead><tbody>'+
        expenses.map(row=>'<tr><td>'+escapeHtml(row.expense_date)+'</td><td>'+escapeHtml(row.description)+'</td><td>'+escapeHtml(row.category)+'</td><td>'+money(row.amount_minor)+'</td><td>'+
          (row.voided_at?'Voided · '+escapeHtml(row.void_reason):
            state.admin.role==="owner"?'<button class="row-action" data-void-expense="'+escapeHtml(row.id)+'">Void</button>':"Recorded")+
          '</td></tr>').join("")+'</tbody></table></div>':'<p>No expenses in this date range.</p>')+
      (offset?'<button class="row-action" data-finance-prev>Previous</button> ':"")+
      (hasMore?'<button class="row-action" data-finance-next>Next</button>':"");
    bindStatement(area,offset,selected);
    $("[data-finance-prev]",area)?.addEventListener("click",()=>void loadFinance(offset-50));
    $("[data-finance-next]",area)?.addEventListener("click",()=>void loadFinance(offset+50));
    area.querySelectorAll("[data-void-expense]").forEach(button=>button.onclick=async()=>{
      const reason=window.prompt("Why are you voiding this expense?");
      if(!reason)return;
      button.disabled=true;
      try{
        await api("/admin/finance/expenses/"+encodeURIComponent(button.dataset.voidExpense),{method:"PATCH",body:JSON.stringify({reason})});
        await loadFinance(offset);
      }catch(error){notice(error.message);button.disabled=false;}
    });
  }catch(error){if(loading.isConnected)loading.textContent=error.message;}
}
financeFilter.addEventListener("submit",async event=>{
  event.preventDefault();
  const monthly=event.submitter?.id==="downloadMonthly";
  if(!monthly&&event.submitter?.id!=="downloadFinance"){
    void loadFinance();
    return;
  }
  const button=event.submitter;
  const dates=new URLSearchParams(new FormData(financeFilter));
  button.disabled=true;
  try{
    const response=await fetch(API+"/admin/finance/"+(monthly?"monthly":"summary")+".csv?"+dates,{credentials:"include"});
    if(response.status===401){endSession();return;}
    if(!response.ok||!response.headers.get("Content-Type")?.startsWith("text/csv")){
      const body=await response.json().catch(()=>({}));
      throw new Error(body.message||"The Finance report could not be downloaded.");
    }
    const url=URL.createObjectURL(await response.blob());
    const link=document.createElement("a");
    link.href=url;
    link.download=(monthly?"wa-monthly-":"wa-finance-")+dates.get("from")+"-to-"+dates.get("to")+".csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){notice(error.message);}
  finally{button.disabled=false;}
});
let pendingExpense;
expenseForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const button=$("button",expenseForm), feedback=$("#expenseFeedback"), fields=new FormData(expenseForm);
  const data={description:fields.get("description"),category:fields.get("category"),date:fields.get("date"),
    amountMinor:Math.round(Number(fields.get("amount"))*100)};
  const fingerprint=JSON.stringify(data);
  if(pendingExpense?.fingerprint!==fingerprint)pendingExpense={fingerprint,id:crypto.randomUUID()};
  button.disabled=true;
  try{
    await api("/admin/finance/expenses",{method:"POST",body:JSON.stringify({...data,id:pendingExpense.id})});
    pendingExpense=null;
    expenseForm.reset();
    financeFilter.elements.from.value=data.date.slice(0,8)+"01";
    financeFilter.elements.to.value=data.date;
    feedback.textContent="Expense recorded.";
    await loadFinance();
  }catch(error){feedback.textContent=error.message;}
  finally{button.disabled=false;}
});

async function loadStaff(){
  const area=$("#staffResults");
  area.textContent="Loading staff accounts…";
  try{
    const {staff}=await api("/admin/staff");
    area.replaceChildren();
    for(const person of staff){
      const section=document.createElement("section");
      section.className="detail-item";
      const heading=document.createElement("h3");
      heading.textContent=person.email;
      section.append(heading);
      if(person.role==="owner"){
        section.append("Owner");
      }else{
        const form=document.createElement("form");
        form.className="form-grid";
        form.innerHTML='<label>Role<select name="role"><option value="manager">Manager</option><option value="support">Support</option><option value="fulfilment">Fulfilment</option></select></label>'+
          '<label class="check-label"><input name="active" type="checkbox"> Active account</label>'+
          '<label>New password (optional)<input name="password" type="password" autocomplete="new-password" minlength="14" maxlength="128"></label>'+
          '<label>Reason<input name="reason" minlength="5" maxlength="500" required></label><button class="row-action" type="submit">Save access</button>';
        form.elements.role.value=person.role;
        form.elements.active.checked=person.is_active;
        form.addEventListener("submit",async event=>{
          event.preventDefault();
          const button=form.querySelector("button");
          button.disabled=true;
          try{
            if(!confirm("Update access for "+person.email+"? Existing sessions will end.")){
              button.disabled=false;
              return;
            }
            await api("/admin/staff/"+encodeURIComponent(person.id),{method:"PATCH",body:JSON.stringify({
              role:form.elements.role.value,active:form.elements.active.checked,reason:form.elements.reason.value,
              password:form.elements.password.value||undefined,
            })});
            notice("Staff access updated.");
            await loadStaff();
          }catch(error){notice(error.message);}
          finally{form.elements.password.value="";button.disabled=false;}
        });
        section.append(form);
      }
      area.append(section);
    }
  }catch(error){area.textContent=error.message;}
}
$("#staffForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const button=form.querySelector("button");
  button.disabled=true;
  try{
    await api("/admin/staff",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    form.reset();
    notice("Staff account created.");
    await loadStaff();
  }catch(error){notice(error.message);}
  finally{form.elements.password.value="";button.disabled=false;}
});

async function loadActivity() {
  $("#activityRows").innerHTML='<tr><td colspan="4" class="empty-cell">Loading activity…</td></tr>';
  try {
    const data=await api("/admin/audit-logs?limit=50&offset=0");
    $("#activityRows").innerHTML=data.auditLogs.length?data.auditLogs.map(a=>'<tr><td>'+escapeHtml(date(a.created_at))+'</td><td>'+escapeHtml(a.admin_email || "Former admin")+'</td><td>'+escapeHtml(a.action)+'</td><td>'+escapeHtml(a.reason || "—")+'</td></tr>').join(""):'<tr><td colspan="4" class="empty-cell">No administrative actions have been recorded.</td></tr>';
  } catch(e) { $("#activityRows").innerHTML='<tr><td colspan="4" class="empty-cell">'+escapeHtml(e.message)+'</td></tr>'; }
}
async function enterAdmin(admin) {
  state.admin=admin; $("#adminEmail").textContent=admin.email; $("#adminRole").textContent=admin.role.toUpperCase();
  $("#view-inventory").classList.toggle("inventory-read-only",!["owner","manager"].includes(admin.role));
  const permissions={
    warehouse:["owner","manager","fulfilment"],
    returns:["owner","manager","support"],
    support:["owner","manager","support"],
    circle:["owner"],
    content:["owner","manager"],
    customers:["owner","manager","support"],
    marketing:["owner","manager"],
    commercial:["owner"],
    finance:["owner","manager"],
    staff:["owner"],
    activity:["owner","manager"],
    newsletter:["owner","manager"],
  };
  for(const [view,roles] of Object.entries(permissions)){
    const hidden=!roles.includes(admin.role);
    document.querySelectorAll(`[data-view="${view}"], [data-go="${view}"]`).forEach(control=>{control.hidden=hidden;});
  }
  recoverable();showLogin(false); setView("overview");

}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault(); const button=$(".login-submit"); button.disabled=true; $("#loginFeedback").textContent="Verifying credentials…";
  try { const data=await api("/admin/login",{method:"POST",body:JSON.stringify({email:$("#loginEmail").value.trim(),password:$("#loginPassword").value})}); $("#loginPassword").value=""; $("#loginFeedback").textContent=""; await enterAdmin(data.admin); }
  catch(error) { $("#loginFeedback").textContent=error.status===429?"Too many attempts. Please wait before trying again.":error.message; }
  finally { button.disabled=false; }
});
$("#logoutButton").addEventListener("click",async()=>{
if((hasNewEdits||queuedPhotos.length||contentDirty||campaignDirty||warehouse?.dirty()||editForms().some(editorHasChanges))&&!confirm("Sign out and discard unsaved changes?"))return;
try{await api("/admin/logout",{method:"POST"});}catch(error){if(error.status!==401){notice("Sign-out could not be confirmed. Please try again.");return;}} endSession();});
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.go)));
$("#crmSegment").onchange=()=>{$("#customerDetail").hidden=true;$("#customerSearchButton").click();};
$("#customerSearchButton").addEventListener("click",()=>{state.customerSearch=$("#customerSearch").value.trim();state.customerOffset=0;loadCustomers();});
$("#customerSearch").addEventListener("keydown",e=>{if(e.key==="Enter")$("#customerSearchButton").click();});
$("#customerPrev").addEventListener("click",()=>{state.customerOffset=Math.max(0,state.customerOffset-state.limit);loadCustomers();});
$("#customerNext").addEventListener("click",()=>{state.customerOffset+=state.limit;loadCustomers();});
$("#orderSearchButton").addEventListener("click",()=>{state.orderSearch=$("#orderSearch").value.trim();state.orderStatus=$("#orderStatus").value;state.orderOffset=0;loadOrders();});
$("#orderSearch").addEventListener("keydown",e=>{if(e.key==="Enter")$("#orderSearchButton").click();});
$("#orderPrev").addEventListener("click",()=>{state.orderOffset=Math.max(0,state.orderOffset-state.limit);loadOrders();});
$("#orderNext").addEventListener("click",()=>{state.orderOffset+=state.limit;loadOrders();});
$("#newsletterSearchButton").addEventListener("click",()=>{state.newsletterSearch=$("#newsletterSearch").value.trim();state.newsletterOffset=0;loadNewsletter();});
$("#newsletterSearch").addEventListener("keydown",e=>{if(e.key==="Enter")$("#newsletterSearchButton").click();});
$("#newsletterPrev").addEventListener("click",()=>{state.newsletterOffset=Math.max(0,state.newsletterOffset-state.limit);loadNewsletter();});
$("#newsletterNext").addEventListener("click",()=>{state.newsletterOffset+=state.limit;loadNewsletter();});
$("#refreshNewsletter").addEventListener("click",loadNewsletter);
function labelMobileRows(){
  for (const table of document.querySelectorAll("#view-overview .table-wrap table,#view-inventory .inventory-panel table,#view-orders .table-wrap table,#view-customers .table-wrap table,#view-finance .table-wrap table,#marketReport .table-wrap table")){
    if(!table.tHead||table.tHead.rows.length!==1)continue;
    const labels=Array.from(table.tHead.rows[0].cells,cell=>cell.textContent.trim());
    table.classList.add("mobile-card-table");
    table.setAttribute("role","table");
    for(const section of [table.tHead,...table.tBodies])section.setAttribute("role","rowgroup");
    for(const row of table.rows){
      row.setAttribute("role","row");
      for(const [index,cell] of Array.from(row.cells).entries()){
        cell.setAttribute("role",cell.tagName==="TH"?"columnheader":"cell");
        if(cell.tagName==="TD"&&cell.colSpan===1&&labels[index])cell.dataset.column=labels[index];
      }
    }
  }
}
new MutationObserver(labelMobileRows).observe($(".main"),{childList:true,subtree:true});
labelMobileRows();

(async()=>{try{const data=await api("/admin/me");await enterAdmin(data.admin);}catch{showLogin(true);}})();
})();