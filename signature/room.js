import {garments} from '/rack/demo-garments.js';
const $=s=>document.querySelector(s), stage=$('#stage'),canvas=$('canvas'),photos=$('#photos');
const volume=document.body.dataset.view==='volume', reduce=matchMedia('(prefers-reduced-motion:reduce)');
const clothes=[garments[0],garments[4]], options=clothes.map(()=>({colour:0,size:''}));
const palette=[[[.412,.062,.113],[.18,.164,.18]],[[.37,.265,.203],[.34,.33,.35]]];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),parity=n=>(n%2+2)%2;
let dark=(localStorage.getItem('signature-theme')|| (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark';
let render,slots=[],nodes=[],w,h,rail,pitch,nowAt=0,dest=0,index=-1,detail=false,zoom=0,angle=0,turn=0,drag,wheel,raf,lastTime=0;
let velocity=0,back=false,marked=false;
const motion=[0,1].map(()=>({v:0,a:0,dye:0}));
function theme(){
  document.body.classList.toggle('dark',dark);
  $('#theme').setAttribute('aria-pressed',dark);$('header img').src=dark?'/logo-white.svg':'/logo.svg';
}
theme();$('#theme').onclick=()=>{dark=!dark;theme();localStorage.setItem('signature-theme',dark?'dark':'light');request()};
$('nav a[href="'+location.pathname+'"]').setAttribute('aria-current','page');
function setupPhotos(){
  canvas.hidden=true;
  for(let j=0;j<6;j++){
    const box=document.createElement('div'),i=j%2;
    const img=new Image();img.src='/rack/media/'+clothes[i].id+'-front.webp';img.alt='';img.onload=request;
    box.append(img);photos.append(box);nodes.push(box);
  }
  if(volume){
    $('#disclosure').textContent='3D unavailable on this browser. Showing the two photographic samples with front and back views only.';
    $('#help').textContent='Swipe or use the arrow keys to browse. Press Enter to inspect and Escape to return.';
  }
}
function status(){
  $('#inspect span').textContent=detail?'Return to rail':'Inspect piece';
  $('#inspect').setAttribute('aria-pressed',detail);
  $('#flip span').textContent=back?'Show front':'Show back';
  $('#hint').textContent=detail?(render?'Drag to rotate':back?'Back view':'Front view'):'Swipe to browse';
  $('#type').textContent=render?'3D sample':volume?'Photo fallback':'Photo sample';
  stage.setAttribute('aria-label',clothes[index].name+(detail?(render?', use arrows to rotate':', press Enter to return'):', use arrows to browse'));
}
function choose(){
  const next=parity(Math.round(nowAt));if(index===next)return;
  index=next;detail=back=false;angle=turn=0;
  const item=clothes[index],s=options[index];
  $('h2').textContent=item.name;$('#desc').textContent=item.description;
  $('#count').textContent='0'+(index+1)+' / 02';$('#price').textContent='PKR '+item.price.toLocaleString('en-US');
  function group(id,choices,prop){
    const root=$(id);root.replaceChildren();
    choices.forEach((choice,n)=>{
      const b=document.createElement('button'),value=choice.name?n:choice;
      if(choice.name){b.setAttribute('aria-label',choice.name);b.style.setProperty('--swatch',choice.swatch)}
      else b.textContent=choice;
      b.setAttribute('aria-pressed',s[prop]===value);
      b.onclick=()=>{
        s[prop]=value;
        for(const other of root.children)other.setAttribute('aria-pressed',other===b);
        $('#tone').textContent=item.colours[s.colour].name;request();
      };
      root.append(b);
    });
  }
  group('#swatches',item.colours,'colour');group('#sizes',item.sizes,'size');
  $('#tone').textContent=item.colours[s.colour].name;status();
}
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
  for(let j=render?0:-2;j<=(render?1:3);j++){
    const d=render?j-nowAt:((j-nowAt+9)%6)-3,dist=Math.abs(d);
    const focus=Math.exp(-d*d*2.25),i=parity(j);
    // Compress the queued hangers, then part them near the selection axis.
    const gap=Math.min(w*.296,L*.398);
    const x=w/2+gap*(Math.tanh(d*1.75)*(.84+.68*zoom)+.255*d+(render?0:.10*(1-focus)));
    const near=render?.64:.693+.045*Math.tanh(d);
    const k=L*(i?1:.92)*(near+(.927-near)*focus+zoom*(.19*focus-.109));
    const light=.76+.24*focus-zoom*.17*(1-focus);
    const s=motion[i];
    const yaw=render?(-Math.tanh(d*1.9)*.86*(1-focus)+angle*focus):0;
    const tone=palette[i][0].map((v,b)=>v+(palette[i][1][b]-v)*s.dye);
    slots.push({i,j,x,y:rail,k,focus,dist,light,yaw,swing:s.a/(1+dist),tone});
  }
  slots.sort((a,b)=>b.dist-a.dist);
}
function drawPhotos(){
  for(const [order,o] of slots.entries()){
    const {i,j,x,y,k,dist,light,focus,swing}=o,box=nodes[parity(j)+(Math.floor(j/2)+1)*2];
    const reverse=i===index&&back&&dist<.51;
    if(reverse&&!box.children[1]){
      const image=new Image();image.alt='';image.onload=request;image.src='/rack/media/'+clothes[i].id+'-back.webp';
      box.append(image);
    }
    const hx=i?255:260,hy=i?8:11,scale=k/(i?490:471);
    box.style.transformOrigin=hx+'px '+hy+'px';
    box.style.transform='translate3d('+(x-hx)+'px,'+(y-hy-2)+'px,0) rotate('+swing+'rad) scale('+scale+')';
    box.style.zIndex=order;box.style.opacity=clamp((2.92-dist)*2.3);
    const alt=motion[i].dye;
    box.style.filter='brightness('+light*(1-(i?.02:.28)*alt)+') grayscale('+alt+')';
    if(box.children[1]){
      const show=reverse&&box.children[1].naturalWidth;
      box.firstChild.style.opacity=show?0:1;box.lastChild.style.opacity=show?1:0;
    }
  }
}
function request(){if(!raf)raf=requestAnimationFrame(frame)}
function frame(t){
  raf=0;const dt=clamp((t-lastTime)/1000,.001,.033);lastTime=t;
  const blend=(a,b,n)=>reduce.matches||Math.abs(a-b)<.001?b:b+(a-b)*Math.exp(-dt*n);
  if(!drag&&!wheel&&nowAt!==dest)move(blend(nowAt,dest,12));
  zoom=blend(zoom,+detail,10);angle=blend(angle,turn,9);
  let moving=zoom!==+detail||turn!==angle;
  motion.forEach((s,i)=>{
    s.dye=blend(s.dye,options[i].colour,17);
    s.v=(s.v-s.a*(i?80:124)*dt)*Math.exp(-8*dt);s.a+=s.v*dt;
    if(reduce.matches||Math.abs(s.a)+Math.abs(s.v)<.001)s.v=s.a=0;
    moving||=!!s.v||s.dye!==options[i].colour;
  });
  layout();
  if(render)render(w,h,slots);else drawPhotos();
  if(!marked&&(render||nodes[2].firstChild.naturalWidth)){
    performance.mark('first-piece');marked=true;
  }
  stage.dataset.angle=Math.round(angle*180/Math.PI);
  if(moving)request();
  if(!drag&&!wheel&&nowAt===dest&&!moving){
    stage.setAttribute('aria-busy','false');
    const txt=clothes[index].name+(detail?(render?', '+stage.dataset.angle+' degrees':back?', back':', front'):'');
    if($('.sr').textContent!==txt)$('.sr').textContent=txt;
  }
}
function move(x){
  x=render?clamp(x):x;
  for(const s of motion)s.v=clamp(s.v+(x-nowAt)*1.17,-.81,.81);
  nowAt=x;choose();request();
}
function settle(n){
  clearTimeout(wheel);wheel=drag=null;
  dest=render?clamp(Math.round(n)):Math.round(n);
  stage.setAttribute('aria-busy','true');request();
}
function browse(d){
  angle-=2*Math.PI*Math.round(angle/(Math.PI*2));
  detail=back=false;turn=0;status();
  settle(render?1-Math.round(nowAt):Math.round(nowAt)+d);
}
function inspect(){
  angle-=2*Math.PI*Math.round(angle/(Math.PI*2));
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
  if(detail){detail=back=false;status()}
  const v=drag.start-dx/pitch;
  velocity=.34*velocity+.66*((render?clamp(v):v)-nowAt)/Math.max(8,e.timeStamp-drag.t);
  drag.t=e.timeStamp;move(v);
};
stage.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.axis&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7){
    const r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const hit=slots.slice().reverse().find(o=>{
      if(!render){
        const img=nodes[o.j+2].firstChild;
        const factor=(o.i?490:471)/o.k;
        const u=Math.floor((x-o.x)*factor+(o.i?255:260)),v=Math.floor((y-o.y+2)*factor+(o.i?8:11));
        if(u<0||v<0||u>=512||v>=512||!img.naturalWidth)return false;
        const test=document.createElement('canvas');test.width=test.height=1;
        const ctx=test.getContext('2d');ctx.drawImage(img,u,v,1,1,0,0,1,1);
        return ctx.getImageData(0,0,1,1).data[3]>48;
      }
      const v=(y-o.y)/o.k;
      return v>=0&&v<1&&Math.abs(o.x-x)<o.k*(o.i?.19+.11*v:v<.45?.41:.265);
    });
    if(hit){
      if(hit.dist<.51)inspect();
      else {detail=back=false;turn=0;status();settle(nowAt+((hit.j-nowAt+9)%6)-3)}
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
  if(render&&detail)rotate(turn+e.deltaX*.012);else move(nowAt+e.deltaX/pitch);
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
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&detail)inspect()});
if(volume){
  try{render=(await import('./mesh.js')).build(canvas)}catch(error){console.warn('3D renderer unavailable',error)}
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();if(!render)return;render=null;stage.dataset.renderer='photographs';detail=back=false;angle=turn=0;
    setupPhotos();status();resize();
  });
}
if(!render)setupPhotos();
stage.dataset.renderer=render?'mesh':'photographs';choose();resize();new ResizeObserver(resize).observe(stage);
