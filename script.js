(() => {
let products=[
{id:1,name:"Signature Polo Shirt",category:"Men",price:6500,colors:[["Black","#111111"],["Burgundy","#741F2B"],["White","#F7F7F2"]],sizes:["S","M","L","XL"],image:"/product-photo-pending.svg",badge:"SIGNATURE"},
{id:2,name:"Relaxed Pleated Trousers",category:"Men",price:8900,colors:[["Black","#111111"],["Beige","#DCC9A8"],["Charcoal","#55514e"],["Brown","#49352c"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=82",badge:"EVERYDAY"},
{id:3,name:"Women's Co-ord Set",category:"Women",price:14500,colors:[["Black","#111111"],["Cream","#F1E6D2"],["Chocolate Brown","#4A2C20"],["Burgundy","#741F2B"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=82",badge:"TWO-PIECE SET"},
{id:4,name:"Wide-Leg Trousers",category:"Women",price:9200,colors:[["Black","#111111"],["Cream","#F1E6D2"],["Taupe","#a89a88"],["Chocolate","#4A2C20"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=82",badge:"RELAXED FIT"},
{id:5,name:"WA Signature Sweatshirt",category:"Unisex",price:8500,colors:[["Black","#111111"],["Burgundy","#741F2B"],["Beige","#DCC9A8"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=82",badge:"WINTER ESSENTIAL"},
{id:6,name:"Boxy-Fit Shirt",category:"Unisex",price:7800,colors:[["Black","#111111"],["Burgundy","#741F2B"],["Olive Green","#4B5135"],["Beige","#DCC9A8"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=82",badge:"RELAXED SILHOUETTE"},
{id:7,name:"People Not Trends Boxy Tee",category:"Unisex",price:4800,colors:[["Black","#111111"],["Burgundy","#741F2B"],["Olive Green","#4B5135"],["Beige","#DCC9A8"]],sizes:["S","M","L","XL"],image:"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=82",badge:"WA STATEMENT"}
];
const editorialReferences=p=>p.galleryImages?.length?p.galleryImages:[p.image,"https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=82","https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=900&q=82","https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=82"];
const productDetails={1:{intro:"A clean everyday polo with a considered silhouette.",design:"Collared neckline · Half sleeves · Small WA monogram on the left chest",brand:"Monogram colour: white on black; black on burgundy and white."},2:{intro:"Relaxed tailoring with pleats for a considered everyday shape.",design:"Relaxed fit · Pleated front · Four launch colour options",brand:"Designed for the WA everyday wardrobe."},3:{intro:"A coordinated two-piece look built around ease and proportion.",design:"Matching top and bottom · Extended shirt length · Four launch colours",brand:"No visible logo or monogram on the co-ord set."},4:{intro:"A wide-leg silhouette for ease and structure in everyday dressing.",design:"Wide-leg cut · Four launch colour options",brand:"A versatile separate for a considered rotation."},5:{intro:"A winter layer with a clean, collarless silhouette.",design:"Full sleeves · Collarless neckline · Black, burgundy and beige",brand:"No logo on the front; large WA logo on the back."},6:{intro:"A relaxed boxy-fit shirt with a distinctive back statement.",design:"Boxy silhouette · Black, burgundy, olive green and beige",brand:"People not trends on the back in a vertical layout."},7:{intro:"An everyday boxy tee with the WA point of view built into the details.",design:"Boxy fit · Black, burgundy, olive green and beige",brand:"WA monogram on the front; People not trends on the back."}};
const memoryStorage=new Map();
const storage={
 getItem(key){
  if(memoryStorage.has(key))return memoryStorage.get(key);
  try{return window.localStorage.getItem(key);}catch{return null;}
 },
 setItem(key,value){
  memoryStorage.set(key,value);
  try{window.localStorage.setItem(key,value);}catch{}
 },
 removeItem(key){
  memoryStorage.set(key,null);
  try{window.localStorage.removeItem(key);}catch{}
 }
};
function readBag(){
 try{
  const saved=JSON.parse(storage.getItem("wa-preview-bag")||"[]");
  return Array.isArray(saved)?saved.filter(item=>item&&(typeof item.id==="number"||typeof item.id==="string")&&typeof item.size==="string"&&typeof item.color==="string"&&Number.isSafeInteger(item.qty)&&item.qty>0):[];
 }catch{return [];}
}
let activeFilter="All",query="",bag=readBag();
let pendingCatalogue=null, signatureRack, campaignSettings;
function applyCampaign(){
 if(!campaignSettings||!WA_DATABASE_PREVIEW)return;
 signatureRack?.lead?.(campaignSettings.rackLead);
 $$("[data-look]").forEach((frame,i)=>{
  const look=campaignSettings.looks?.[i];
  if(!look)return;
  const product=products.find(p=>p.id===look.product);
  if(look.product&&!product)return;
  if(look.title)frame.querySelector(".look-frame-title").textContent=look.title;
  if(!product)return;
  frame.dataset.pieceId=product.id;
  frame.querySelector(".look-frame-cta").textContent="Shop this piece ↗";
  const image=new Image();
  image.onload=()=>{
   if(frame.dataset.pieceId===product.id){
    frame.querySelector("img")?.remove();
    image.alt="";frame.prepend(image);
   }
  };
  image.src=product.uploadedImages.find(p=>p.url.endsWith("/"+look.photo))?.url||product.image;
 });
}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const themeToggle=$("#themeToggle");
const savedTheme=storage.getItem("wa-theme")==="dark"?"dark":"light";
function applyTheme(theme){document.documentElement.dataset.theme=theme;storage.setItem("wa-theme",theme);themeToggle.innerHTML='<span class="theme-icon" aria-hidden="true">'+(theme==="dark"?"☀":"☾")+'</span>';themeToggle.setAttribute("aria-label",theme==="dark"?"Switch to light mode":"Switch to dark mode");themeToggle.setAttribute("title",theme==="dark"?"Switch to light mode":"Switch to dark mode");}
applyTheme(savedTheme);
themeToggle.addEventListener("click",()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));

const currency=new Intl.NumberFormat("en-PK",{style:"currency",currency:"PKR",minimumFractionDigits:0,maximumFractionDigits:2});
const money=n=>currency.format(n);
function openCountryGate(){
 setMobileMenu(false);
 const gate=$("#countryGate");
 gate.classList.remove("is-hidden");
 document.body.classList.add("country-gate-open");
 for(const element of document.body.children){
  if(element!==gate)element.inert=true;
 }
 $("#countryContinue").focus({preventScroll:true});
}
renderProducts();renderBag();
$("#countrySwitch").addEventListener("click",()=>location.assign("./"));
function catalogueSearchText(value){
 return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
function sizeOrder(a,b){
 const sizes=["XXS","XS","S","M","L","XL","XXL","3XL"];
 const rank=value=>sizes.includes(value)?sizes.indexOf(value):sizes.length;
 return rank(a)-rank(b)||a.localeCompare(b,"en",{numeric:true});
}
function updateCatalogueOptions(){
 for(const [id,values,label] of [
  ["collectionSize",products.flatMap(product=>product.sizes).sort(sizeOrder),"Any size"],
  ["collectionColour",products.flatMap(product=>product.colors.map(([name])=>name)).sort(),"Any colour"],
 ]){
  const select=document.getElementById(id);
  const selected=select.value;
  const options=[...new Set(values)];
  if(select.options.length===options.length+1&&options.every((value,index)=>select.options[index+1].value===value))continue;
  select.replaceChildren(new Option(label,""),...options.map(value=>new Option(value,value)));
  if(options.includes(selected))select.value=selected;
 }
}
function renderProducts(){
 updateCatalogueOptions();
 const size=$("#collectionSize").value;
 const colour=$("#collectionColour").value;
 const terms=catalogueSearchText(query.replace(/(men|women)[’']s\b/gi,"$1")).split(" ").filter(Boolean);
 const searchedColour=terms.length?products.flatMap(p=>p.colors).find(([name])=>terms.includes(catalogueSearchText(name)))?.[0]:null;
 const stock=$("#collectionStock").value,band=$("#collectionPrice").value;
 const inBand=price=>!band||(band==="under"?price<5000:band==="middle"?price>=5000&&price<10000:price>=10000);
 const matches=new Map();
 const suggestions=new Set();
 const list=products.filter(product=>{
  // Include unhyphenated names such as "coord" and "wideleg" in suggestions and results.
  const joinedName=product.name.replace(/[-‐‑–]/g,"");
  const searchable=catalogueSearchText([product.name,joinedName,product.category,product.description,...product.colors.map(([name])=>name)].join(" "));
  if(!terms.every(term=>{
   if(["men","mens","menswear"].includes(term))return product.category==="Men";
   if(["women","womens","womenswear"].includes(term))return product.category==="Women";
   return searchable.includes(term);
  }))return false;
  if(activeFilter!=="All"&&product.category!==activeFilter)return false;
  // A price, size and colour must belong to the same purchasable variant.
  const scoped=(product.variants||[]).filter(v=>(!size||v.size===size)&&(!colour||v.colour===colour)&&
    (!searchedColour||v.colour===searchedColour));
  const available=scoped.filter(v=>v.available);
  const sold=Boolean(product.variants&&!available.length);
  if(product.variants&&!scoped.length)return false;
  if(stock==="sold"?!sold:sold&&(stock==="available"||size||colour))return false;
  const options=(sold?scoped:available).map(v=>({...v,price:v.price_minor==null?product.price:Number(v.price_minor)/100}))
    .filter(v=>inBand(v.price)).sort((a,b)=>a.price-b.price||Number(b.size==="M")-Number(a.size==="M"));
  if(product.variants&&!options.length)return false;
  if(!product.variants&&(!inBand(product.price)||(size&&!product.sizes.includes(size))||(colour&&!product.colors.some(([name])=>name===colour))))return false;
  const selected=options[0];
  const shade=selected?.colour||colour||product.colors[0][0];
  const fit=selected?.size||size;
  const image=product.variants?(productGallery(product,shade,fit)[0]||"/product-photo-pending.svg"):product.image;
  matches.set(product,{shade,fit,image,sold,price:selected?.price??product.price,
    sizes:product.variants?product.sizes.filter(key=>options.some(v=>v.size===key)):product.sizes});
  suggestions.add(product.name);
  return true;
 });
 const hints=$("#pieceSuggestions");
 hints.replaceChildren(...[...suggestions].slice(0,8).map(name=>new Option(name,name)));
 const sort=$("#sortSelect").value;
 if(sort==="low")list.sort((a,b)=>matches.get(a).price-matches.get(b).price);
 if(sort==="high")list.sort((a,b)=>matches.get(b).price-matches.get(a).price);
 if(sort==="name")list.sort((a,b)=>a.name.localeCompare(b.name));
 $("#productTotal").textContent=list.length+(list.length===1?" piece":" pieces");
 $("#productGrid").innerHTML=list.map((p,index)=>{
  const {shade,fit,image,sold,price,sizes}=matches.get(p);
  return `<article class="product-card" style="--card-index:${index}">
  <div class="product-image-wrap">
   <img class="product-image" src="${escapeTestHtml(productPhotoUrl(image,"card"))}" alt="${escapeTestHtml(p.imageAlt?.[image]||p.name+' — campaign reference')}" loading="lazy" decoding="async">
   <button class="quick-add" type="button" data-add="${escapeTestHtml(p.id)}" aria-label="View ${escapeTestHtml(p.name)} details">Choose options <span aria-hidden="true">↗</span></button>
  </div>
  <div class="product-meta">
   <div class="product-category">${escapeTestHtml(p.category)}</div>
   <div class="product-title-row"><h3 class="product-title">${p.slug?'<a href="'+escapeTestHtml(productPageUrl(p.slug,shade,fit))+'">'+escapeTestHtml(p.name)+'</a>':escapeTestHtml(p.name)}</h3><span class="product-price">${money(price)}</span></div>
   <div class="product-colors" aria-label="Choose a colour to view product options">
    ${p.colors.map((c,i)=>`<button class="swatch-button ${c[0]===shade?"is-default":""}" type="button" data-swatch-product="${escapeTestHtml(p.id)}" data-swatch-color="${escapeTestHtml(c[0])}" aria-label="View ${escapeTestHtml(p.name)} in ${escapeTestHtml(c[0])}" title="${escapeTestHtml(c[0])}" style="--swatch:${c[1]}"><span class="swatch"></span></button>`).join("")}
    <span class="color-count">${p.colors.length} colours</span>
   </div>
   <div class="product-sizes">${sold?"Sold out":escapeTestHtml(sizes.join(" · "))}</div>
  </div>
 </article>`}).join("")||(products.length
  ? '<div class="shop-empty"><p>No pieces match your filters.</p><button type="button" id="clearCollection">Clear filters</button></div>'
  : '<div class="shop-empty"><p>There are no pieces available to browse right now.</p></div>');
 $$("#productGrid img.product-image").forEach((image,index)=>{
  image.addEventListener("error",()=>{
   const placeholder="/product-photo-pending.svg";
   if(image.src===new URL(placeholder,location.origin).href)return;
   image.alt=list[index].name+" — photograph pending";
   image.removeAttribute("srcset");
   image.src=placeholder;
  },{once:true});
 });
 $("#clearCollection")?.addEventListener("click",()=>{resetVariantFilters();setCollectionFilter("All","");$("#collectionSearch").focus();});
 $$("#productGrid [data-add]").forEach((button,index)=>{
  const product=list[index],match=matches.get(product);
  button.closest(".product-image-wrap").addEventListener("click",()=>openProductOptions(product.id,match.shade,match.fit));
  button.closest(".product-card").querySelectorAll("[data-swatch-product]").forEach(swatch=>{
   swatch.addEventListener("click",()=>openProductOptions(product.id,swatch.dataset.swatchColor,size||match.fit));
  });
 });
}
function reconcileBag(previousBag,previousProducts,catalogue){
 return previousBag.flatMap(item=>{
  let current=catalogue.find(product=>String(product.id)===String(item.id));
  if(!current&&typeof item.id==="number"){
   const reference=previousProducts.find(product=>product.id===item.id);
   const matches=catalogue.filter(product=>product.name===reference?.name);
   if(matches.length===1)current=matches[0];
  }
  return current?.variants.some(variant=>variant.colour===item.color&&variant.size===item.size&&variant.available)
   ? [{...item,id:current.id}] : [];
 });
}
function saveBag(){storage.setItem("wa-preview-bag",JSON.stringify(bag));renderBag()}
let optionProduct=null,optionColor="",optionSize="M";
function productPhotoUrl(url,size){
 return /\/catalog\/photos\/[0-9a-f-]{36}$/i.test(url)?url+"?size="+size:url;
}
function productGallery(product,colour,size){
 const scoped=product.uploadedImages||[];
 const variant=product.variants?.find(item=>item.colour===colour&&item.size===size);
 const exact=variant?.id?scoped.filter(photo=>photo.variantId===variant.id):[];
 if(exact.length)return exact.map(photo=>photo.url);
 if(!product.variants)return editorialReferences(product);
 const matching=scoped.filter(photo=>!photo.variantId&&photo.colour===colour);
 if(matching.length)return matching.map(photo=>photo.url);
 const privateToOption=new Set(scoped.filter(photo=>photo.variantId||photo.colour).map(photo=>photo.url));
 return (product.galleryImages||[]).filter(url=>!privateToOption.has(url));
}
let optionGallery=[], optionImageIndex=0;
const photoDialog=$("#productPhotoViewer"),viewerImage=$("#productViewerImage");
const productPageSlug=new URLSearchParams(location.search).get("product");
const deferredFilters=new Map();
const collectionControls={filterSize:"collectionSize",filterColour:"collectionColour",price:"collectionPrice",stock:"collectionStock",sort:"sortSelect"};
function collectionParams(){
 const params=new URLSearchParams({store:"pk"});
 if(productPageSlug){
  const source=new URLSearchParams(location.search);
  for(const key of ["category","search",...Object.keys(collectionControls)]){
   if(source.get(key))params.set(key,source.get(key));
  }
 }else{
  if(activeFilter!=="All")params.set("category",activeFilter);
  if(query)params.set("search",query);
  for(const [key,id] of Object.entries(collectionControls)){
   const control=document.getElementById(id);
   if(control.selectedIndex>0)params.set(key,control.value);
  }
 }
 return params;
}
function productPageUrl(slug,colour,size,withFilters=true){
 const params=new URLSearchParams({store:"pk",product:slug});
 if(colour)params.set("colour",colour);
 if(size)params.set("size",size);
 if(withFilters)for(const [key,value] of collectionParams())params.set(key,value);
 return "?"+params;
}
function prepareProductPage(){
 const main=$("#mainContent");
 for(const node of main.children)node.hidden=true;
 const page=document.createElement("section");
 page.className="dedicated-product";
 page.innerHTML='<a class="product-page-back" href="?store=pk#shop">← Back to collection</a><p id="productPageStatus" role="status">Loading product…</p>';
 page.querySelector(".product-page-back").href="?"+collectionParams()+"#shop";
 main.append(page);
 for(const link of $$('a[href="#shop"], a[href="#story"], a[href="#help"], a[href="#top"]')){
  const target=link.getAttribute("href");
  const params=new URLSearchParams({store:"pk"});
  if(target==="#shop"&&["Men","Women","Unisex"].includes(link.dataset.filter))params.set("category",link.dataset.filter);
  link.href="?"+params+target;
 }
}
function showDedicatedProduct(){
 const product=products.find(item=>item.slug===productPageSlug);
 const status=$("#productPageStatus");
 // A checkout price refresh must also update the open product and its recommendations.
 $$(".dedicated-product .product-page-related").forEach(node=>node.remove());
 if(!product){
  status.hidden=false;
  status.textContent="This product is unavailable.";
  $("#productOptionsModal").hidden=true;
  optionProduct=null;
  return;
 }
 $("#productOptionsModal").hidden=false;
 status.hidden=true;
 document.title=product.name+" | Waqar Al Anabi";
 const section=$("#productOptionsModal");
 section.classList.remove("product-options-modal");
 section.removeAttribute("role");
 section.removeAttribute("aria-modal");
 section.removeAttribute("aria-hidden");
 $("#productOptionsClose").hidden=true;
 $(".dedicated-product").append(section);
 const params=new URLSearchParams(location.search);
 openProductOptions(product.id,params.get("colour"),params.get("size"));
 const heading=document.createElement("h1");
 heading.id="productOptionsTitle";
 heading.textContent=product.name;
 $("#productOptionsTitle").replaceWith(heading);
 const candidates=products.filter(item=>item.id!==product.id&&item.slug);
 const selected=ids=>(Array.isArray(ids)?ids:[]).map(id=>candidates.find(item=>item.id===id)).filter(Boolean);
 const look=selected(product.specifications?.completeLook);
 const curated=selected(product.specifications?.related);
 const related=curated.length?curated:candidates.filter(item=>!look.includes(item))
  .sort((left,right)=>Number(right.category===product.category)-Number(left.category===product.category)).slice(0,3);
 for(const [title,pieces] of [["Complete the Look",look],["More from the collection",related]]){
  if(!pieces.length)continue;
  const list=document.createElement("section");
  list.className="product-page-related";
  list.innerHTML='<h2>'+title+'</h2><ul>'+pieces.map(item=>
   '<li><a href="'+escapeTestHtml(productPageUrl(item.slug))+'">'+escapeTestHtml(item.name)+'</a></li>').join("")+'</ul>';
  $(".dedicated-product").append(list);
 }
}
function renderOptionGallery(){
 optionGallery=productGallery(optionProduct,optionColor,optionSize);
 optionImageIndex=0;
 $(".options-visual").innerHTML=optionGallery.length?
  '<button type="button" class="product-zoom-trigger" aria-label="Open product photo viewer"><img class="options-product-image" id="activeProductImage" alt=""></button>'+
  '<div class="options-gallery-thumbs">'+optionGallery.map((src,index)=>
   '<button type="button" class="options-gallery-thumb" data-gallery-index="'+index+'" aria-label="Show image '+(index+1)+'"><img src="'+escapeTestHtml(productPhotoUrl(src,'thumb'))+'" alt="" loading="lazy"></button>').join("")+'</div>'+
  '<span class="options-image-note">'+(optionProduct.galleryImages?.length?"Product photography":"Editorial references · final photographs pending")+'</span>':
  '<p class="product-photo-missing" role="status">Photos for '+escapeTestHtml(optionColor)+' are coming soon.</p>';
 if(optionGallery.length)showOptionImage(0);
}
function showOptionImage(index){
 optionImageIndex=(index+optionGallery.length)%optionGallery.length;
 const src=optionGallery[optionImageIndex],alt=optionProduct.imageAlt?.[src]||optionProduct.name;
 const image=$("#activeProductImage");
 image.src=productPhotoUrl(src,"card");
 if(image.src!==new URL(src,location.href).href){
  image.srcset=productPhotoUrl(src,"card")+" 1x, "+src+" 2x";
 }else image.removeAttribute("srcset");
 image.alt=alt;
 $$("[data-gallery-index]").forEach(button=>{
  const active=Number(button.dataset.galleryIndex)===optionImageIndex;
  button.classList.toggle("selected",active);
  button.setAttribute("aria-pressed",String(active));
 });
 if(photoDialog.open){
  viewerImage.src=src;
  viewerImage.alt=alt;
  setViewerZoom(1);
  $("#productViewerCount").textContent=(optionImageIndex+1)+" / "+optionGallery.length;
 }
}
const viewerStage=viewerImage.parentElement;
let viewerZoom=1;
function setViewerZoom(scale){
 viewerZoom=Math.max(1,Math.min(3,scale));
 viewerImage.classList.toggle("is-magnified",viewerZoom>1);
 viewerImage.style.setProperty("--viewer-width",(viewerZoom*100)+"%");
 $("#productViewerZoom").setAttribute("aria-pressed",String(viewerZoom>1));
 if(viewerZoom===1)viewerStage.scrollTo(0,0);
}
function toggleViewerZoom(){setViewerZoom(viewerZoom>1?1:2);}
const touchDistance=touches=>Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);
let touchGesture=null, lastTap=null;
viewerStage.addEventListener("touchstart",event=>{
 const [first]=event.touches;
 if(event.touches.length===2){
  touchGesture={pinch:touchDistance(event.touches),zoom:viewerZoom};
  return;
 }
 if(event.touches.length!==1)return;
 touchGesture={x:first.clientX,y:first.clientY,left:viewerStage.scrollLeft,top:viewerStage.scrollTop};
},{passive:true});
viewerStage.addEventListener("touchmove",event=>{
 if(!touchGesture)return;
 event.preventDefault();
 if(event.touches.length===2&&touchGesture.pinch){
  setViewerZoom(touchGesture.zoom*touchDistance(event.touches)/touchGesture.pinch);
 }else if(event.touches.length===1&&viewerZoom>1&&touchGesture.x!==undefined){
  const [touch]=event.touches;
  viewerStage.scrollLeft=touchGesture.left+touchGesture.x-touch.clientX;
  viewerStage.scrollTop=touchGesture.top+touchGesture.y-touch.clientY;
 }
},{passive:false});
viewerStage.addEventListener("touchend",event=>{
 if(event.touches.length)return;
 const gesture=touchGesture;
 touchGesture=null;
 const [touch]=event.changedTouches;
 if(!gesture||gesture.pinch||!touch){lastTap=null;return;}
 const dx=touch.clientX-gesture.x,dy=touch.clientY-gesture.y;
 if(viewerZoom===1&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5){
  showOptionImage(optionImageIndex+(dx<0?1:-1));
  lastTap=null;
  return;
 }
 if(Math.hypot(dx,dy)>12){lastTap=null;return;}
 const now=performance.now();
 if(lastTap&&now-lastTap.time<300&&Math.hypot(touch.clientX-lastTap.x,touch.clientY-lastTap.y)<26){
  toggleViewerZoom();
  lastTap=null;
 }else lastTap={time:now,x:touch.clientX,y:touch.clientY};
});
viewerStage.addEventListener("touchcancel",()=>{touchGesture=null;lastTap=null;});
photoDialog.addEventListener("close",()=>{touchGesture=null;lastTap=null;});
$("#productViewerPrev").onclick=()=>showOptionImage(optionImageIndex-1);
$("#productViewerNext").onclick=()=>showOptionImage(optionImageIndex+1);
$("#productViewerZoom").onclick=toggleViewerZoom;
viewerImage.ondblclick=event=>{if(!event.sourceCapabilities?.firesTouchEvents)toggleViewerZoom();};
photoDialog.addEventListener("keydown",event=>{
 if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
 event.preventDefault();
 showOptionImage(optionImageIndex+(event.key==="ArrowLeft"?-1:1));
});
function variantPrice(product,colour,size){
 const price=product?.variants?.find(item=>item.colour===colour&&item.size===size)?.price_minor;
 return price==null?(product?.price??0):Number(price)/100;
}
function updateOptionPrice(){
 if(optionProduct?.slug){
  signatureRack?.sync(optionProduct,optionColor,optionSize);
  const link=$("#productOptionsContent a.product-page-link");
  const href=productPageUrl(optionProduct.slug,optionColor,optionSize);
  if(link)link.href=href;
  if(productPageSlug&&location.search!==href)history.replaceState(history.state,"",href+location.hash);
 }
 $(".options-price").textContent=money(variantPrice(optionProduct,optionColor,optionSize));
 const unavailable=WA_DATABASE_PREVIEW&&!optionProduct.variants.some(item=>item.colour===optionColor&&item.size===optionSize&&item.available);
 $("#confirmAddToBag").disabled=unavailable;
 if(unavailable)$("#confirmAddToBag").textContent="Unavailable in this colour and size";
 else $("#confirmAddToBag").innerHTML='Add to bag <span aria-hidden="true">↗</span>';
}
function productSpecifications(product){
 const specs=product.specifications||{};
 return [["Fabric", [specs.fabric,specs.gsm?specs.gsm+" GSM":""].filter(Boolean).join(" · ")],
  ["Fit",specs.fit],["Model sizing",specs.model],["Care",specs.care],["Size guide",specs.sizeGuide]]
  .filter(([,value])=>value).map(([label,value])=>
   '<details class="options-size-guide product-specification"><summary>'+label+'</summary><p>'+escapeTestHtml(value)+'</p></details>').join("");
}
function openProductOptions(id, initialColor=null, initialSize=null){
 const p=products.find(x=>String(x.id)===String(id));if(!p)return;
 optionProduct=p;
 optionColor=p.colors.some(c=>c[0]===initialColor)?initialColor:(p.variants?.find(v=>v.available)?.colour??p.colors[0][0]);
 const sizes=p.variants?.length?p.sizes.filter(size=>p.variants.some(variant=>variant.colour===optionColor&&variant.size===size&&variant.available)):p.sizes;
 // An explicitly requested sold-out combination must never silently become another size.
 const exact=p.variants?.some(v=>v.colour===optionColor&&v.size===initialSize);
 optionSize=exact||sizes.includes(initialSize)?initialSize:sizes.includes("M")?"M":sizes[0]||"";
 const details=productDetails[p.id]||{intro:p.description||'A considered piece from the WA collection.',design:'Available in selected colours and sizes.',brand:'People not trends.'};
 $("#productOptionsContent").innerHTML=`<div class="options-visual"></div><div class="options-product-info"><p class="eyebrow">${escapeTestHtml(p.category)}</p><h2 id="productOptionsTitle">${escapeTestHtml(p.name)}</h2><p class="options-price">${money(p.price)}</p><p class="options-description">${escapeTestHtml(details.intro)}</p><div class="options-detail-block"><span>DESIGN NOTES</span><p>${escapeTestHtml(details.design)}</p></div><div class="options-detail-block"><span>THE WA DETAIL</span><p>${escapeTestHtml(details.brand)}</p></div><fieldset class="option-field"><legend>Colour: <strong id="selectedColour">${escapeTestHtml(optionColor)}</strong></legend><div class="option-swatches">${p.colors.map((c,i)=>`<button type="button" class="option-swatch ${c[0]===optionColor?"selected":""}" data-option-color="${escapeTestHtml(c[0])}" aria-label="${escapeTestHtml(c[0])}" aria-pressed="${c[0]===optionColor}" title="${escapeTestHtml(c[0])}" style="--swatch:${c[1]}"></button>`).join("")}</div></fieldset><fieldset class="option-field"><legend>Size</legend><div class="option-sizes">${p.sizes.map((s,i)=>{const available=!p.variants?.length||p.variants.some(v=>v.colour===optionColor&&v.size===s&&v.available);return `<button type="button" class="option-size ${s===optionSize?"selected":""}" data-option-size="${escapeTestHtml(s)}" aria-pressed="${s===optionSize}" ${available?"":"disabled"}>${escapeTestHtml(s)}</button>`}).join("")}</div></fieldset><button type="button" class="button button-burgundy options-add-button" id="confirmAddToBag">Add to bag <span>↗</span></button><details class="options-size-guide"><summary>Size guide & fit</summary><p>Sizes for this piece: ${escapeTestHtml(p.sizes.join(", "))}. The measurement chart for this piece will be added before the store opens. Contact us for fit guidance.</p><a href="mailto:info@waqaralanabi.com?subject=Size%20and%20Fit">Ask us about your size ↗</a></details><p class="options-size-note">Preview collection — final retail prices and stock will be confirmed before ordering opens.</p></div>`;
 renderOptionGallery();
 $(".options-size-guide").insertAdjacentHTML("beforebegin",productSpecifications(p));
 if(p.specifications?.sizeGuide)$(".options-size-guide:not(.product-specification)").remove();
 if(p.slug){
  const action=document.createElement(productPageSlug?"button":"a");
  action.className="options-wishlist product-page-link";
  if(productPageSlug){
   action.type="button";
   action.textContent="Share product";
   action.onclick=async()=>{
    try{
     const url=new URL(productPageUrl(p.slug,optionColor,optionSize,false),location.href).href;
     if(navigator.share)await navigator.share({title:p.name,url});
     else{await navigator.clipboard.writeText(url);toast("Product link copied.");}
    }catch(error){if(error.name!=="AbortError")toast("Copy the product link from the address bar.");}
   };
  }else{
   action.href=productPageUrl(p.slug);
   action.textContent="View full product page";
  }
  $(".options-product-info").append(action);
 }
 if(WA_DATABASE_PREVIEW){
  const save=document.createElement("button");
  save.className="options-wishlist";
  save.type="button";
  save.textContent="Save to wishlist";
  save.addEventListener("click",()=>{
   save.disabled=true;
   document.dispatchEvent(new CustomEvent("wa-wishlist-save",{detail:{
    productId:p.id,
    onSignIn:closeProductOptions,
    onResult:(message,saved)=>{if(!save.isConnected)return;save.disabled=saved;save.textContent=saved?"Saved to wishlist":"Save to wishlist";toast(message);},
   }}));
  });
  $("#confirmAddToBag").after(save);
 }
 updateOptionPrice();
 if(productPageSlug)return;
 $("#productOptionsModal").classList.add("open");$("#productOptionsBackdrop").classList.add("open");$("#productOptionsModal").setAttribute("aria-hidden","false");document.body.style.overflow="hidden";
}
document.addEventListener("wa-wishlist-product",event=>{
 const id=event.detail;
 const product=products.find(item=>String(item.id)===id);
 if(productPageSlug&&product?.slug)location.assign(productPageUrl(product.slug));
 else if(product)openProductOptions(id);
 else toast("This product is unavailable. Try refreshing the catalogue.");
});
function closeProductOptions(){if(productPageSlug)return;$("#productOptionsModal").classList.remove("open");$("#productOptionsBackdrop").classList.remove("open");$("#productOptionsModal").setAttribute("aria-hidden","true");if(!$("#bagDrawer").classList.contains("open"))document.body.style.overflow="";optionProduct=null;applyPendingCatalogue()}
$("#productOptionsClose").addEventListener("click",closeProductOptions);
$("#productOptionsBackdrop").addEventListener("click",closeProductOptions);
$("#productOptionsContent").addEventListener("pointermove",event=>{
 if(event.pointerType!=="mouse")return;
 const trigger=event.target.closest(".product-zoom-trigger");
 if(!trigger)return;
 const bounds=trigger.getBoundingClientRect();
 trigger.style.setProperty("--zoom-origin",((event.clientX-bounds.left)/bounds.width*100)+"% "+((event.clientY-bounds.top)/bounds.height*100)+"%");
});
$("#productOptionsContent").addEventListener("click",e=>{
 const galleryBtn=e.target.closest("[data-gallery-index]");
 if(galleryBtn){showOptionImage(Number(galleryBtn.dataset.galleryIndex));return;}
 if(e.target.closest(".product-zoom-trigger")){
  photoDialog.showModal();
  showOptionImage(optionImageIndex);
  return;
 }
 const colorBtn=e.target.closest("[data-option-color]");
 if(colorBtn&&optionProduct){optionColor=colorBtn.dataset.optionColor;$$("[data-option-color]").forEach(b=>{const active=b===colorBtn;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active))});$("#selectedColour").textContent=optionColor;$$("#productOptionsContent [data-option-size]").forEach(sizeButton=>{const available=!optionProduct.variants?.length||optionProduct.variants.some(v=>v.colour===optionColor&&v.size===sizeButton.dataset.optionSize&&v.available);sizeButton.disabled=!available;if(!available&&sizeButton.dataset.optionSize===optionSize){const first=optionProduct.sizes.find(size=>!optionProduct.variants?.length||optionProduct.variants.some(v=>v.colour===optionColor&&v.size===size&&v.available));optionSize=first||"";}});const eligible=$$("#productOptionsContent [data-option-size]").filter(button=>!button.disabled);const activeSize=eligible.find(button=>button.dataset.optionSize===optionSize)||eligible[0];optionSize=activeSize?.dataset.optionSize||"";$$("#productOptionsContent [data-option-size]").forEach(b=>{const active=b===activeSize;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active));});renderOptionGallery();updateOptionPrice();return}
 const sizeBtn=e.target.closest("[data-option-size]");
 if(sizeBtn){optionSize=sizeBtn.dataset.optionSize;renderOptionGallery();updateOptionPrice();$$("[data-option-size]").forEach(b=>{const active=b===sizeBtn;b.classList.toggle("selected",active);b.setAttribute("aria-pressed",String(active))});return}
 if(e.target.closest("#confirmAddToBag")&&optionProduct){
  addStoreItem(optionProduct,optionColor,optionSize);
 }
});
function addStoreItem(p,optionColor,optionSize){
  if(p.variants?.length){const selected=p.variants.find(v=>v.colour===optionColor&&v.size===optionSize);if(!selected||!selected.available){toast("This colour and size is currently unavailable.");return;}}const found=bag.find(x=>String(x.id)===String(p.id)&&x.size===optionSize&&x.color===optionColor);
  if(found&&found.qty>=10){toast("You can add up to 10 of the same colour and size.");return;}
  if(!found&&bag.length>=20){toast("Your bag can hold up to 20 different options per order.");return;}
  if(found)found.qty++;else bag.push({id:p.id,size:optionSize,color:optionColor,qty:1});
  closeProductOptions();saveBag();toast(p.name+" added to your bag");openBag();
}
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||photoDialog.open||$("#waAccountRoot")?.classList.contains("open"))return;
 if($("#checkoutPreviewModal").classList.contains("open"))closeCheckoutPreview();
 else if($("#productOptionsModal").classList.contains("open")&&!productPageSlug)closeProductOptions();
 else if($("#bagDrawer").classList.contains("open"))closeBag();
 else if($("#mobileMenu").classList.contains("open")){
  setMobileMenu(false);
  $("#menuToggle").focus({preventScroll:true});
 }
});
function renderBag(){const count=bag.reduce((n,x)=>n+x.qty,0);const subtotal=bag.reduce((n,x)=>n+variantPrice(products.find(p=>String(p.id)===String(x.id)),x.color,x.size)*x.qty,0);$("#bagCount").textContent=count;$("#drawerCount").textContent="("+count+")";const checking=bag.some(x=>!products.some(p=>String(p.id)===String(x.id)));$("#subtotal").textContent=checking?"Pending":money(subtotal);const checkout=$("#checkoutButton");if(checkout)checkout.disabled=count===0;$("#bagItems").innerHTML=bag.length?bag.map((x,i)=>{const p=products.find(p=>String(p.id)===String(x.id));if(!p)return '<p role="status">Saved item · waiting for catalogue</p>';return `<div class="bag-line">${productGallery(p,x.color,x.size)[0]?'<img src="'+escapeTestHtml(productPhotoUrl(productGallery(p,x.color,x.size)[0],"thumb"))+'" alt="">':'<span class="bag-photo-missing" aria-hidden="true"></span>'}<div><h3>${escapeTestHtml(p.name)}</h3><p>${escapeTestHtml(x.color)} · Size ${escapeTestHtml(x.size)}</p><p>${money(variantPrice(p,x.color,x.size))}</p><div class="qty-controls"><button data-qty="${i}" data-delta="-1" aria-label="Decrease quantity">−</button><span>${x.qty}</span><button data-qty="${i}" data-delta="1" ${x.qty>=10?"disabled":""} aria-label="Increase quantity">+</button></div></div><button class="remove-item" data-remove="${i}" aria-label="Remove item">×</button></div>`}).join(""):'<div class="empty-bag">Your bag is waiting for something special.</div>';$$("[data-qty]").forEach(b=>b.onclick=()=>{const i=+b.dataset.qty;bag[i].qty+=+b.dataset.delta;if(bag[i].qty<1)bag.splice(i,1);saveBag()});$$("[data-remove]").forEach(b=>b.onclick=()=>{bag.splice(+b.dataset.remove,1);saveBag()})}
/* Customer checkout: server-authoritative prices and stock; PKR / Pakistan only. */
let previewCheckoutAttempt=null;
window.addEventListener("wa:checkout-identity-changed", () => {
 const form = $("#waCheckoutForm");
 for (const name of ["fullName", "email", "phone", "addressLine1", "addressLine2", "city", "region", "postalCode"]) {
  form.elements.namedItem(name).value = "";
 }
 $("#waCheckoutReceiptFile").value = "";
 checkoutCreditRequest++;
});
function createCheckoutKey(){
 if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&15)|64;
 bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
function currentBagSubtotal(){return bag.reduce((sum,item)=>sum+variantPrice(products.find(p=>String(p.id)===String(item.id)),item.color,item.size)*item.qty,0);}
let checkoutQuote={shipping:0,discount:0,eta:""},quoteSequence=0;
function quoteInput(){
 const fields=$("#waCheckoutForm").elements;
 return {code:fields.discountCode.value.trim().toUpperCase(),region:fields.region.value.trim(),items:checkoutVariantItems()};
}
async function reviewQuote(){
 const version=++quoteSequence,feedback=$("#waQuoteFeedback");
 try{
  const input=quoteInput();
  const response=await fetch(WA_API_BASE+"/checkout/quote",{credentials:"include",method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.timeout(15000)});
  const result=await response.json();
  if(version!==quoteSequence||JSON.stringify(input)!==JSON.stringify(quoteInput()))return;
  if(!response.ok)throw new Error(result.message||"Unable to price this bag.");
  if(!Number.isSafeInteger(result.shipping)||!Number.isSafeInteger(result.discount))throw new Error("Unable to confirm the quote. Please try again.");
  checkoutQuote=result;feedback.textContent=result.eta?"Estimated delivery: "+result.eta:"Delivery and discount reviewed.";
  syncCheckoutReceipt();
 }catch(error){
  if(version===quoteSequence)feedback.textContent=error.name==="TimeoutError"||error instanceof TypeError||error instanceof SyntaxError
   ?"We couldn’t check delivery and discounts. Please try again.":error.message;
 }
}
$("#waReviewQuote").onclick=reviewQuote;
function invalidateOffer(){
 ++quoteSequence;
 if(!checkoutQuote.discount)return;
 checkoutQuote={shipping:0,discount:0,eta:""};
 $("#waQuoteFeedback").textContent="Review delivery and discounts again.";
 syncCheckoutReceipt();
}
$("#waCheckoutForm").elements.discountCode.addEventListener("input",invalidateOffer);
window.addEventListener("wa:checkout-identity-changed",invalidateOffer);
$("#waCheckoutForm").elements.region.addEventListener("change",()=>{if(!previewCheckoutAttempt)void reviewQuote();});
let checkoutCreditMinor=0;
let checkoutCreditRequest=0;
async function refreshCheckoutCredit(){
 const version=++checkoutCreditRequest;
 const label=$("#waCheckoutCredit"),input=label.querySelector("input");
 const pendingCredit=previewCheckoutAttempt?.creditMinor;
 input.checked=Boolean(pendingCredit);
 checkoutCreditMinor=pendingCredit||0;
 label.hidden=!pendingCredit;
 syncCheckoutReceipt();
 if(!WA_DATABASE_PREVIEW||pendingCredit)return;
 try{
  const response=await fetch(WA_API_BASE+"/account/store-credit",{credentials:"include",signal:AbortSignal.timeout(5000)});
  if(!response.ok)return;
  const wallet=await response.json();
  if(version!==checkoutCreditRequest)return;
  if(wallet.checkoutReminders&&!previewCheckoutAttempt&&$("#checkoutPreviewModal").classList.contains("open")){
    void fetch(WA_API_BASE+"/account/checkout-interest",{method:"POST",credentials:"include",signal:AbortSignal.timeout(5000)}).catch(()=>{});
  }
  if(!wallet.enabled)return;
  checkoutCreditMinor=Math.min(Number(wallet.balanceMinor),Math.round(currentBagSubtotal()*100));
  if(checkoutCreditMinor<=0)return;
  $("#waCheckoutCreditAmount").textContent=money(checkoutCreditMinor/100)+" can be applied to this order.";
  label.hidden=false;
 }catch{/* Checkout remains available without credit. */}
}
async function openCheckoutPreview(){
 if(!WA_DATABASE_PREVIEW){
  const status=$("#bagDrawer .wa-test-mode-warning"),button=$("#checkoutButton");
  button.disabled=true;
  status.textContent="Connecting to preview checkout…";
  await requestLiveCatalogue();
  applyPendingCatalogue();
  if(!WA_DATABASE_PREVIEW){
   status.textContent="Preview checkout could not connect. Your bag is saved. Try again in a moment.";
   button.disabled=!bag.length;
   return;
  }
  if(!$("#bagDrawer").classList.contains("open"))return;
 }
 if(!bag.length){toast("Your bag is empty.");return;}
 $("#checkoutPreviewSubtotal").textContent=money(currentBagSubtotal());
 $("#waCheckoutTotal").textContent=money(currentBagSubtotal());
 $("#waCheckoutError").textContent="";
 syncCheckoutReceipt();
 $("#waCheckoutForm").hidden=false;
 $("#waCheckoutResult").hidden=true;
 $("#checkoutPreviewModal").classList.add("open");
 $("#checkoutPreviewBackdrop").classList.add("open");
 $("#checkoutPreviewModal").setAttribute("aria-hidden","false");
 $("#checkoutPreviewClose").focus({preventScroll:true});
 void refreshCheckoutCredit();
}
function closeCheckoutPreview(){
 const wasOpen=$("#checkoutPreviewModal").classList.contains("open");
 checkoutCreditRequest++;
 $("#checkoutPreviewModal").classList.remove("open");
 $("#checkoutPreviewBackdrop").classList.remove("open");
 $("#checkoutPreviewModal").setAttribute("aria-hidden","true");
 if(wasOpen&&$("#bagDrawer").classList.contains("open"))$("#checkoutButton").focus({preventScroll:true});
 applyPendingCatalogue();
}
function checkoutVariantItems(){
 return bag.map(item=>{
  const product=products.find(p=>String(p.id)===String(item.id));
  const variant=product?.variants?.find(v=>v.colour===item.color&&v.size===item.size&&v.available);
  if(!product||!variant?.id)throw new Error("One or more selected pieces are not currently available for online ordering. Please refresh the collection.");
  return {variantId:variant.id,quantity:item.qty};
 });
}
function escapeTestHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function showTestCheckoutResult(order, claim=null, receiptFile=null){
 const form=$("#waCheckoutForm"),result=$("#waCheckoutResult");
 form.hidden=true;result.hidden=false;
 result.innerHTML='<p class="eyebrow">TEST ORDER / NOT REAL</p><h3>Test order<br><em>recorded.</em></h3><p class="wa-order-number">TEST ORDER NUMBER <strong>'+escapeTestHtml(order.orderNumber)+'</strong></p><div class="wa-order-summary"><div><span>Merchandise subtotal</span><strong>'+money(order.subtotal)+'</strong></div>'+(order.credit?'<div><span>Store credit applied</span><strong>−'+money(order.credit)+'</strong></div><div><span>Remaining simulated payment</span><strong>'+money(order.due)+'</strong></div>':"")+'<div><span>Shipping simulation</span><strong>'+money(order.shipping||0)+'</strong></div>'+(order.discount?'<div><span>Discount</span><strong>−'+money(order.discount)+'</strong></div>':'')+(order.eta?'<div><span>Estimated delivery</span><strong>'+escapeTestHtml(order.eta)+'</strong></div>':'')+'<div><span>Order total after credit</span><strong>'+money(order.due)+'</strong></div><div class="wa-order-total"><span>Payment</span><strong>NOT COLLECTED</strong></div></div><p class="wa-test-mode-warning">'+"This test order was saved to the preview database. No payment or delivery will occur."+'</p><button type="button" class="button button-burgundy" id="waFinishCheckout">Continue exploring</button>';
 checkoutQuote={shipping:0,discount:0,eta:""};++quoteSequence;
 $("#waCheckoutForm").elements.discountCode.value="";$("#waQuoteFeedback").textContent="";
 if(order.paymentMethod==="bank_transfer"){
  const upload=document.createElement("div");
  upload.className="wa-bank-instructions";
  upload.innerHTML='<h4>Payment screenshot</h4><p>Upload a sample receipt for admin review. This is a test order.</p><label class="wa-receipt-label">Choose screenshot<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label><button type="button" class="button button-burgundy">Upload receipt</button><p role="status" aria-live="polite"></p>';
  result.insertBefore(upload,$("#waFinishCheckout"));
  const input=upload.querySelector("input"),button=upload.querySelector("button"),message=upload.querySelector("[role=status]");
  const submit=async file=>{
   button.disabled=true;
   input.disabled=true;
   message.textContent="Uploading receipt…";
   try{
    await window.WAUploadTransferReceipt(order.orderNumber,file,claim?.accessToken);
    message.textContent="Receipt uploaded. Awaiting admin review.";
   }catch(error){
    message.textContent=error.message;
    button.disabled=false;
    input.disabled=false;
   }
  };
  button.onclick=()=>submit(input.files?.[0]||receiptFile);
  if(receiptFile)void submit(receiptFile);
 }
 $("#waCheckoutReceiptFile").value="";
 if(claim){
  const claimButton=document.createElement("button");
  claimButton.type="button";
  claimButton.className="button button-burgundy";
  claimButton.textContent="Create preview account";
  result.appendChild(claimButton);
  claimButton.onclick=()=>{
   closeCheckoutPreview();closeBag();
   document.dispatchEvent(new CustomEvent("wa-preview-account",{detail:claim}));
  };
 }
 bag=[];saveBag();
 $("#checkoutPreviewModal").scrollTop=0;
 const confirmation=result.querySelector("h3");
 confirmation.tabIndex=-1;
 confirmation.focus({preventScroll:true});
 $("#waFinishCheckout").onclick=()=>{bag=[];saveBag();closeCheckoutPreview();closeBag();};
}



function validateTransferReceipt(file){
 if(!file)throw new Error("Choose a payment screenshot first.");
 if(file.size===0||file.size>5*1024*1024)throw new Error("Choose a receipt no larger than 5 MB.");
 if(!["image/png","image/jpeg","image/webp","application/pdf"].includes(file.type))throw new Error("Upload a JPG, PNG, WebP or PDF receipt.");
}

window.WAUploadTransferReceipt=async function(orderNumber,file,accessToken){
 validateTransferReceipt(file);
 const dataBase64=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(",")[1]);
  reader.onerror=()=>reject(new Error("Could not read this file."));
  reader.readAsDataURL(file);
 });
 const response=await fetch(WA_API_BASE+"/checkout/orders/"+encodeURIComponent(orderNumber)+"/bank-transfer-proof",{
  method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
  body:JSON.stringify({fileName:file.name,mimeType:file.type,dataBase64,accessToken}),
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok&&data.error!=="PROOF_ALREADY_RECEIVED")throw new Error(data.message||"Receipt upload failed. Please try again.");
};

function syncCheckoutReceipt(){
 const useCredit=$("#waCheckoutCredit input").checked;
 const merchandise=Math.max(0,Math.round(currentBagSubtotal()*100)-checkoutQuote.discount);
 const applied=useCredit?Math.min(merchandise,checkoutCreditMinor):0;
 const remaining=merchandise-applied+checkoutQuote.shipping;
 $("#waShippingAmount").textContent=checkoutQuote.shipping?money(checkoutQuote.shipping/100):"FREE";
 $("#waDiscountLine").hidden=!checkoutQuote.discount;
 $("#waDiscountLine strong").textContent="−"+money(checkoutQuote.discount/100);
 if(checkoutCreditMinor)$("#waCheckoutCreditAmount").textContent=money(Math.min(merchandise,checkoutCreditMinor)/100)+" can be applied to this order.";
 $("#waCheckoutTotal").textContent=money(remaining/100);
 const bank=remaining>0&&$("#waCheckoutForm input[value=bank_transfer]").checked;
 $("#waCheckoutReceipt").hidden=!bank;
 $("#waCheckoutReceiptFile").disabled=!bank;
}
$("#waCheckoutForm").addEventListener("change",event=>{
 if(["paymentMethod","useStoreCredit"].includes(event.target.name))syncCheckoutReceipt();
});
$("#waCheckoutForm").addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget,button=$("#waPlaceOrder"),error=$("#waCheckoutError"),data=new FormData(form);
 if(button.disabled)return;
 button.disabled=true;button.textContent="Placing order…";error.textContent="";
 try{
  const bankTransfer=data.get("paymentMethod")==="bank_transfer";
  const receiptFile=bankTransfer&&!$("#waCheckoutReceiptFile").disabled?$("#waCheckoutReceiptFile").files?.[0]:null;
  if(receiptFile)validateTransferReceipt(receiptFile);
  if(!WA_DATABASE_PREVIEW)throw new Error("Checkout is unavailable. Your bag is saved. Reconnect and try again.");
  if(bag.some(item=>item.qty>10)||bag.length>20)throw new Error("Please review your bag. Each order allows up to 20 options and 10 units per option.");
  const items=checkoutVariantItems();
  const body={fullName:String(data.get("fullName")).trim(),email:String(data.get("email")).trim(),phone:String(data.get("phone")).trim(),addressLine1:String(data.get("addressLine1")).trim(),addressLine2:String(data.get("addressLine2")).trim(),city:String(data.get("city")).trim(),region:String(data.get("region")).trim(),postalCode:String(data.get("postalCode")).trim(),countryCode:"PK",paymentMethod:String(data.get("paymentMethod")),items};
  body.expectedSubtotalMinor=Math.round(currentBagSubtotal()*100);
  const code=String(data.get("discountCode")||"").trim().toUpperCase();
  if(code)body.discountCode=code;
  if(checkoutQuote.shipping)body.expectedShippingMinor=checkoutQuote.shipping;
  if(checkoutQuote.discount)body.expectedDiscountMinor=checkoutQuote.discount;
  const applicableCredit=Math.min(checkoutCreditMinor,body.expectedSubtotalMinor-checkoutQuote.discount);
  if(data.has("useStoreCredit")&&applicableCredit>0){
   body.useStoreCredit=true;
   body.expectedStoreCreditMinor=applicableCredit;
  }
  const fingerprint=JSON.stringify(body);
  if(previewCheckoutAttempt?.fingerprint!==fingerprint){
   const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,"0")).join("");
   previewCheckoutAttempt={fingerprint,key:createCheckoutKey(),secret,creditMinor:body.expectedStoreCreditMinor};
  }
  body.idempotencyKey=previewCheckoutAttempt.key;
  body.previewClaimSecret=previewCheckoutAttempt.secret;
  const response=await fetch(WA_API_BASE+"/checkout/orders",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
   if(payload.error==="CODE_UNAVAILABLE")invalidateOffer();
   if(payload.error==="QUOTE_CHANGED"&&payload.quote){
    ++quoteSequence;checkoutQuote=payload.quote;syncCheckoutReceipt();previewCheckoutAttempt=null;
    $("#waQuoteFeedback").textContent=checkoutQuote.eta||"Updated totals are shown below.";
   }
   if(payload.error==="PRICE_CHANGED"){
    previewCheckoutAttempt=null;
    closeCheckoutPreview();
    const previous=products;
    await requestLiveCatalogue();
    toast(products===previous?"Refresh the collection to check the latest price.":payload.message||"A price changed. Please review your bag.");
   }
   if(payload.error==="STORE_CREDIT_CHANGED"){
    previewCheckoutAttempt=null;
    void refreshCheckoutCredit();
   }
   throw new Error(payload.message||"We could not place your order. Please check your details and try again.");
  }
  if(!payload.order?.orderNumber?.startsWith("WAT-"))throw new Error("The preview order response was incomplete. Please retry the same checkout.");
  const total=Number(payload.order.totalMinor)/100;
  const accessToken=payload.previewClaimAccepted===true?previewCheckoutAttempt.secret:payload.accessToken;
  previewCheckoutAttempt=null;
  const claim=accessToken?{orderNumber:payload.order.orderNumber,email:body.email,accessToken}:null;
  if(claim)document.dispatchEvent(new CustomEvent("wa-preview-order",{detail:claim}));
  showTestCheckoutResult({orderNumber:payload.order.orderNumber,shipping:Number(payload.order.shippingMinor||0)/100,discount:Number(payload.order.discountMinor||0)/100,eta:payload.order.deliveryEstimate||"",subtotal:Number(payload.order.subtotalMinor??payload.order.totalMinor)/100,credit:Number(payload.order.storeCreditMinor||0)/100,due:total,paymentMethod:payload.order.paymentMethod||body.paymentMethod},claim,receiptFile);
 }catch(err){
  error.textContent=err.name==="TimeoutError"||err instanceof TypeError
   ?"The connection was interrupted. Submit again with the same details to check or safely retry this order."
   :err.message||"Checkout is temporarily unavailable.";
 }
 finally{button.disabled=false;button.innerHTML='Place order <span>↗</span>';}
});
function setMobileMenu(open){
 const menu=$("#mobileMenu"),toggle=$("#menuToggle");
 menu.classList.toggle("open",open);
 toggle.setAttribute("aria-expanded",String(open));
 toggle.setAttribute("aria-label",open?"Close menu":"Open menu");
}
function openBag(){setMobileMenu(false);$("#searchBar").classList.remove("open");$("#bagDrawer").classList.add("open");$("#drawerBackdrop").classList.add("open");$("#bagDrawer").setAttribute("aria-hidden","false");document.body.style.overflow="hidden"}function closeBag(){$("#bagDrawer").classList.remove("open");$("#drawerBackdrop").classList.remove("open");$("#bagDrawer").setAttribute("aria-hidden","true");document.body.style.overflow="";}
let toastTimer;function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600)}
function setCollectionFilter(category,search){
 activeFilter=category;
 $$("#filters [data-filter]").forEach(button=>{
  const selected=button.dataset.filter===category;
  button.classList.toggle("active",selected);
  button.setAttribute("aria-pressed",String(selected));
 });
 if(search!==undefined)setCollectionSearch(search);else renderProducts();
}
function setCollectionSearch(value){
 query=value.trim();
 if($("#searchInput").value!==value)$("#searchInput").value=value;
 if($("#collectionSearch").value!==value)$("#collectionSearch").value=value;
 renderProducts();
}
$("#filters").addEventListener("click",event=>{
 const button=event.target.closest("[data-filter]");
 if(button)setCollectionFilter(button.dataset.filter);
});
// Save the current collection on its history entry without adding steps to Back.
document.addEventListener("click",event=>{
 if(productPageSlug||!event.target.closest(".product-title a, a.product-page-link"))return;
 const url=new URL(location.href);
 const filters=collectionParams();
 for(const key of ["category","search",...Object.keys(collectionControls)])url.searchParams.delete(key);
 for(const [key,value] of filters)url.searchParams.set(key,value);
 history.replaceState(history.state,"",url);
});
function resetVariantFilters(){
 deferredFilters.clear();
 $("#collectionSize").value="";
 $("#collectionColour").value="";
 $("#collectionPrice").value="";
 $("#collectionStock").value="";
}
$$("a[data-filter]").forEach(link=>link.addEventListener("click",()=>{
 resetVariantFilters();
 setCollectionFilter(link.dataset.filter,"");
 setMobileMenu(false);
}));
$$("[data-look]").forEach(button=>button.addEventListener("click",()=>{
 if(button.dataset.pieceId&&products.some(p=>p.id===button.dataset.pieceId))return openProductOptions(button.dataset.pieceId);
 resetVariantFilters();
 setCollectionFilter("All",button.dataset.look);
 $("#shop").scrollIntoView();
}));
$("#collectionSearch").addEventListener("input",event=>setCollectionSearch(event.target.value));
$$("#collectionSize, #collectionColour, #collectionPrice, #collectionStock, #sortSelect").forEach(select=>select.addEventListener("change",()=>{deferredFilters.delete(select.id);renderProducts();}));
$("#bagOpen").onclick=openBag;$("#bagContinue").onclick=closeBag;$("#bagClose").onclick=closeBag;$("#drawerBackdrop").onclick=closeBag;$("#checkoutButton").onclick=openCheckoutPreview;$("#checkoutPreviewClose").onclick=closeCheckoutPreview;$("#checkoutPreviewBackdrop").onclick=closeCheckoutPreview;$("#menuToggle").onclick=()=>{
 $("#searchBar").classList.remove("open");
 setMobileMenu(!$("#mobileMenu").classList.contains("open"));
};
$("#mobileMenu").addEventListener("click",event=>{if(event.target.closest("a"))setMobileMenu(false);});
document.addEventListener("pointerdown",event=>{
 if(!event.target.closest("#mobileMenu,#menuToggle"))setMobileMenu(false);
});$("#searchToggle").onclick=()=>{$("#searchBar").classList.toggle("open");if($("#searchBar").classList.contains("open"))$("#searchInput").focus()};$("#searchClose").onclick=()=>$("#searchBar").classList.remove("open");
$("#searchInput").oninput=event=>setCollectionSearch(event.target.value);
$("#searchInput").addEventListener("keydown",event=>{
 if(event.key==="Enter"){
  event.preventDefault();
  if(productPageSlug){
   const params=new URLSearchParams({store:"pk",search:event.currentTarget.value.trim()});
   location.assign("?"+params+"#shop");
   return;
  }
  $("#searchBar").classList.remove("open");
  $("#searchInput").blur();
  $("#shop").scrollIntoView();
 }
});
$("#newsletterForm").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,email=form.elements.email.value.trim(),consent=form.elements.consent.checked,website=form.elements.website.value,button=form.querySelector("button[type=submit]"),message=$("#newsletterMessage");if(!consent){message.textContent="Please confirm consent to receive updates.";return;}button.disabled=true;button.textContent="Joining…";message.textContent="Saving your signup…";try{const response=await fetch(WA_API_BASE+"/newsletter",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({email,consent,website})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.message||"We could not save your signup. Please try again.");message.textContent="New addresses are signed up. Existing preferences stay unchanged. Manage your choices in WA Circle.";
 if(result.unsubscribeToken){
  const undo=document.createElement("button");undo.type="button";undo.textContent="Undo this signup";
  undo.onclick=async()=>{
   undo.disabled=true;
   try{
    const response=await fetch(WA_API_BASE+"/newsletter/unsubscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:result.unsubscribeToken})});
    if(!response.ok)throw Error();
    message.textContent="Any subscription linked to this signup has been removed.";
   }catch{undo.disabled=false;toast("Please try again.");}
  };
  message.append(" ",undo);
 }
 form.reset();toast("Signup request received.");}catch(error){message.textContent=error.message||"Signup is temporarily unavailable. Please try again.";toast("We couldn’t complete your signup.");}finally{button.disabled=false;button.textContent="Sign up ↗";}};$("#backTop").onclick=e=>{e.preventDefault();window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})};renderProducts();renderBag();

/* Mobile app navigation actions and active destination state */
const mobileSearchAction=$("#mobileSearchAction"),mobileBagAction=$("#mobileBagAction"),mobileBagCount=$("#mobileBagCount");
if(mobileSearchAction)mobileSearchAction.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();closeBag();setMobileMenu(false);const bar=$("#searchBar");bar.classList.toggle("open");if(bar.classList.contains("open"))$("#searchInput").focus({preventScroll:true});});
if(mobileBagAction)mobileBagAction.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();openBag();});
const syncMobileBagCount=()=>{if(mobileBagCount)mobileBagCount.textContent=String(bag.reduce((n,x)=>n+x.qty,0));};
const originalRenderBag=renderBag;
renderBag=function(){originalRenderBag();syncMobileBagCount();};
syncMobileBagCount();
const mobileNavItems=$$(".mobile-app-nav .app-nav-item");
mobileNavItems.forEach(item=>item.addEventListener("click",()=>{
 mobileNavItems.forEach(x=>x.classList.toggle("is-active",x===item));
}));
const mobileNavSections=[["#top",0],["#shop",1],["#story",4]];
if("IntersectionObserver" in window){
 const navObserver=new IntersectionObserver(entries=>{
  const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
  if(!visible)return;
  const target=mobileNavSections.find(([selector])=>document.querySelector(selector)===visible.target);
  if(target)mobileNavItems.forEach((item,index)=>item.classList.toggle("is-active",index===target[1]));
 },{rootMargin:"-25% 0px -60% 0px",threshold:[0,.15,.4]});
 mobileNavSections.forEach(([selector])=>{const section=document.querySelector(selector);if(section)navObserver.observe(section);});
}

const mainHeader=document.querySelector(".site-header");
const syncHeaderDepth=()=>{if(mainHeader)mainHeader.classList.toggle("wa-scrolled",window.scrollY>12);};
window.addEventListener("scroll",syncHeaderDepth,{passive:true});syncHeaderDepth();


/* Database-backed catalogue with a safe editorial fallback. */
let WA_DATABASE_PREVIEW=false;


const WA_API_BASE=window.WA_API_BASE||((location.hostname==="localhost"||location.hostname==="127.0.0.1")?"http://127.0.0.1:4000":"/api");
const colourHex={"Black":"#111111","Burgundy":"#741F2B","White":"#F7F7F2","Beige":"#DCC9A8","Cream":"#F1E6D2","Chocolate Brown":"#4A2C20","Chocolate":"#4A2C20","Taupe":"#A89A88","Charcoal":"#55514E","Brown":"#49352C","Olive Green":"#4B5135"};
async function loadStorefrontCopy(){
 if($("#storefrontAnnouncement").dataset.loaded)return;
 try{
  const response=await fetch(WA_API_BASE+"/storefront/content");
  if(!response.ok)return;
  const {content}=await response.json();
  if($("#storefrontAnnouncement").dataset.loaded)return;
  $("#storefrontAnnouncement").dataset.loaded="true";
  const editorial=content?.editorial||{};
  if(!productPageSlug){
   if(editorial.seoTitle)document.title=editorial.seoTitle;
   if(editorial.seoDescription)$('meta[name="description"]')?.setAttribute("content",editorial.seoDescription);
   campaignSettings=editorial;
   applyCampaign();
  }
  const hero=$(".hero-image");
  if(editorial.heroPhoto){
   const image=new Image();
   image.onload=()=>{hero.style.backgroundImage='url("'+image.src+'")';};
   image.src=WA_API_BASE+"/catalog/photos/"+encodeURIComponent(editorial.heroPhoto);
  }
  if(editorial.story)$("#story p").textContent=editorial.story;
  if(editorial.footer)$(".footer-bottom small").textContent=editorial.footer;
  if(editorial.collection)$(".storefront-shop-button").dataset.filter=editorial.collection;
  if(editorial.social&&editorial.social.startsWith("https://"))$(".footer-social-link").href=editorial.social;
  if(editorial.contact){
    const link=document.createElement("a");link.textContent=editorial.contact;link.href="mailto:"+editorial.contact;
    $(".footer-brand-column").append(link);
  }
  if(editorial.banner){
    const banner=document.createElement("p");banner.className="editorial-banner";banner.textContent=editorial.banner;
    if(editorial.featured&&editorial.featuredName){
      const link=document.createElement("button");link.type="button";link.textContent=editorial.featuredName+" ↗";
      link.onclick=()=>{
        if(products.some(p=>p.id===editorial.featured))openProductOptions(editorial.featured);
        else toast("This piece is temporarily unavailable.");
      };
      banner.append(link);
    }
    $(".storefront-categories").before(banner);
  }
  for(const faq of editorial.faqs||[]){
    const item=document.createElement("details"),question=document.createElement("summary"),answer=document.createElement("p");
    question.textContent=faq.question;answer.textContent=faq.answer;item.append(question,answer);$(".wa-faq-list").append(item);
  }
  if(typeof content?.announcement==="string")$("#storefrontAnnouncement").firstChild.nodeValue=content.announcement+" ";
  for(const [id,field] of [["storefrontHeroFirst","firstLine"],
   ["storefrontHeroSecond","secondLine"],["storefrontHeroAccent","accent"]]){
   if(typeof content?.[field]==="string")document.getElementById(id).textContent=content[field];
  }
 }catch{
  // Keep the default editorial copy when the API is unavailable.
 }
}
let liveCatalogueRequest=null;
function requestLiveCatalogue(){
 if(!liveCatalogueRequest)liveCatalogueRequest=connectLiveCatalogue().finally(()=>{liveCatalogueRequest=null;});
 return liveCatalogueRequest;
}
let checkoutConfigRequest;
function requestCheckoutConfig(){
 if(!checkoutConfigRequest){
  checkoutConfigRequest=(async()=>{
   const response=await fetch(WA_API_BASE+"/checkout/config",{cache:"no-store",signal:AbortSignal.timeout(75000)});
   if(!response.ok)throw new Error("Live checkout configuration is unavailable.");
   return response.json();
  })().finally(()=>{checkoutConfigRequest=null;});
 }
 return checkoutConfigRequest;
}
window.WARequestCheckoutConfig=requestCheckoutConfig;
async function connectLiveCatalogue(){
 try{
  if(!(await requestCheckoutConfig()).previewOrdersEnabled)throw new Error("Live catalogue is unavailable.");
  void loadStorefrontCopy();
  const response=await fetch(WA_API_BASE+"/catalog",{headers:{"Accept":"application/json"},signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw new Error("Catalogue API returned "+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload.products))throw new Error("Catalogue API returned an invalid product list.");
  pendingCatalogue=payload.products;
  applyPendingCatalogue();
 }catch(error){
  if(productPageSlug)$("#productPageStatus").textContent="Product details could not load. Try refreshing or return to the collection.";
  console.warn("WA live catalogue unavailable; using preview catalogue.",error);
 }
}
function applyPendingCatalogue(){
 if(!pendingCatalogue||(optionProduct&&!productPageSlug)||$("#checkoutPreviewModal").classList.contains("open"))return;
 const availableProducts=pendingCatalogue;
 pendingCatalogue=null;
 const previousProducts=products;
 const previousBag=bag;
 products=availableProducts.map(item=>{
  const variants=Array.isArray(item.variants)?item.variants:[];
  const colours=[...new Set(variants.map(v=>v.colour))],sizes=[...new Set(variants.map(v=>v.size))];
  const externalImages=(Array.isArray(item.image_urls)&&item.image_urls.length?item.image_urls:[item.image_url])
   .filter(url=>typeof url==="string"&&/^https:\/\//i.test(url));
  const uploadedImages=(item.uploaded_photos||[]).map(photo=>({url:WA_API_BASE+"/catalog/photos/"+encodeURIComponent(photo.id),alt:photo.alt_text,colour:photo.colour,variantId:photo.variant_id}));
  const galleryImages=[...uploadedImages.map(photo=>photo.url),...externalImages];
  const image=galleryImages[0]||"/product-photo-pending.svg";
  return {id:String(item.id),slug:item.slug,name:item.name,category:item.category,price:Number(item.price_minor)/100,description:item.description||"",specifications:item.specifications,image,galleryImages,uploadedImages,imageAlt:Object.fromEntries(uploadedImages.map(photo=>[photo.url,photo.alt])),badge:"WA EDIT",colors:(colours.length?colours:["Black"]).map(name=>[name,colourHex[name]||"#B8A99A"]),sizes:sizes.length?sizes.sort(sizeOrder):["S","M","L","XL"],variants};
 });
 bag=reconcileBag(previousBag,previousProducts,products);
 if(bag.length<previousBag.length)toast("Your bag was updated because an option is no longer available.");
 WA_DATABASE_PREVIEW=true;
 $("#bagDrawer .wa-test-mode-warning").textContent="TEST MODE · Preview orders are saved for testing. No payment is collected.";
 $("#checkoutPreviewModal .wa-test-mode-banner").textContent="TEST MODE ACTIVE · Use an example.test or example.invalid email. Orders are saved to the preview database.";
 $("#waCheckoutForm .wa-checkout-legal").textContent="TEST ONLY · No payment will be collected and no delivery will occur.";
 $("#waCheckoutForm input[name=email]").placeholder="customer@example.test";
 $("#waCheckoutForm input[value=cod]").checked=true;
 syncCheckoutReceipt();

 if(deferredFilters.size){
  updateCatalogueOptions();
  for(const [id,value] of deferredFilters){
   const control=document.getElementById(id);
   if(Array.from(control.options).some(option=>option.value===value))control.value=value;
  }
  deferredFilters.clear();
 }
 saveBag();renderProducts();
 signatureRack?.update(products);
 applyCampaign();
 if(productPageSlug)showDedicatedProduct();
 console.info("WA live catalogue loaded:",products.length,"products");
}
if(productPageSlug)prepareProductPage();
else{
 const params=new URLSearchParams(location.search);
 for(const [key,id] of Object.entries(collectionControls)){
  const control=document.getElementById(id);
  const value=params.get(key);
  if(!value)continue;
  if(Array.from(control.options).some(option=>option.value===value))control.value=value;
  else if(key==="filterSize"||key==="filterColour")deferredFilters.set(id,value);
 }
 const category=params.get("category");
 const search=params.get("search");
 if(["Men","Women","Unisex"].includes(category))setCollectionFilter(category,search||"");
 else if(search)setCollectionSearch(search);
 else if(Object.keys(collectionControls).some(key=>params.has(key)))renderProducts();
}
if(new URLSearchParams(location.search).get("store")!=="pk"&&!productPageSlug)openCountryGate();
const catalogueReady=requestLiveCatalogue();
const homeParams=new URLSearchParams(location.search);
if(!productPageSlug && homeParams.get("store")==="pk" && !homeParams.has("classic")){
 import("./signature/home.js?v=control-33").then(async ({mount})=>{
  signatureRack=await mount({
   price:variantPrice,
   details:openProductOptions,
   add:addStoreItem,
   retry:requestLiveCatalogue,
   save(productId,done){
    document.dispatchEvent(new CustomEvent("wa-wishlist-save",{detail:{
     productId,onSignIn:done,onResult(message){done();toast(message);}
    }}));
   },
  });
  await catalogueReady;
  signatureRack.update(WA_DATABASE_PREVIEW?products:[]);
  signatureRack.lead?.(campaignSettings?.rackLead);
 }).catch(error=>console.warn("Signature Gallery unavailable",error));
}
/* Footer navigation: open the selected policy panel before scrolling to it */
$$('.footer-column a[href^="#footer-policy-"], a[data-open-policy]').forEach(link=>link.addEventListener("click",()=>{
 const panel=document.querySelector(link.getAttribute("href"));
 if(panel&&panel.tagName.toLowerCase()==="details")panel.open=true;
}));
})();