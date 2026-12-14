import { openPiece } from "./collection.js?v=wa27";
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
let swing = 0;
const clamp = n => Math.min(garments.length - 1, Math.max(0, n));
const reduced = matchMedia("(prefers-reduced-motion:reduce)");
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
  button.append(turn);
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

// A single parabola drives the suspended tube, cable collars and hook contacts.
let rise, crown;
// Progress controls physical separation, including interrupted pulls.
let pull = 0, lastFrame = 0;
const railY = x => crown + rise * (2 * x / width - 1) ** 2;
function suspend() {
  crown = Math.max(48, height * .145);
  rise = Math.min(height * .155, width * .118);
  byId("arc").setAttribute("d", `M0 ${crown+rise} Q${width/2} ${crown-rise} ${width} ${crown+rise}`);
  const rim = crown + rise;
  byId("return-arc").setAttribute("d", `M0 ${rim} Q${width/2} ${rim + rise*1.25} ${width} ${rim}`);
  rail.querySelector(".cables").innerHTML = [.105,.895].map(f => {
    const x = width*f, y = railY(x);
    return `<path d="M${x} 0V${y}" stroke="#57433b" stroke-width="3"/>
      <path d="M${x-.6} 0V${y}" stroke="#fff1d4" stroke-width="1"/>
      <rect x="${x-4}" y="${y-15}" width="8" height="14" rx="2" fill="url(#alloy)"/>
      <rect x="${x-6}" y="${y-8}" width="12" height="5" rx="2" fill="url(#alloy)"/>`;
  }).join("");
}

function paint() {
  frame = 0;
  if (!width || !height) return;
  const now = performance.now();
  const target = focused ? 1 : 0;
  const dt = Math.min(48, now - lastFrame || 16);
  lastFrame = now;
  pull += (target - pull) * (1 - Math.exp(-dt / 95));
  if (reduced.matches || Math.abs(target - pull) < .003) pull = target;
  else queuePaint();
  stage.style.setProperty("--pull", pull.toFixed(3));
  const room = Math.min(width * .99, height - crown - 6);
  items.forEach((item,index) => {
    const delta = index - position;
    const depth = Math.abs(delta);
    const piece = garments[index];
    const opening = Math.tanh(delta * 1.45);
    const x = width/2 + room * (delta * .205 + opening * .19) + opening * pull * width * .30;
    const y = railY(x) - 6;
    const [hookX,hookTop,hem] = garmentGeometry[piece.id][back && index === active ? 1 : 0];
    const ratio = piece.id === "pleat" ? .94 : piece.id === "field" ? .79 : .845;
    const retreat = Math.abs(opening);
    const drop = Math.min(height - y - 12, room * (ratio + pull * .195) /
      (1 + depth * .11 + retreat * (.11 + pull * .55)));
    const length = Math.max(1, drop * 512 / (hem - hookTop));
    item.style.setProperty("--shade", (retreat * pull * .36).toFixed(3));
    item.style.setProperty("--shadow-x", (opening * 8 + 4) + "px");
    item.style.transformOrigin = `${hookX / 512 * 100}% ${hookTop / 512 * 100}%`;
    item.style.setProperty("--x", (x - length * hookX / 512) + "px");
    item.style.setProperty("--y", (y - length * hookTop / 512) + "px");
    item.style.setProperty("--size", length + "px");
    item.style.setProperty("--angle", (-50 * opening) + "deg");
    item.style.setProperty("--swing", (reduced.matches ? 0 : swing / (1 + depth * .5)) + "deg");
    item.style.setProperty("--light", Math.max(.63, 1 - retreat * .12 - depth * .04 - pull * retreat * .18));
    item.style.setProperty("--order", 100 - Math.round(depth * 12));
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

function interrupt() {
  cancelAnimationFrame(animation);
  clearTimeout(wheelTimer);
  swing = 0;
}

function onRest() {
  stage.dataset.motion = "rest";
  const name = garments[active].name;
  const status = byId("rack-status");
  const announcement = `${name}, garment ${active + 1} of ${garments.length}`;
  if (status.textContent !== announcement) status.textContent = announcement;
}

function settle(to, instant = false) {
  const releaseSwing = swing || Math.sign(to-position)*1.4;
  interrupt();
  const start = position;
  const target = clamp(Math.round(to));
  if (instant || reduced.matches || Math.abs(start - target) < .001) {
    move(target);
    onRest();
    return;
  }
  const time = performance.now();
  const duration = Math.min(560, 220 + Math.abs(target - start) * 110);
  stage.dataset.motion = "settling";
  function tick(now) {
    const t = Math.min(1, (now - time) / duration);
    swing = releaseSwing * Math.cos(t * 7) * (1 - t) ** 2;
    move(target + (start - target) * (1 - t) ** 3);
    if (t < 1) animation = requestAnimationFrame(tick);
    else onRest();
  }
  animation = requestAnimationFrame(tick);
}

function inspect(index) {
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
  if (suppressClick && event.detail) {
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
  swing = Math.max(-2, Math.min(2, gesture.speed * 90));
  move(nextPosition);
});

function endGesture(event) {
  if (!gesture || (event.pointerId !== undefined && gesture.id !== event.pointerId)) return;
  const speed = event.type === "pointerup" && gesture.axis === "x" &&
    event.timeStamp - gesture.time < 95 ? gesture.speed : 0;
  if (event.type !== "pointerup") suppressClick = true;
  gesture = null;
  stage.classList.remove("dragging");
  settle(position + (reduced.matches ? 0 : Math.max(-2, Math.min(2, speed * 145))));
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
