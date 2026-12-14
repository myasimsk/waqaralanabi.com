import { garments as items } from '/rack/demo-garments.js';
const $ = s=>document.querySelector(s), room=document.body.dataset.room;
const canvas=$('canvas'), c=canvas.getContext('2d'), N=items.length, tau=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), mod=v=>(v%N+N)%N;
const loop=room==='orbit', bound=v=>loop?v:clamp(v,0,N-1);
const quiet=matchMedia('(prefers-reduced-motion: reduce)');
const hooks={polo:[[260,11],[260,9]],shirt:[[256,11],[256,9]],sweatshirt:[[250,11],[250,9]],field:[[255,8],[255,8]],pleat:[[255,8],[255,8]],tee:[[251,8],[256,8]]};
const state=items.map(()=>({tone:0,size:'',swing:0,speed:0,face:0,dye:0}));
let dark=(localStorage.getItem('wa-lab')??(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark', W,H,r,wall,step,slots=[],pos=room==='gallery'?1:0,target=pos,active=-1;
let inspect=false,back=false,zoom=0,raf=0,last=0,drag,wheel,velocity=0,ready=false;
$('nav a[href="/lab/'+room+'/"]').setAttribute('aria-current','page');
function theme(){
  document.body.classList.toggle('dark',dark);
  $('header img').src=dark?'/logo-white.svg':'/logo.svg';
  $('#theme').setAttribute('aria-pressed',dark);
  wall=null; schedule();
}
$('#theme').onclick=()=>{dark=!dark;theme();localStorage.setItem('wa-lab',dark?'dark':'light')};
function photo(name){
  const img=new Image();
  img.src='/rack/media/'+name+'.webp';
  img.onload=schedule;
  img.onerror=()=>{$('.sr').textContent='Image unavailable. Reload to retry.'};
  return img;
}
const studio=photo('studio');
studio.addEventListener('load',()=>{wall=null});
const faces=items.map(g=>[photo(g.id+'-front')]);
function alternate(img,colour){
  // Tint only fabric below the hanger, preserving highlights and transparency.
  if(img.tinted)return img.tinted;
  const layer=document.createElement('canvas');layer.width=layer.height=512;
  const ctx=layer.getContext('2d');ctx.drawImage(img,0,0,512,512);
  const rgb=colour.match(/\w\w/g).map(v=>parseInt(v,16));
  const pixels=ctx.getImageData(0,0,512,512), p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    if(!p[i+3])continue;
    const y=i/2048, strength=clamp((y-52)/22);
    const lum=(p[i]*.3+p[i+1]*.6+p[i+2]*.1);
    const light=Math.max(...rgb)>120;
    for(let j=0;j<3;j++)p[i+j]+=strength*((light?lum/214:lum/59)*rgb[j]-p[i+j]);
  }
  ctx.putImageData(pixels,0,0);return img.tinted=layer;
}
function options(){
  const g=items[active],s=state[active];
  function group(id,choices,pick,key,change){
    const root=$(id);root.replaceChildren();
    choices.forEach((v,i)=>{
      const b=document.createElement('button');
      if(v.swatch){b.style.setProperty('--tone',v.swatch);b.setAttribute('aria-label',v.name)}
      else b.textContent=v;
      b.setAttribute('aria-pressed',key(v,i)===pick);
      b.onclick=()=>{
        change(key(v,i));for(const other of root.querySelectorAll('button'))other.setAttribute('aria-pressed',other===b);
        $('#colours span').textContent=g.colours[s.tone].name;schedule();
      };
      root.append(b);
    });
  }
  group('#colours',g.colours,s.tone,(_,i)=>i,v=>s.tone=v);
  const name=document.createElement('span');name.textContent=g.colours[s.tone].name;$('#colours').append(name);
  group('#sizes',g.sizes,s.size,v=>v,v=>s.size=v);
}
function labels(){
  $('#inspect').textContent=inspect?'Return to rack':'Inspect piece';
  $('#flip').textContent=back?'Show front':'Show back';
  $('#mode').textContent=inspect?(back?'Back view':'Front view'):({orbit:'Spin the rail',gallery:'Slide the row',private:'Select a hanger'})[room];
  $('#prev').disabled=!loop&&active===0;$('#next').disabled=!loop&&active===N-1;
}
function sync(){
  const index=mod(Math.round(pos));
  if(index===active)return;
  active=index;inspect=back=false;
  const g=items[index];$('h2').textContent=g.name;$('#copy').textContent=g.description;
  $('#price').textContent='PKR '+g.price.toLocaleString('en-US');$('#counter').textContent='0'+(index+1)+' / 0'+N;
  options();labels();
}
function resize(){
  W=canvas.clientWidth;H=canvas.clientHeight;r=Math.min(2,devicePixelRatio,1500/Math.max(W,H));
  canvas.width=W*r;canvas.height=H*r;c.setTransform(r,0,0,r,0,0);
  step=Math.min(W*.325,H*.36,260);wall=null;schedule();
}
function pool(ctx,x,y,w,h,tone){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h);
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,tone);glow.addColorStop(1,'transparent');
  ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function backdrop(){
  wall=document.createElement('canvas');wall.width=canvas.width;wall.height=canvas.height;
  const p=wall.getContext('2d');p.scale(r,r);
  p.fillStyle=dark?'#2a1017':'#ead8c1';p.fillRect(0,0,W,H);
  if(studio.naturalWidth){
    const h=studio.height/2-3,w=Math.min(studio.width,h*W/H);
    p.drawImage(studio,(studio.width-w)*.54,dark?h+6:0,w,h,0,0,W,H);
  }
  const mid=W/2;
  if(room==='gallery'){
    for(let x=W*.04;x<W;x+=W*.245){
      p.fillStyle='#200a1128';p.fillRect(x,0,1,H*.89);
      p.fillStyle='#fff7e72a';p.fillRect(x+1,0,2,H*.89);
    }
    p.fillStyle=dark?'#1e090d50':'#fff8e540';p.beginPath();p.moveTo(W*.85,0);p.lineTo(W,0);p.lineTo(W*.38,H);p.lineTo(0,H);p.fill();
  }
  if(room==='private'){
    for(let x=0;x<W;x+=W*.022){
      const a=p.createLinearGradient(x,0,x+W*.022,0);
      [dark?'#11060bf5':'#815d44e0',dark?'#5d222af5':'#dec5a7ee',dark?'#190a0cef':'#a28367ef'].forEach((v,i)=>a.addColorStop(i/2,v));
      p.fillStyle=a;p.fillRect(x,0,W*.022+1,H*.895);
    }
    p.save();
    const alcove=new Path2D(), radius=Math.min(W*.39,H*.39);
    alcove.arc(mid,H*.18+radius,radius,Math.PI,tau);
    alcove.lineTo(mid+radius,H*.892);alcove.lineTo(mid-radius,H*.892);alcove.closePath();
    p.fillStyle=dark?'#1e0a11':'#dfcbb0';p.fill(alcove);
    p.strokeStyle=dark?'#cb9c72':'#fff2d7';p.lineWidth=2;p.stroke(alcove);
    p.restore();
    pool(p,mid,H*.49,W*.63,H*.74,dark?'#cd77698a':'#fff6ddf5');
    pool(p,mid,H*.887,W*.49,H*.086,dark?'#ffd39b96':'#fff5db');
  }
  const wash=p.createLinearGradient(0,0,0,H);
  for(const [t,opacity] of [[0,'ef'],[.12,'00'],[.84,'00'],[1,'fa']])wash.addColorStop(t,(dark?'#180e13':'#faf5eb')+opacity);
  p.fillStyle=wash;p.fillRect(0,0,W,H);
}
function metal(path,weight=5){
  c.save();c.lineCap='round';
  for(const [width,tint,shift] of [[1,'#31231d',1],[.86,'#b19a79',0],[.48,'#605348',.16],[.2,'#fff5de',-.22]]){
    c.save();c.translate(0,shift===1?.55:shift*weight);c.strokeStyle=tint;c.lineWidth=width*weight;c.stroke(path);c.restore();
  }c.restore();
}
function bar(x,y,u,v,width){const path=new Path2D();path.moveTo(x,y);path.lineTo(u,v);metal(path,width)}
function hang(x,y){bar(x,-3,x,y,2);bar(x,y-8,x,y,5)}
function place(i,x,y,length,depth,focus){
  const trouser=items[i].id==='pleat';
  const limit=(H-56-y)/(trouser?.966:.968);
  const k=Math.min(limit,length*(trouser?1.065:.94));
  slots.push({i,x,y,k,depth,focus});
}
function orbit(mid,top,L,z){
  const rx=Math.min(W*.398,L*.69),ry=L*(.081-.034*z), cy=top+ry-z*ry*.48;
  const ring=(start)=>{const arc=new Path2D();arc.ellipse(mid,cy,rx,ry,0,start,start+Math.PI);metal(arc,clamp(W*.012,4,8))};
  for(const d of [-1,1])hang(mid+d*rx*.73,cy-ry*.683);
  ring(Math.PI);
  items.forEach((_,i)=>{
    let a=(i-pos)*tau/N;a+=Math.sin(a)*.44*z;
    const front=(1+Math.cos(a))/2;
    place(i,mid+rx*Math.sin(a),cy+ry*Math.cos(a),L*(.435+.245*front**4+.10*front**12+z*(front**8*.37-.16)),front,front**6);
  });
  return ()=>ring(0);
}
function gallery(mid,top,L,z){
  const drop=Math.min(.18*L,W*.135), y=x=>top+drop*(1-x/W)-z*L*.022;
  for(const d of [.055,.945]){const x=d*W;bar(x,y(x),x,H*.875,5);bar(x-20,H*.875,x+20,H*.875,5)}
  bar(-3,y(0),W+3,y(W),6);
  items.forEach((_,i)=>{
    const d=i-pos,close=Math.exp(-d*d*2.5);
    const x=mid+Math.min(W*.078,L*.14)*d+Math.min(W*.205,L*.32)*Math.tanh(d*2)*(1+z*.9);
    place(i,x,y(x),L*(.65+.193*close+.26*z*close-.105*z-.035*d),-Math.abs(d),close);
  });
}
function wardrobe(mid,top,L,z){
  const width=Math.min(W*.8,L*1.25),y=top+5-z*18;
  for(const d of [-1,1])hang(mid+d*width*.5,y);
  bar(mid-width*.52,y,mid+width*.52,y,4);
  items.forEach((_,i)=>{
    const pull=Math.max(0,1-Math.abs(i-pos)),t=pull*pull*(3-2*pull);
    const x=mid+width*((i/(N-1)-.5)*(1-t)+Math.sin(t*Math.PI)*Math.sign(i-pos)*.16),h=y+t*L*(.27-.135*z);
    if(t>0){bar(x,y,x,h,3);bar(x-16,h,x+16,h,5)}
    place(i,x,h,L*(.244-.04*z+t*(.416+.445*z)),t,t);
  });
}
function piece({i,x,y,k,focus}){
  const g=items[i],s=state[i];
  c.save();c.translate(x,y-2);c.rotate(s.swing);c.scale(k/512,k/512);
  for(const side of [0,1]){
    const weight=side?s.face:1-s.face,img=faces[i][side];
    if(!weight||!img?.naturalWidth)continue;
    const [hx,hy]=hooks[g.id][side];
    if(!img.shade){
      const layer=document.createElement('canvas');layer.width=layer.height=288;
      const ctx=layer.getContext('2d');
      ctx.shadowOffsetX=300;ctx.shadowBlur=8;ctx.shadowColor='#150907';
      ctx.drawImage(img,-284,16,256,256);
      img.shade=layer;
    }
    c.globalAlpha=weight*(.13+.22*focus);
    c.drawImage(img.shade,-hx-21,-hy-21,576,576);
    c.globalAlpha=weight;
    c.drawImage(img,-hx,-hy);
    if(s.dye){c.globalAlpha=weight*s.dye;c.drawImage(alternate(img,g.colours[1].swatch),-hx,-hy)}
  }
  c.restore();
}
function paint(){
  if(!wall)backdrop();
  c.drawImage(wall,0,0,W,H);slots=[];
  const top=W>600?80:60,L=Math.min(H-top-48,W*1.19);
  const front=({orbit,gallery,private:wardrobe})[room](W/2,top,L,zoom);
  slots.sort((a,b)=>a.depth-b.depth);
  for(const slot of slots)pool(c,slot.x,H-55,slot.k*.32,slot.k*.031,dark?'#08000499':'#37160946');
  let middle=false;
  for(const slot of slots){
    if(slot.i===active&&zoom>0){
      c.fillStyle='rgba(23,8,11,'+(dark?.48:.25)*zoom+')';c.fillRect(0,0,W,H);
    }
    if(!middle&&front&&slot.depth>=.5){front();middle=true}
    if(slot.i===active){
      pool(c,slot.x,slot.y+slot.k*.5,slot.k*.56,slot.k*.65,dark?'#ffcc9f87':'#fff5d561');
    }
    piece(slot);
  }
  if(!ready&&faces[active][0].naturalWidth){performance.mark('first-piece');ready=true}
}
function schedule(){if(!raf)raf=requestAnimationFrame(frame)}
function move(v){
  const dx=bound(v)-pos;
  if(!quiet.matches)state.forEach((s,i)=>s.speed=clamp(s.speed+dx*(1+i*.05),-.92,.92));
  pos=bound(v);sync();schedule();
}
function frame(now){
  raf=0;
  const dt=clamp((now-last)/1000,.001,.033);last=now;
  const blend=(a,b,rate)=>quiet.matches||Math.abs(a-b)<.002?b:b+(a-b)*Math.exp(-rate*dt);
  if(!drag&&!wheel&&pos!==target)move(blend(pos,target,12));
  zoom=blend(zoom,+inspect,10);
  let moving=zoom!==+inspect;
  state.forEach((s,i)=>{
    const view=+(i===active&&back&&!!faces[i][1]?.naturalWidth);
    s.face=blend(s.face,view,17);s.dye=blend(s.dye,s.tone,17);
    s.speed-=s.swing*(105+i*6)*dt;s.speed*=Math.exp(-9*dt);s.swing+=s.speed*dt;
    if(quiet.matches||Math.abs(s.swing)+Math.abs(s.speed)<.001)s.swing=s.speed=0;
    moving||=!!s.speed||s.face!==view||s.dye!==s.tone;
  });
  paint();
  if(moving)schedule();
  if(!drag&&!wheel&&pos===target){
    canvas.setAttribute("aria-busy","false");
    const msg=items[active].name+(inspect?(back?', back':', front'):'');
    if($('.sr').textContent!==msg)$('.sr').textContent=msg;
  }
}
function settle(v){
  clearTimeout(wheel);wheel=drag=null;velocity=0;
  canvas.setAttribute("aria-busy","true");
  target=bound(Math.round(v));schedule();
}
function select(v){
  inspect=back=false;labels();settle(v);
}
function look(turn){
  settle(pos);
  inspect=turn||!inspect;back=turn?!back:false;
  if(back)faces[active][1]??=photo(items[active].id+'-back');
  labels();
}
function stepBy(n){select((drag||wheel?Math.round(pos):target)+n)}
$('#prev').onclick=()=>stepBy(-1);$('#next').onclick=()=>stepBy(1);
$('#flip').onclick=()=>look(true);$('#inspect').onclick=()=>look(false);
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  clearTimeout(wheel);wheel=null;
  canvas.setAttribute("aria-busy","true");
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:pos,t:e.timeStamp,axis:null};
  velocity=0;canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.axis&&Math.hypot(dx,dy)>5)drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  if(drag.axis!=='x')return;
  const value=bound(drag.start-dx/step);
  velocity=.55*velocity+.45*(value-pos)/Math.max(8,e.timeStamp-drag.t);
  drag.t=e.timeStamp;move(value);
};
canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.axis&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const hit=slots.slice().reverse().find(o=>{
      const side=state[o.i].face>.5?1:0,img=faces[o.i][side];
      if(!img?.naturalWidth)return false;
      const [hx,hy]=hooks[items[o.i].id][side];
      const u=(x-o.x)*512/o.k+hx,v=(y-o.y)*512/o.k+hy;
      if(u<0||u>=512||v<0||v>=512)return false;
      const sample=document.createElement('canvas').getContext('2d');
      sample.drawImage(img,Math.floor(u),Math.floor(v),1,1,0,0,1,1);
      return sample.getImageData(0,0,1,1).data[3]>32;
    });
    if(hit){
      if(hit.i===active)look(false);
      else select(Math.round(pos)+ (loop?mod(hit.i-active+3)-3:hit.i-active));
      return;
    }
  }
  settle(pos+(drag.axis==='x'&&!quiet.matches&&e.timeStamp-drag.t<85?clamp(velocity*130,-2,2):0));
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)settle(pos)};
canvas.addEventListener('wheel',e=>{
  if(drag||e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
  e.preventDefault();clearTimeout(wheel);move(pos+e.deltaX*(e.deltaMode?16:1)/step);
  wheel=setTimeout(()=>settle(pos),100);
},{passive:false});
canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft')stepBy(-1);
  else if(e.key==='ArrowRight')stepBy(1);
  else if(e.key==='Home')select(0);
  else if(e.key==='End')select(N-1);
  else if(e.key==='Enter'||e.key===' ')look(false);
  else return;
  e.preventDefault();
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspect)look(false)});
sync();theme();resize();new ResizeObserver(resize).observe(canvas);
