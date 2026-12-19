import {pieces,media} from './assets.js';

export async function mount(store){
const host=document.createElement('wa-rack');
host.setAttribute("aria-label","The WA Rack");host.setAttribute("role","region");
let interacted=false;
for(const event of ["keydown","wheel","pointerdown","click"])host.addEventListener(event,()=>{interacted=true;},{capture:true,once:true,passive:true});
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<div class="room">
<section aria-label="Signature Gallery">
<div class="title"><h1>The WA Rack</h1><small id="count">01 / 02</small></div>
<div id="stage" tabindex="0" role="button" aria-label="Browse the two garments" aria-describedby="help">
<div class="rig"><i></i><i></i></div><div class="pool"></div>
<div id="light"></div>
<div id="photos"></div><canvas aria-hidden="true"></canvas><p id="photo-status" role="status" hidden></p>
</div>
<div class="drive">
<button id="prev" aria-label="Previous piece"><svg viewBox="0 0 32 18"><path d="M31 9H2m8-8L2 9l8 8"/></svg></button>
<span id="hint">Preparing samples</span>
<button id="next" aria-label="Next piece"><svg viewBox="0 0 32 18"><path d="M1 9h29m-8-8 8 8-8 8"/></svg></button>
</div>
</section>
<article>
<div class="eyebrow"><span id="type">Concept sample</span><span id="price"></span></div>
<h2>Signature Polo Shirt</h2>
<p id="desc"></p>
<div class="options">
<div class="tones"><div id="swatches" role="group" aria-label="Colour"></div><span id="tone"></span></div>
<div id="sizes" role="group" aria-label="Size"></div>
</div>
<div class="actions">
<button id="inspect"><span>Inspect piece</span><svg viewBox="0 0 24 24"><path d="M5 19 19 5M5 5h14v14"/></svg></button>
<button id="flip"><svg viewBox="0 0 24 24"><path d="M6 8C-2 12 2 18 12 18s14-6 6-10M9 14l4 4-4 4M12 2v10"/></svg><span>Show back</span></button>
<button id="model" aria-pressed="false">3D view</button></div>
<div class="shop">
<button id="details">View details</button>
<button id="save" aria-label="Save to wishlist"><svg viewBox="0 0 24 24"><path d="M12 21 3 12C-3 4 7 0 12 6 17 0 27 4 21 12Z"/></svg></button>
<button id="add">Add to bag</button>
</div>
<p id="note">Preview only · Illustrative colours and models</p>
<p id="help" class="sr">Use left and right arrows to browse or rotate a model. Enter inspects. Escape returns to browsing.</p>
<div id="announcement" class="sr" role="status"></div>
</article>
</div>`;
const $=s=>root.querySelector(s);
const hero=document.querySelector('.hero-clean');
if(!hero)throw Error('No campaign on this page');
host.style.display='block';
host.style.minHeight='calc(100svh - 160px)';
host.style.visibility='hidden';
// Reserve one hero slot on collection links. Firefox can otherwise anchor #shop
// below both the loading Rack and the campaign, then miss the collection entirely.
const collectionLink=location.hash==='#shop';
if(collectionLink){
 host.style.height=host.style.minHeight;
 host.style.overflow='hidden';
 hero.style.display='none';
}
hero.before(host);
try{
 await Promise.all(['room','home'].map(name=>new Promise((resolve,reject)=>{
  const link=document.createElement('link');
  link.rel='stylesheet';link.href='/signature/'+name+'.css?v=master-41';
  link.onload=resolve;link.onerror=reject;root.append(link);
 })));
}catch(error){host.remove();if(collectionLink)hero.style.removeProperty('display');throw error}
const theme=()=>$('.room').classList.toggle('dark',document.documentElement.dataset.theme==='dark');
theme();new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
const stage=$('#stage'),canvas=$('canvas'),photos=$('#photos');
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const clothes=pieces, options=pieces.map(item=>({colour:item.colour,size:'',media:media(item),tone:[.4,.1,.1]}));
let visible=true,loading=true,renderer,opening=false,generation=0,unavailable=false;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),parity=n=>(n%2+2)%2;
let render,slots=[],nodes=[],w,h,rail,pitch,nowAt=0,dest=0,index=-1,detail=false,zoom=0,angle=0,turn=0,drag,wheel,raf,lastTime=0;
let velocity=0,back=false,marked=false;
const motion=pieces.map(()=>({v:0,a:0}));
canvas.hidden=true;
for(let j=0;j<6;j++){
 const box=document.createElement('div');
 photos.append(box);nodes.push(box);
}
function populate(i){
 const s=options[i],item=pieces[i],p=s.product;
 const variant=p?.variants.find(v=>v.size===s.size&&v.colour===s.colour);
 s.media=media(item,p,s.colour,variant);
 const hex=p?.colors.find(([name])=>name===s.colour)?.[1];
 if(hex)s.tone=[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255);
 for(let j=i;j<nodes.length;j+=2){
  const box=nodes[j],src=s.media.front.src;
  box.style.setProperty('--dye',s.media.filter==='none'?'brightness(1)':s.media.filter);
  if(box.firstChild?.getAttribute('src')===src&&box.dataset.reverse===s.media.back.src)continue;
  box.dataset.reverse=s.media.back.src;
  const img=new Image();img.alt='';img.fetchPriority=i===0?'high':'auto';img.decoding='async';img.onload=request;
  img.onerror=()=>{img.dataset.failed='true';request()};
  img.src=src;box.replaceChildren(img);
 }
}
function status(){
 $('#inspect span').textContent=detail?'Return to rail':'Inspect piece';
 $('#inspect').setAttribute('aria-pressed',detail);
 $('#flip span').textContent=back?'Show front':'Show back';
 $('#hint').textContent=detail?(render?'Drag to rotate':back?'Back view':'Front view'):'Swipe to browse';
 $('#type').textContent=render?'3D sample':'Test product';
 $('#model').hidden=!options[index].media.model;
 $('#model').disabled=opening||unavailable;
 $('#model').textContent=opening?'Loading…':unavailable?'3D offline':render?'Photo':'3D view';
 $('#model').setAttribute('aria-pressed',!!render);
 stage.dataset.renderer=render?'mesh':'photographs';
 stage.setAttribute('aria-label',$('h2').textContent+(render?', use arrows to rotate':detail?', press Enter to return':', use arrows to browse'));
 $('#note').textContent=unavailable?'3D unavailable · Showing preview photos':options[index].media.sample?'Preview only · Sample imagery, colours and models':'Preview only · Test product';
}
function available(p,colour,size){
 return p?.variants.some(v=>v.available===true&&v.colour===colour&&(!size||v.size===size));
}
function controls(rebuild=false){
 const s=options[index],p=s.product,item=pieces[index];
 if(!available(p,s.colour,s.size))s.size='';
 populate(index);
 if(render&&!s.media.model)photographs();
 $('h2').textContent=p?.name||item.name;
 $('#desc').textContent=p?.description?.trim().slice(0,95)||item.description;
 $('#count').textContent='0'+(index+1)+' / 02';
 $('#price').textContent=p?'PKR '+store.price(p,s.colour,s.size).toLocaleString('en-US'):loading?'Checking stock…':'Unavailable';
 $('#tone').textContent=p?s.colour:'';
 if(rebuild){
  for(const [id,prop,choices] of [['#swatches','colour',p?.colors],['#sizes','size',p?.sizes.map(size=>[size])]]){
   $(id).replaceChildren();
   for(const [value,hex] of choices||[]){
    const b=document.createElement('button');b.value=value;
    if(hex){b.style.setProperty('--swatch',hex);b.setAttribute('aria-label',value)}
    else b.textContent=value;
    b.onclick=()=>{s[prop]=value;controls()};
    $(id).append(b);
   }
  }
 }
 for(const b of $('#swatches').children){
  b.disabled=!available(p,b.value);b.setAttribute('aria-pressed',b.value===s.colour);
 }
 for(const b of $('#sizes').children){
  b.disabled=!available(p,s.colour,b.value);b.setAttribute('aria-pressed',b.value===s.size);
 }
 $('#add').disabled=!s.size||!available(p,s.colour,s.size);
 $('#add').textContent=!p?'Add to bag':!available(p,s.colour)?'Sold out':s.size?'Add to bag':'Choose size';
 $('#details').textContent=p||loading?'View details':'Retry stock';
 $('#details').disabled=loading;
 $('#save').disabled=!p||!!s.saving;
 status();request();
}
function update(products){
 loading=false;
 pieces.forEach((item,i)=>{
  const s=options[i],p=products.find(product=>product.slug===item.slug&&product.variants.length);
  s.product=p&&{...p,sizes:[...p.sizes].sort((a,b)=>['S','M','L','XL'].indexOf(a)-['S','M','L','XL'].indexOf(b))};
  if(!available(p,s.colour))s.colour=p?.variants.find(v=>v.available)?.colour||p?.colors[0][0]||item.colour;
  populate(i);
 });
 controls(true);
}
function sync(product,colour,size){
 const i=options.findIndex(s=>s.product?.id===product.id);
 if(i<0)return false;
 Object.assign(options[i],{colour,size});
 if(i===index)controls();else populate(i);
 return true;
}
$('#details').onclick=async()=>{
 const s=options[index];
 if(s.product)return store.details(s.product.id,s.colour,s.size);
 loading=true;controls();await store.retry();if(loading)update([]);
};
$('#save').onclick=()=>{
 const s=options[index];s.saving=true;$('#save').disabled=true;
 store.save(s.product.id,()=>{s.saving=false;if(s===options[index])$('#save').disabled=!s.product});
};
$('#add').onclick=()=>{
 const {product,colour,size}=options[index];
 if(size&&available(product,colour,size))store.add(product,colour,size);
};
function photographs(){
 generation++;opening=false;render=null;canvas.hidden=true;turn=angle=0;
}
function fallback(){
 unavailable=true;photographs();status();request();
}
canvas.addEventListener('webglcontextlost',fallback);
$('#model').onclick=async()=>{
 if(render){photographs();status();request();return}
 const token=++generation;
 opening=true;detail=true;settle(nowAt);status();
 try{
  const module=await options[index].media.model();
  if(token!==generation)return;
  renderer??=module.build(canvas);
  if(!renderer)return fallback();
  opening=false;render=renderer;canvas.hidden=false;angle=turn=back?Math.PI:0;resize();status();
 }catch{if(token===generation)fallback()}
};
function choose(){
 const next=parity(Math.round(nowAt));if(index===next)return;
 index=next;detail=back=false;photographs();controls(true);
}

const offset=j=>(((j-nowAt+3)%6+6)%6)-3;
function resize(){
  w=stage.clientWidth;h=stage.clientHeight;rail=Math.max(w>660?86:60,h*.151);
  stage.style.setProperty('--rail',rail+'px');pitch=Math.min(w*.44,h*.52,380);
  if(render){
    const ratio=Math.min(devicePixelRatio,2,1440/Math.max(w,h));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  request();
}
function layout(){
  const L=Math.min(h-rail-(w>660?68:47),w*1.18);
  slots=[];
  for(let j=-2;j<=3;j++){
    const d=offset(j),dist=Math.abs(d);
    const focus=Math.exp(-d*d*2.25),i=parity(j);
    // Compress the queued hangers, then part them near the selection axis.
    const gap=Math.min(w*.296,L*.398);
    const x=w/2+gap*(Math.tanh(d*1.75)*(.84+.68*zoom)+.255*d+.10*(1-focus));
    const near=.693+.045*Math.tanh(d);
    const k=L*(i?1:.92)*(near+(.927-near)*focus+zoom*(.19*focus-.109));
    const light=.76+.24*focus-zoom*.17*(1-focus);
    const s=motion[i];
    const yaw=render?(-Math.tanh(d*1.9)*.86*(1-focus)+angle*focus):0;
    const tone=options[i].tone;
    slots.push({i,j,x,y:rail,k,focus,dist,light,yaw,swing:s.a/(1+dist),tone});
  }
  slots.sort((a,b)=>b.dist-a.dist);
}
function drawPhotos(){
  for(const [order,o] of slots.entries()){
    const {i,j,x,y,k,dist,light,focus,swing}=o,box=nodes[parity(j)+(Math.floor(j/2)+1)*2];
    const reverse=!render&&i===index&&back&&dist<.51;
    if(reverse&&!box.children[1]){
      const image=new Image();image.alt='';image.onload=request;
      image.onerror=()=>{image.dataset.failed='true';request()};
      image.src=options[i].media.back.src;
      box.append(image);
    }
    const show=reverse&&box.children[1]?.naturalWidth;
    const [hx,hy,length]=options[i].media[show?'back':'front'].anchor,scale=k/length;
    box.style.transformOrigin=hx+'px '+hy+'px';
    box.style.transform='translate3d('+(x-hx)+'px,'+(y-hy-2)+'px,0) rotate('+swing+'rad) scale('+scale+')';
    box.style.zIndex=order;box.style.opacity=render&&dist<.51?0:clamp((2.92-dist)*2.3);
    box.style.filter='brightness('+light+')';
    if(box.children[1]){
      const show=reverse&&box.children[1].naturalWidth;
      box.firstChild.style.opacity=show?0:1;box.lastChild.style.opacity=show?1:0;
    }
  }
  // Report the *selected* image only, not a failed neighbouring garment.
  // Keep the failed back node so retries/animation do not repeatedly request it.
  const selected=slots.at(-1);
  if(!selected)return;
  const box=nodes[selected.j+2],front=box?.firstChild,reverse=box?.children[1];
  let message='';
  if(!render){
    if(back&&reverse?.dataset.failed==='true'){
      message=front?.naturalWidth?'Back photo unavailable · Showing front':'Garment photo unavailable';
    }else if(back&&!reverse?.naturalWidth){
      message='Loading back photo…';
    }else if(!back&&!front?.naturalWidth){
      message=front?.dataset.failed==='true'?'Garment photo unavailable · See product details':'Loading garment…';
    }
  }
  const label=$('#photo-status');
  if(label.textContent!==message)label.textContent=message;
  label.hidden=!message;
}
function request(){if(visible&&!raf)raf=requestAnimationFrame(frame)}
function frame(t){
  raf=0;if(!visible)return;const dt=clamp((t-lastTime)/1000,.001,.033);lastTime=t;
  const blend=(a,b,n)=>reduce.matches||Math.abs(a-b)<.001?b:b+(a-b)*Math.exp(-dt*n);
  if(!drag&&!wheel&&nowAt!==dest)move(blend(nowAt,dest,12));
  zoom=blend(zoom,+detail,10);angle=blend(angle,turn,9);
  let moving=zoom!==+detail||turn!==angle;
  motion.forEach((s,i)=>{

    s.v=(s.v-s.a*(i?80:124)*dt)*Math.exp(-8*dt);s.a+=s.v*dt;
    if(reduce.matches||Math.abs(s.a)+Math.abs(s.v)<.001)s.v=s.a=0;
    moving||=!!s.v;
  });
  layout();
  drawPhotos();
  if(render){
    try{render(w,h,[slots.at(-1)])}catch{fallback()}
  }
  if(!marked&&(render||nodes[2].firstChild.naturalWidth)){
    performance.mark('first-piece');marked=true;
  }
  stage.dataset.angle=Math.round(angle*180/Math.PI);
  if(moving)request();
  if(!drag&&!wheel&&nowAt===dest&&!moving){
    stage.setAttribute('aria-busy','false');
    const txt=$('h2').textContent+(detail?(render?', '+stage.dataset.angle+' degrees':back?($('#photo-status').hidden?', back':', '+$('#photo-status').textContent):', front'):'');
    if($('#announcement').textContent!==txt)$('#announcement').textContent=txt;
  }
}
function move(x){
  
  for(const s of motion)s.v=clamp(s.v+(x-nowAt)*1.17,-.81,.81);
  nowAt=x;choose();request();
}
function settle(n){
  clearTimeout(wheel);wheel=drag=null;
  dest=Math.round(n);
  stage.setAttribute('aria-busy','true');request();
}
function browse(d){
  const target=drag||wheel?Math.round(nowAt):dest;
  photographs();
  detail=back=false;turn=0;status();
  settle(target+d);
}
function inspect(){
  if(detail)photographs();
  detail=!detail;turn=0;back=false;status();settle(nowAt);
}
function rotate(a){
  stage.setAttribute('aria-busy','true');turn=a;back=Math.cos(a)<0;status();request();
}
function flip(){
  detail=true;back=!back;
  if(render)turn=Math.round((angle-(back?Math.PI:0))/(2*Math.PI))*2*Math.PI+(back?Math.PI:0);
  status();settle(nowAt);
}
$('#inspect').onclick=inspect;$('#flip').onclick=flip;
$('#prev').onclick=()=>browse(-1);$('#next').onclick=()=>browse(1);
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button)return;
  clearTimeout(wheel);wheel=null;velocity=0;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,start:nowAt,spin:render&&detail,a:angle};
  stage.setPointerCapture(e.pointerId);stage.setAttribute('aria-busy','true');
};
stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.axis&&Math.hypot(dx,dy)>6)drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  if(drag.axis!=='x')return;
  if(drag.spin){angle=drag.a+dx/w*2*Math.PI;rotate(angle);return}
  if(detail){photographs();detail=back=false;status()}
  const v=drag.start-dx/pitch;
  velocity=.34*velocity+.66*(v-nowAt)/Math.max(8,e.timeStamp-drag.t);
  drag.t=e.timeStamp;move(v);
};
stage.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.axis&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7){
    const r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const hit=slots.slice().reverse().find(o=>{
      if(!render){
        const box=nodes[o.j+2],reverse=back&&o.i===index&&o.dist<.51&&box.children[1]?.naturalWidth;
        const img=reverse?box.children[1]:box.firstChild;
        const [hx,hy,length]=options[o.i].media[reverse?'back':'front'].anchor;
        const factor=length/o.k;
        const u=Math.floor((x-o.x)*factor+hx),v=Math.floor((y-o.y+2)*factor+hy);
        if(u<0||v<0||u>=512||v>=512||!img.naturalWidth)return false;
        const test=document.createElement('canvas');test.width=test.height=1;
        try{
          const ctx=test.getContext('2d');
          if(!ctx)return true;
          ctx.drawImage(img,u*img.naturalWidth/512,v*img.naturalHeight/512,1,1,0,0,1,1);
          return ctx.getImageData(0,0,1,1).data[3]>48;
        }catch{
          // Cross-origin or privacy-restricted canvas: preserve the tap
          // interaction using the garment envelope rather than pixel readback.
          return Math.abs(o.x-x)<o.k*(o.i?.24:.38)&&y>=o.y&&y<o.y+o.k;
        }
      }
      if(o.dist>.51)return false;
      const v=(y-o.y)/o.k;
      return v>=0&&v<1&&Math.abs(o.x-x)<o.k*(o.i?.19+.11*v:v<.45?.41:.265);
    });
    if(hit){
      if(hit.dist<.51)inspect();
      else {detail=back=false;turn=0;status();settle(nowAt+offset(hit.j))}
      return;
    }
  }
  // Leave a deliberate long drag intact. A release can supply the remaining
  // distance to the next hook, but cannot throw a two-piece rail past it.
  let end=nowAt;
  if(drag.axis==='x'&&!drag.spin&&e.timeStamp-drag.t<83&&!reduce.matches){
    const travel=Math.abs(nowAt-drag.start);
    const maxThrow=Math.max(0,.98-travel);
    end+=clamp(velocity*105,-maxThrow,maxThrow);
  }
  settle(end);
};
stage.onpointercancel=stage.onlostpointercapture=e=>{if(e.pointerId===drag?.id)settle(nowAt)};
stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||drag||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
  e.preventDefault();clearTimeout(wheel);
  if(render&&detail)rotate(turn+e.deltaX*.012);else {if(detail){photographs();detail=back=false;status()}move(nowAt+e.deltaX/pitch)}
  wheel=setTimeout(()=>settle(nowAt),105);
},{passive:false});
stage.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const d=e.key==='ArrowLeft'?-1:1;
    if(render&&detail)rotate(turn+d*Math.PI/8);else browse(d);
  }else if(e.key==='Enter'||e.key===' ')inspect();
  else return;
  e.preventDefault();
};

root.addEventListener('keydown',e=>{if(e.key==='Escape'&&detail)inspect()});
populate(1);choose();
document.querySelector('.wa-lookbook').before(hero);
if(collectionLink)hero.style.removeProperty('display');
host.removeAttribute('style');host.style.display='block';
resize();new ResizeObserver(resize).observe(stage);
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;
 if(visible)request();
}).observe(host);
return {update,sync,lead(slug){
  if(interacted||slug!==pieces[1].slug||!options[1].product||index!==0)return;
  nowAt=dest=1;choose();request();
}};
}
