// Preview warehouse. Authority, balances and state transitions live in the API.
window.waStockroom=({api,API,$,esc,management,money,date,order})=>{
  const root=$("#whWorkspace"),bar=$("#whTabs"),message=$("#whMessage"),dash=$("#whDashboard");
  const base="/admin/warehouse";
  let data,tab="queue",search="",group="",changed=false,busy=false,generation=0,variant="";
  const labels={queue:"Fulfilment",stock:"Stock & locations",inbound:"Receiving",supply:"Purchasing",history:"Movements"};
  const stages={pending_payment:"Awaiting payment",confirmed:"Ready to pick",processing:"Pick items",picked:"Pack items",
    packed:"Ready to dispatch",shipped:"In transit",failed_attempt:"Attempt failed",returning:"Returning to WA",review:"Management review"};
  const actions={pick:"Confirm pick",pack:"Confirm packing",fail:"Record failed attempt",retry:"Arrange retry",rto:"Return to origin",
    inspect:"Receive and classify parcel",processing:"Start processing",shipped:"Record dispatch",delivered:"Confirm delivery",
    purchase:"Create purchase order",supplier:"Save partner",store:"Save location",receive:"Receive stock",damage:"Move to damaged",close:"Close short"};
  const sum=(rows,f)=>rows.reduce((s,r)=>s+f(r),0);
  const cash=n=>money(n,"PKR");
  const option=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
  const field=(label,name,attrs='required minlength="2" maxlength="60"')=>'<label>'+esc(label)+'<input name="'+name+'" '+attrs+'></label>';
  const count=(label,name,max=1000000,min=1)=>field(label,name,'type="number" required min="'+min+'" max="'+max+'" '+(min===0?'value="0"':''));
  const note=label=>field(label,"note",'required minlength="5" maxlength="400"');
  const button=(attr,label)=>'<button class="row-action" type="button" '+attr+'>'+esc(label)+'</button>';
  const form=(action,body,attrs="")=>'<form class="inventory-form wh-form" data-task="'+action+'" '+attrs+'>'+body+
    '<button class="row-action" type="submit">'+actions[action]+'</button><span role="status"></span></form>';
  const expand=(title,body)=>'<details><summary>'+esc(title)+'</summary>'+body+'</details>';
  const tag=txt=>'<span class="wh-tag">'+esc(txt)+'</span>';
  const tile=(heading,value,caption)=>'<article><small>'+heading+'</small><strong>'+esc(value)+'</strong><small>'+esc(caption)+'</small></article>';
  const unit=s=>s.name+" · "+s.colour+" / "+s.size+" · "+s.sku;
  const choices=()=>data.stock.map(s=>option(s.id,unit(s))).join("");
  const byId=id=>data.stock.find(s=>s.id===id);
  const canLeave=()=>!busy&&(!changed||confirm("Discard unsaved warehouse entries?"));
  function filter(){
    const q=search.trim().toLowerCase();
    let n=0;
    for(const row of root.querySelectorAll("[data-groups]")){
      row.hidden=Boolean((group&&!row.dataset.groups.split(" ").includes(group))||(q&&!row.textContent.toLowerCase().includes(q)));
      if(!row.hidden)n++;
    }
    const total=$("#whTotal");
    if(total)total.textContent=n?n+" records":"No matching records";
  }
  function tools(prompt,filters){
    return '<div class="wh-tools"><label>Search<input id="whSearch" type="search" value="'+esc(search)+'" placeholder="'+prompt+'"></label>'+
      '<label>Filter<select id="whGroup">'+option("","All records")+Object.entries(filters).map(([k,v])=>option(k,v)).join("")+
      '</select></label><span id="whTotal" role="status"></span></div>';
  }
  function queue(){
    return tools("Order, SKU or tracking",stages)+data.queue.map(o=>{
      const stage=o.stage||o.status;
      const lineList=checks=>o.lines.map(l=>{
        const title=esc(unit(l)+" × "+l.quantity+(l.bin?" · "+l.bin:""));
        return checks?'<label class="wh-check"><input type="checkbox" required data-item="'+l.id+'" data-units="'+l.quantity+'"><span>'+title+'</span></label>'+
          (stage==="returning"?count("Damaged units · "+l.sku,l.id,l.quantity,0):""):'<p>'+title+'</p>';
      }).join("");
      const task=(a,body="")=>form(a,body,'data-number="'+esc(o.number)+'"');
      const audit=note("Operational note");
      let controls="";
      if(o.blocked)controls="<p>Waiting for the original parcel to pass inspection.</p>";
      else if(stage==="pending_payment")controls="<p>Verify payment in the order record first.</p>";
      else if(stage==="confirmed")controls=task("processing",audit);
      else if(stage==="processing"||stage==="picked")controls=task(stage==="picked"?"pack":"pick",lineList(true)+
        (stage==="picked"?'<label class="wh-check"><input type="checkbox" required>Packaging, address and packing slip checked</label>':"")+audit);
      else if(stage==="packed")controls=task("shipped",field("Courier","courier")+field("Tracking reference","tracking")+audit);
      else if(stage==="shipped")controls=task("delivered",audit)+expand("Delivery issue",task("fail",audit));
      else if(stage==="failed_attempt")controls=task("retry",audit)+expand("Return parcel to WA",task("rto",audit));
      else if(stage==="returning")controls=management()?task("inspect",'<p>Check every item on arrival. Undamaged units will return to stock.</p>'+lineList(true)+note("Inspection result")):"<p>Requires management inspection.</p>";
      else controls="<p>Stock classified. Reconcile payment or replacement manually. No automatic settlement.</p>";
      return '<article class="panel wh-record" data-groups="'+stage+'"><div class="wh-heading"><h3>'+esc(o.number)+'</h3>'+tag(stages[stage])+
        '</div><small>'+esc(date(o.placed_at))+" · Payment "+esc(o.payment)+'</small>'+
        (o.tracking_number?'<p>'+esc(o.courier_name+" · "+o.tracking_number)+'</p>':"")+
        (["processing","picked"].includes(stage)||stage==="returning"&&management()?"":lineList(false))+
        '<div class="wh-links">'+button('data-order-link="'+esc(o.number)+'"',"Order details ↗")+
        '<a class="row-action" href="'+esc(API+"/admin/orders/"+encodeURIComponent(o.number)+"/documents/packing-slip")+'">Packing slip ↓</a></div>'+controls+'</article>';
    }).join("");
  }
  function stock(){
    const priced=data.stock.filter(s=>s.cost!=null);
    const unknown=sum(data.stock,s=>s.cost==null?s.hand:0);
    return (management()?'<p class="wh-hint">Recorded cost of sellable stock including reservations · <b>'+
      cash(sum(priced,s=>s.hand*Number(s.cost)))+'</b> · '+unknown+' units excluded for missing costs. Damaged units are held separately.</p>':"")+
      tools("Product, SKU, colour, size or bin",{low:"Low stock",out:"Sold out",held:"Reserved",damaged:"Damaged",awaiting:"Awaiting inspection",hidden:"Inactive"})+
      data.stock.map(s=>{
        const free=s.hand-s.held,low=s.active&&free<=s.threshold;
        const groups=[!s.active?"hidden":"",low?"low":"",s.active&&!free?"out":"",s.damaged?"damaged":"",s.held?"held":"",s.awaiting?"awaiting":""].join(" ");
        const attrs='data-variant="'+s.id+'" data-revision="'+s.revision+'"';
        return '<details class="wh-slot" data-groups="'+groups+'"><summary><span><b>'+esc(s.name+" · "+s.colour+" / "+s.size)+'</b><small>'+
          esc(s.sku+" · "+(s.bin||"No bin"))+'</small></span>'+tag(!s.active?"Inactive":!free?"Sold out":low?"Low · "+free:free+" available")+
          '</summary><p>On hand '+s.hand+' · Reserved '+s.held+' · Damaged '+s.damaged+' · Returns received to date '+s.returned+' · Awaiting inspection '+s.awaiting+'</p>'+
          (management()?'<p>'+ (s.cost==null?"Unit cost missing":"Unit cost "+cash(s.cost)+" · On-hand value "+cash(s.hand*Number(s.cost)))+'</p>'+button('data-ledger="'+s.id+'"',"Movement history"):"")+
          form("store",field("Warehouse / aisle / bin","bin",'required minlength="2" maxlength="80" value="'+esc(s.bin)+'"'),attrs)+
          (management()&&free?expand("Report damage",form("damage",count("Damaged units","quantity",free)+note("Reason"),attrs)):"")+'</details>';
      }).join("");
  }
  function poLine(){
    return '<div class="wh-line"><label>Product variant<select required name="variant">'+option("","Select SKU")+choices()+'</select></label>'+
      count("Units","quantity")+field("Supplier unit cost (PKR)","cost",'type="number" required min="0" step=".01" max="1000000"')+
      button("data-remove","Remove line")+'</div>';
  }
  function supply(){
    const suppliers=data.suppliers.map(s=>option(s.id,s.name)).join("");
    return '<div class="panel">'+expand("New supplier or manufacturer",form("supplier",field("Name","name",'required minlength="2" maxlength="120"')+
      '<label>Partner type<select name="kind"><option value="supplier">Supplier</option><option value="manufacturer">Manufacturer</option></select></label>'+
      field("Contact or reference","contact",'maxlength="180"')))+
      (suppliers?expand("New purchase order",form("purchase",'<label>Partner<select name="supplier">'+suppliers+'</select></label>'+
        field("PO reference","reference")+'<div id="whLines">'+poLine()+'</div>'+button("data-add","Add another SKU")+"<p>Use a unique PO reference. This records a commitment only.</p>")):"<p>Add a supplier to create a purchase order.</p>")+
      '</div><p class="wh-hint">Costs below reflect quantities delivered, including damage. Open commitments cover undelivered units. Neither amount is a payment balance.</p>'+
      tools("Partner or contact",{manufacturer:"Manufacturers",supplier:"Suppliers"})+data.suppliers.map(s=>{
        const lines=data.lines.filter(l=>l.supplier===s.name);
        return '<section class="panel" data-groups="'+s.kind+'"><div class="wh-heading"><h3>'+esc(s.name)+'</h3>'+tag(s.kind)+'</div><p>'+esc(s.contact)+'</p><p>Received · '+
          cash(sum(lines,l=>l.received*Number(l.cost)))+' &nbsp; Open · '+cash(sum(lines,l=>l.closed_at?0:(l.quantity-l.received)*Number(l.cost)))+'</p></section>';
      }).join("");
  }
  function inbound(){
    const orders=new Map();
    for(const l of data.lines){if(!orders.has(l.id))orders.set(l.id,[]);orders.get(l.id).push(l);}
    return tools("PO, delivery reference or SKU",{open:"Open",partial:"Part delivered",closed:"Received",short:"Closed short",damage:"Damage recorded"})+
      [...orders.values()].map(lines=>{
        const o=lines[0],expected=sum(lines,l=>l.quantity),received=sum(lines,l=>l.received);
        const stage=o.closed_at?received===expected?"closed":"short":received?"partial":"open";
        const attrs='data-purchase="'+o.id+'"';
        return '<article class="panel wh-record" data-groups="'+stage+(lines.some(l=>l.damaged)?" damage":"")+'"><div class="wh-heading"><h3>'+esc(o.reference+" · "+o.supplier)+'</h3>'+
          tag(({closed:"Received",open:"Open",partial:"Part delivered",short:"Closed short"})[stage])+'</div><p>'+esc(date(o.created_at))+' · '+received+' of '+expected+' units received</p>'+
          lines.map(l=>{
            const due=l.quantity-l.received;
            return '<div class="wh-incoming"><b>'+esc(unit(byId(l.variant_id)))+'</b><p>'+l.received+' received · '+l.damaged+' damaged · '+due+(o.closed_at?" short":" remaining")+
              (management()?" · "+cash(l.cost)+" each":"")+'</p>'+
              (due&&!o.closed_at?expand("Receive delivery",form("receive",field("Delivery reference","reference")+count("Units received","quantity",due)+count("Damaged within delivery","damaged",due,0)+note("Quality inspection"),
                attrs+' data-variant="'+l.variant_id+'" data-expected="'+l.received+'"')):"")+'</div>';
          }).join("")+(o.close_reason?'<p>'+esc(o.close_reason)+'</p>':"")+
          (!o.closed_at&&management()?expand("Close remaining units short",form("close",note("Discrepancy reason"),attrs)):"")+
          (received?expand("Receipt history",data.receipts.filter(r=>r.purchase===o.reference).map(r=>'<p>'+esc([date(r.received_at),r.reference,r.sku,r.received+" arrived",r.damaged+" damaged",r.inspection].join(" · "))+'</p>').join("")):"")+'</article>';
      }).join("");
  }
  async function history(before=""){
    const token=++generation;
    $("#whMore")?.remove();
    const target=$("#whEvents");
    if(!before)target.textContent="Loading stock history…";
    try{
      const {movements,more}=await api(base+"/movements?"+new URLSearchParams({...variant&&{variant},...before&&{before}}));
      if(token!==generation)return;
      if(!before)target.textContent=movements.length?"":"No movements recorded for this selection.";
      const delta=n=>n>0?"+"+n:n;
      target.insertAdjacentHTML("beforeend",movements.map(m=>'<div class="panel"><small>'+esc(date(m.recorded_at))+'</small><h3>'+esc(m.sku)+'</h3><p>'+esc(m.reason)+
        '</p><p>On hand '+delta(m.on_hand_delta)+' → '+m.on_hand+' · Reserved '+delta(m.reserved_delta)+' → '+m.reserved+' · Damaged '+delta(m.damaged_delta)+' → '+m.damaged+'</p></div>').join(""));
      if(more){
        target.insertAdjacentHTML("afterend",button('id="whMore"',"More movements"));
        $("#whMore").onclick=()=>history(movements.at(-1).id);
      }
    }catch(e){if(token===generation)message.textContent=e.message;}
  }
  function draw(){
    changed=false;
    ++generation;
    bar.innerHTML=Object.entries(labels).filter(([key])=>management()||!["supply","history"].includes(key))
      .map(([key,label])=>button('data-tab-wh="'+key+'" aria-pressed="'+(tab===key)+'"',label)).join("");
    if(tab==="history"){
      root.innerHTML='<label>Stock history since tracking began<select id="whProduct">'+option("","All SKUs")+choices()+'</select></label><div id="whEvents"></div>';
      $("#whProduct").value=variant;
      $("#whProduct").onchange=e=>{variant=e.target.value;void history();};
      void history();
    }else{
      root.innerHTML=({queue,stock,supply,inbound})[tab]();
      $("#whGroup").value=group;
      $("#whGroup").onchange=e=>{group=e.target.value;filter();};
      $("#whSearch").oninput=e=>{search=e.target.value;filter();};
      filter();
    }
  }
  function switchTo(next){
    if(!canLeave())return;
    tab=next;search=group="";message.textContent="";draw();
  }
  async function open(success=""){
    const token=++generation;
    changed=false;
    message.textContent="Loading latest warehouse records…";
    root.replaceChildren();bar.replaceChildren();dash.replaceChildren();
    try{
      const result=await api(base);
      if(token!==generation)return;
      data=result;
      const q=data.queue;
      const pending=q.filter(o=>o.status==="confirmed"||o.status==="processing");
      const inStock=data.stock.filter(s=>s.active);
      dash.innerHTML=tile("To prepare",pending.length,pending.filter(o=>o.blocked).length+" awaiting inspection")+
        tile("Incoming",sum(data.lines,l=>l.closed_at?0:l.quantity-l.received),"Units outstanding")+
        tile("Low stock",inStock.filter(s=>s.hand-s.held<=s.threshold).length,inStock.filter(s=>s.hand===s.held).length+" sold out")+
        tile("Delivery issues",q.filter(o=>o.status==="shipped"&&o.stage).length,sum(data.stock,s=>s.damaged)+" damaged units held");
      draw();
      message.textContent=success;
    }catch(e){if(token===generation)message.textContent=success+" "+e.message+" Refresh to reload.";}
  }
  bar.onclick=e=>{const next=e.target.dataset.tabWh;if(next)switchTo(next);};
  $("#whRefresh").onclick=()=>{if(canLeave())void open();};
  root.oninput=e=>{if(e.target.form)changed=true;};
  root.onclick=e=>{
    const b=e.target;
    if(b.dataset.orderLink&&canLeave()){changed=false;order(b.dataset.orderLink);}
    if(b.dataset.ledger){variant=b.dataset.ledger;switchTo("history");}
    if(b.hasAttribute("data-add")&&$("#whLines").childElementCount<80){$("#whLines").insertAdjacentHTML("beforeend",poLine());changed=true;}
    if(b.hasAttribute("data-remove")&&$("#whLines").childElementCount>1){b.closest(".wh-line").remove();changed=true;}
  };
  root.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const f=e.target,v=Object.fromEntries(new FormData(f));
    const {task:action,number,purchase,variant,expected,revision}=f.dataset;
    const report=$("[role=status]",f);
    if(action==="receive"&&Number(v.damaged)>Number(v.quantity)){report.textContent="Damage cannot exceed received units.";return;}
    if(!confirm(actions[action]+" in test mode? This will refresh the warehouse view."))return;
    const body={action,id:f.dataset.key||crypto.randomUUID(),number,purchase,variant,revision,note:v.note,bin:v.bin,
      name:v.name,kind:v.kind,contact:v.contact,supplier:v.supplier,reference:v.reference};
    f.dataset.key=body.id;
    for(const key of ["quantity","damaged"])if(v[key]!=null)body[key]=Number(v[key]);
    if(expected!=null)body.expected=Number(expected);
    if(action==="purchase")body.lines=Array.from(f.querySelectorAll(".wh-line"),line=>({
      variant:$("select",line).value,quantity:$("[name=quantity]",line).valueAsNumber,cost:Math.round($("[name=cost]",line).valueAsNumber*100)
    }));
    if(f.querySelector("[data-item]"))body.lines=Array.from(f.querySelectorAll("[data-item]"),i=>({
      id:i.dataset.item,quantity:Number(i.dataset.units),damaged:Number(v[i.dataset.item]||0)
    }));
    busy=true;root.inert=true;report.textContent="Saving…";
    try{
      if(["processing","shipped","delivered"].includes(action)){
        await api("/admin/orders/"+encodeURIComponent(number)+"/status",{method:"PATCH",body:JSON.stringify({
          status:action,reason:v.note,tracking:action==="shipped"?{courier:v.courier,number:v.tracking}:undefined
        })});
      }else await api(base,{method:"POST",body:JSON.stringify(body)});
      if(action==="purchase"){tab="inbound";search=group="";}
      await open("Saved · "+actions[action]+" · Test records only");
      message.scrollIntoView({block:"center"});
    }catch(error){report.textContent=error.message;}
    finally{busy=false;root.inert=false;}
  };
  return {open:()=>open(),focus:n=>{tab="queue";search=n;group="";},dirty:()=>changed||busy,
    leave(){if(!canLeave())return false;changed=false;++generation;return true;}};
};
