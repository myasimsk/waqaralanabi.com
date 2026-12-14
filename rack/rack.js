import { openPiece } from "./collection.js?v=wa28";
import { garments } from "./demo-garments.js";

const byId = id => document.getElementById(id);
const stage = byId("stage");
const previous = byId("previous");
const next = byId("next");
const view = byId("view");
const rotate = byId("rotate");
const backToRack = byId("return");
const railZone = stage.querySelector(".rack-rail-zone");
const rail = railZone.querySelector(".rail");
const priceFormat = new Intl.NumberFormat("en-PK");
const choices = garments.map(() => ({colour:0, size:"M"}));
let active = 1; // Open between hangers so both directions are visible.
let focused = false;
let back = false;
let gesture = null;
let suppressClick = false;
let position = active;
let frame = 0;
let animation = 0;
let wheelTimer;
let pitch = 100;
let width = 0;
let height = 0;
const clamp = n => Math.min(garments.length - 1, Math.max(0, n));
const reduced = matchMedia("(prefers-reduced-motion:reduce)");
const joins = {polo:46, shirt:46, sweatshirt:46, field:56, pleat:40, tee:56};
const items = garments.map(piece => {
  const button = document.createElement("button");
  button.className = "garment";
  button.type = "button";
  button.setAttribute("aria-label", piece.name);
  const turn = document.createElement("span");
  turn.className = "garment-turn";
  for (const face of ["front", "back"]) {
    const side = document.createElement("span");
    side.className = "garment-face";
    const image = document.createElement("img");
    image.fetchPriority = face === "back" ? "low" : "auto";
    image.src = `./media/${piece.id}-${face}.webp`;
    image.alt = "";
    if (piece === garments[active] && face === "front") image.fetchPriority = "high";
    image.draggable = false;
    image.decoding = "async";
    side.append(image);
    turn.append(side);
  }
  // Replace only the fine wire above the photographed wooden hanger.
  const join = joins[piece.id];
  turn.style.setProperty("--join",join+"px");
  const hook = document.createElementNS("http://www.w3.org/2000/svg","svg");
  hook.setAttribute("class","hook");
  hook.setAttribute("aria-hidden","true");
  hook.innerHTML = '<path stroke="#36231a" stroke-width="3"/><path stroke="#ffedc5" stroke-width="1"/>';
  button.append(turn,hook);
  byId("garments").append(button);
  return button;
});

// Hook centres, hook tops and hems are measured in the 512px cutouts.
const garmentGeometry = {
  polo: [[260,11,482],[260,9,480]],
  shirt: [[256,11,490],[256,9,496]],
  sweatshirt: [[250,11,486],[250,9,486]],
  field: [[255,8,498],[255,8,498]],
  pleat: [[255,8,498],[255,8,498]],
  tee: [[251,8,479],[256,8,481]],
};

// A shallow oblique rail. The same line locates its fittings and every pivot.
// Keep a fixed image plane so dragging never resizes six layout boxes.
const pendulums = items.map(item => ({
  theta:0, velocity:0, x:null, speed:0, wire:item.querySelector(".hook"), geometry:null
}));
let crown, slope, pull = 0, lastFrame = 0;
const railY = x => crown + (x - width/2) * slope;
function suspend() {
  slope = Math.min(.115, height * .095 / width);
  crown = Math.max(61, height * .163);
  byId("arc").setAttribute("d", `M0 ${railY(0)} L${width} ${railY(width)}`);
  rail.querySelector(".cables").innerHTML = [.055,.945].map(f => {
    const x = width*f, y = railY(x);
    return `<path d="M${x} 0V${y}" stroke="#5d4839" stroke-width="2.5"/>
      <path d="M${x-.55} 0V${y}" stroke="#fff4da" stroke-width=".85"/>
      <rect x="${x-3.5}" y="${y-12}" width="7" height="12" rx="1" fill="url(#alloy)"/>
      <rect x="${x-5}" y="${y-6}" width="10" height="3" fill="#927553"/>`;
  }).join("");
  for (const p of pendulums) p.x = null;
}

// A hanger responds to acceleration at the hook, not the drag distance.
// Heavier long pieces settle more slowly. Stop requesting frames at rest.
function sway(p,x,dt,weight) {
  if (reduced.matches || p.x === null || Math.abs(x-p.x)>width*.32) {
    Object.assign(p,{x,theta:0,speed:0,velocity:0});
    return 0;
  }
  const speed = (x-p.x)/dt;
  p.velocity += (speed-p.speed)*.028;
  p.x = x;
  p.speed = speed;
  const steps = Math.ceil(dt/.009), h = dt/steps;
  for (let i=0;i<steps;i++) {
    p.velocity -= (p.theta * 215 / weight + p.velocity * 14)*h;
    p.theta += p.velocity*h;
  }
  if (Math.abs(p.theta)+Math.abs(p.velocity)*.04 < .012 && !speed) {
    p.theta = p.velocity = 0;
  } else queuePaint();
  return 3.6*Math.tanh(p.theta/3.6);
}

function paint() {
  frame = 0;
  if (!width || !height) return;
  const now = performance.now();
  const target = focused ? 1 : 0;
  const dt = Math.max(.005, Math.min(.04, (now-lastFrame)/1000));
  lastFrame = now;
  pull += (target - pull) * (1 - Math.exp(-dt * 10));
  if (reduced.matches || Math.abs(target-pull)<.004) pull = target;
  else queuePaint();
  const reach = pull*pull*(3-2*pull);
  stage.style.setProperty("--pull", reach.toFixed(4));
  const room = Math.min(width, height-crown);
  // A small wave of free space passes between two adjacent hooks as
  // their visual order changes. Keep the resting group compact.
  const hand = Math.sin(Math.PI*position)**2;
  items.forEach((item,index) => {
    const delta = index-position;
    const depth = Math.abs(delta);
    const piece = garments[index];
    const [hx,hy,hem] = garmentGeometry[piece.id][back && index === active ? 1 : 0];
    const fan = Math.tanh(delta*1.28);
    const distance = 1 - Math.exp(-depth*depth*1.85);
    // Pack the far sleeves. Open a single gap at the hand, then widen for inspection.
    const x = width/2 + room*(delta*.132 + fan*(.195+.05*hand*Math.exp(-depth*depth))) + fan*reach*width*.35;
    const y = railY(x)-6;
    const trouser = piece.id === "pleat";
    const length = trouser ? .87 : piece.id === "field" ? .76 : .818;
    const near = Math.min(height-crown-10,width*(trouser ? 1.28 : 1.03));
    const drop = Math.min(height-y-10,(room*length+(near-room*length)*reach) /
       (1+distance*(.06+reach*.46)+depth*.045+delta*.024));
    const scale = Math.max(.01,drop/(hem-hy));
    const join = joins[piece.id];
    const p = pendulums[index];
    const angle = sway(p,x,dt,trouser ? 1.42 : 1+index*.045);
    item.style.transform = `translate3d(${x-hx}px,${y-hy}px,0) rotate(${angle}deg) scale(${scale})`;
    // Residual swing needs only a compositor transform.
    const geometry = [delta,scale,reach,hx,hy].join("/");
    if (p.geometry === geometry) return;
    p.geometry = geometry;
    const wire = p.wire;
    const r = 6/scale;
    const top = hy+6/scale;
    const end = Math.max(join+4,top+r);
    const d = `M${hx-r} ${top} a${r} ${r} 0 0 1 ${2*r} 0 C${hx+r} ${top+r} ${hx} ${top+r*.6} ${hx} ${end}`;
    for (const path of wire.children) path.setAttribute("d",d);
    const pivot = `${hx}px ${hy}px`;
    item.style.transformOrigin = pivot;
    item.style.setProperty("--angle",(-fan*49)+"deg");
    item.style.setProperty("--shadow-x",(4+fan*10)+"px");
    item.style.setProperty("--light",Math.max(.49,1-distance*(.14+reach*.24)-depth*.025));
    item.style.setProperty("--order",600-Math.round(depth*100));
  });
}
function queuePaint() {
  if (!frame) frame = requestAnimationFrame(paint);
}

function arrangeOptions(container, options, selected, update, swatches = false) {
  while (container.childElementCount > options.length) container.lastElementChild.remove();
  options.forEach((option, index) => {
    let button = container.children[index];
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      container.append(button);
    }
    button.setAttribute("aria-pressed", String(index === selected));
    if (swatches) {
      button.className = "swatch";
      button.setAttribute("aria-label", option.name);
      button.style.setProperty("--swatch", option.swatch);
    } else {
      button.textContent = option;
    }
    button.onclick = () => { update(index); render(); };
  });
}

function render() {
  const piece = garments[active];
  const selection = choices[active];
  const colour = piece.colours[selection.colour];
  byId("counter").textContent = `${String(active + 1).padStart(2, "0")} / ${String(garments.length).padStart(2, "0")}`;
  byId("piece-title").textContent = piece.name;
  byId("piece-description").textContent = piece.description;
  byId("piece-price").textContent = "PKR " + priceFormat.format(piece.price);
  stage.classList.toggle("inspecting", focused);
  stage.classList.toggle("long-title", piece.name.length > 16);
  byId("face-label").textContent = focused ? (back ? "Back view" : "Front view") : "On the rail";
  byId("colour-name").textContent = colour.name;
  byId("details").hidden = view.hidden = focused;
  rotate.hidden = backToRack.hidden = !focused;
  rotate.textContent = back ? "Show front" : "Show back";
  arrangeOptions(byId("colours"), piece.colours, selection.colour, index => { selection.colour = index; }, true);
  arrangeOptions(byId("sizes"), piece.sizes, piece.sizes.indexOf(selection.size), index => { selection.size = piece.sizes[index]; });
  previous.disabled = active === 0;
  next.disabled = active === garments.length - 1;
  items.forEach((item, index) => {
    item.tabIndex = index === active ? 0 : -1;
    item.setAttribute("aria-current", String(index === active));
    item.classList.toggle("back", index === active && back);
    item.style.setProperty("--tone", garments[index].colours[choices[index].colour].filter || "brightness(1)");
  });
  queuePaint();
}

function move(to) {
  position = clamp(to);
  const nearest = Math.round(position);
  if (nearest !== active) {
    active = nearest;
    back = false;
    render();
  }
  queuePaint();
}

let pendingInspection = null;
function interrupt() {
  pendingInspection = null;
  cancelAnimationFrame(animation);
  clearTimeout(wheelTimer);
}

function onRest() {
  // Publish the terminal position only once its pivot and scale are committed.
  cancelAnimationFrame(frame);
  paint();
  stage.dataset.motion = "rest";
  if (pendingInspection === active) {
    pendingInspection = null;
    focused = true;
    render();
    rotate.focus({preventScroll:true});
  }
  const name = garments[active].name;
  const status = byId("rack-status");
  const announcement = `${name}, garment ${active + 1} of ${garments.length}`;
  if (status.textContent !== announcement) status.textContent = announcement;
}

function settle(to, instant = false, speed = 0) {
  interrupt();
  const start = position;
  const target = clamp(Math.round(to));
  if (instant || reduced.matches || Math.abs(start - target) < .001) {
    move(target);
    onRest();
    return;
  }
  const time = performance.now();
  const duration = Math.min(620, 265 + Math.abs(target-start)*113);
  const tangent = Math.min(2.8,Math.max(0, speed * duration / (target-start)));
  stage.dataset.motion = "settling";
  function tick(now) {
    const t = Math.max(0,Math.min(1, (now - time) / duration));
    move(start + (target-start)*(t*t*(3-2*t) + tangent*t*(1-t)**2));
    if (t < 1) animation = requestAnimationFrame(tick);
    else onRest();
  }
  animation = requestAnimationFrame(tick);
}

function inspect(index) {
  if (index !== active && Math.abs(position-index) > .001 && !reduced.matches) {
    settle(index);
    pendingInspection = index;
    return;
  }
  settle(index, true);
  focused = true;
  render();
  rotate.focus({preventScroll:true});
}

items.forEach((item, index) => item.onclick = () => inspect(index));
previous.onclick = () => settle(active - 1);
next.onclick = () => settle(active + 1);
byId("details").onclick = event => {
  settle(active, true);
  openPiece(garments[active],event.currentTarget,choices[active],render);
};
view.onclick = () => inspect(active);
rotate.onclick = () => { back = !back; render(); };
backToRack.onclick = () => {
  focused = back = false;
  render();
  items[active].focus({preventScroll:true});
};

stage.addEventListener("keydown", event => {
  if (event.key === "Escape" && pendingInspection !== null) {
    settle(active);
    items[active].focus({preventScroll:true});
    return;
  }
  if (event.key === "Escape" && focused) {
    event.preventDefault();
    event.stopPropagation();
    backToRack.click();
    return;
  }
  if (!event.target.closest(".rack-rail-zone, .rack-nav")) return;
  const index = {ArrowLeft:active - 1, ArrowRight:active + 1, Home:0, End:garments.length - 1}[event.key];
  if (index === undefined) return;
  event.preventDefault();
  settle(index, true);
  items[active].focus({preventScroll:true});
});

stage.addEventListener("click", event => {
  if (suppressClick && event.detail && !event.target.closest(".rack-details,.rack-toolbar")) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

stage.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || gesture) return;
  suppressClick = false;
  if (event.target.closest(".rack-details,.rack-toolbar")) return;
  interrupt();
  gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, start:position,
    time:event.timeStamp, speed:0, axis:null};
  if (event.isTrusted) event.target.setPointerCapture(event.pointerId);
});

stage.addEventListener("pointermove", event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.axis) {
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 5) return;
    gesture.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    suppressClick = true;
  }
  if (gesture.axis !== "x") return;
  stage.dataset.motion = "drag";
  stage.classList.add("dragging");
  if (focused) { focused = back = false; render(); }
  const nextPosition = clamp(gesture.start - dx / pitch);
  const elapsed = Math.max(5, event.timeStamp - gesture.time);
  const speed = (nextPosition - position) / elapsed;
  gesture.speed = gesture.speed * .25 + speed * .75;
  gesture.time = event.timeStamp;
  move(nextPosition);
});

function endGesture(event) {
  if (!gesture || (event.pointerId !== undefined && gesture.id !== event.pointerId)) return;
  const speed = event.type === "pointerup" && gesture.axis === "x" &&
    event.timeStamp - gesture.time < 95 ? gesture.speed : 0;
  if (event.type !== "pointerup") suppressClick = true;
  gesture = null;
  stage.classList.remove("dragging");
  settle(position + (reduced.matches ? 0 : Math.max(-2, Math.min(2, speed * 145))), false, speed);
}
for (const type of ["pointerup","pointercancel","lostpointercapture"]) stage.addEventListener(type,endGesture);
window.addEventListener("blur", endGesture);

stage.addEventListener("wheel", event => {
  if (gesture || event.ctrlKey) return;
  if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
  const target = clamp(position + event.deltaX * units / pitch);
  if (target === position) return;
  event.preventDefault();
  interrupt();
  if (focused) { focused = back = false; render(); }
  stage.dataset.motion = "wheel";
  move(target);
  wheelTimer = setTimeout(() => settle(position), 125);
}, {passive:false});

new ResizeObserver(() => {
  width = railZone.clientWidth;
  height = railZone.clientHeight;
  if (width) suspend();
  pitch = Math.min(245, Math.max(70, width * .235));
  // ResizeObserver runs before paint. Commit the tube and hooks in that same frame.
  cancelAnimationFrame(frame);
  paint();
}).observe(railZone);
stage.dataset.motion = "rest";
render();

