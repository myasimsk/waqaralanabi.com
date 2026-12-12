// Catalogue and commerce are intentionally absent. IDs are local to this prototype.
const garments = [
  {
    id: "polo",
    name: "The Club Polo",
    description: "A structured collar and a clean, relaxed silhouette.",
    colours: [
      {name:"Burgundy", swatch:"#741f2b"},
      {name:"Charcoal", swatch:"#29272b", filter:"grayscale(1) brightness(.72)"},
    ],
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id: "shirt",
    name: "The Studio Shirt",
    description: "A roomy button-through shape with a soft shoulder.",
    colours: [
      {name:"Cream", swatch:"#f1e6d2"},
      {name:"Sand", swatch:"#b49a7e", filter:"sepia(.46) brightness(.82)"},
    ],
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id: "sweatshirt",
    name: "The After Hours Crew",
    description: "A boxy crewneck with a dropped shoulder and ribbed hems.",
    colours: [
      {name:"Charcoal", swatch:"#29272b"},
      {name:"Plum", swatch:"#583849", filter:"sepia(.35) hue-rotate(287deg) saturate(1.45)"},
    ],
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id:"field", name:"The Field Overshirt", description:"Twin patch pockets in a softly structured olive twill.",
    colours:[{name:"Olive",swatch:"#52533c"},{name:"Graphite",swatch:"#39393a",filter:"grayscale(1)"}],
    sizes:["S","M","L"],
  },
  {
    id:"pleat", name:"The Pleat Trouser", description:"A full-length silhouette with deep front pleats.",
    colours:[{name:"Cocoa",swatch:"#543f33"},{name:"Slate",swatch:"#514e50",filter:"grayscale(.95)"}],
    sizes:["S","M","L","XL"],
  },
  {
    id:"tee", name:"The Day Tee", description:"An ivory jersey study with a broad sleeve and boxy hem.",
    colours:[{name:"Ivory",swatch:"#ede2cd"},{name:"Stone",swatch:"#c4b7a5",filter:"brightness(.82)"}],
    sizes:["M","L","XL"],
  },
];
const byId = id => document.getElementById(id);
const stage = byId("stage");
const previous = byId("previous");
const next = byId("next");
const view = byId("view");
const rotate = byId("rotate");
const backToRack = byId("return");
const theme = byId("theme");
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
    image.src = `./media/${piece.id}-${face}.webp`;
    image.alt = "";
    image.draggable = false;
    image.decoding = "async";
    side.append(image);
    turn.append(side);
  }
  button.append(turn);
  byId("garments").append(button);
  return button;
});

function paint() {
  frame = 0;
  const narrow = width < 650;
  const center = width * (narrow ? .50 : .53);
  const hook = height * (narrow ? .25 : .19);
  const size = Math.min(width * (narrow ? 1.02 : .55), height * (narrow ? .72 : .82));
  stage.querySelector(".rail").style.top = (hook + (center + width * .05) * Math.tan(Math.PI/20) - 4) + "px";
  stage.style.setProperty("--parallax", reduced.matches ? "0px" : (position - 2.5) * 2 + "px");
  items.forEach((item,index) => {
    const delta = index - position;
    const depth = Math.abs(delta);
    const x = center + delta * pitch;
    const length = size * (1 + (focused && index === active ? .09 : 0)) / (1 + depth * .22);
    const y = hook - (x - center) * Math.tan(Math.PI/20);
    item.style.setProperty("--x", (x - length / 2) + "px");
    item.style.setProperty("--y", (y - length * .018) + "px");
    item.style.setProperty("--size", length + "px");
    item.style.setProperty("--angle", (Math.tanh(delta) * -46) + "deg");
    item.style.setProperty("--swing", (reduced.matches ? 0 : swing) + "deg");
    item.style.setProperty("--light", Math.max(.70, 1 - depth * .09));
    item.style.setProperty("--order", 100 - Math.round(depth * 12));
  });
}

function queuePaint() {
  if (!frame) frame = requestAnimationFrame(paint);
}

function arrangeOptions(container, options, selected, update, swatches = false) {
  if (container.childElementCount !== options.length) container.replaceChildren();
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
  stage.classList.toggle("inspecting", focused);
  byId("colour-name").textContent = colour.name;
  view.hidden = focused;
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

function settle(to, instant = false) {
  interrupt();
  const start = position;
  const target = clamp(Math.round(to));
  if (instant || reduced.matches || Math.abs(start - target) < .001) {
    move(target);
    stage.dataset.motion = "rest";
    return;
  }
  const time = performance.now();
  const duration = Math.min(560, 220 + Math.abs(target - start) * 110);
  stage.dataset.motion = "settling";
  function tick(now) {
    const t = Math.min(1, (now - time) / duration);
    move(target + (start - target) * (1 - t) ** 3);
    if (t < 1) animation = requestAnimationFrame(tick);
    else stage.dataset.motion = "rest";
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
view.onclick = () => inspect(active);
rotate.onclick = () => { back = !back; render(); };
backToRack.onclick = () => {
  focused = back = false;
  render();
  items[active].focus({preventScroll:true});
};

document.querySelector("main").addEventListener("keydown", event => {
  if (event.key === "Escape" && focused) {
    event.preventDefault();
    backToRack.click();
    return;
  }
  if (!event.target.closest(".stage, .rack-nav")) return;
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
  interrupt();
  suppressClick = false;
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
  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  if (!horizontal && matchMedia("(pointer:coarse)").matches) return;
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
  const target = clamp(position + (horizontal ? event.deltaX : event.deltaY) * units / pitch);
  if (target === position) return;
  event.preventDefault();
  interrupt();
  if (focused) { focused = back = false; render(); }
  stage.dataset.motion = "wheel";
  move(target);
  wheelTimer = setTimeout(() => settle(position), 125);
}, {passive:false});

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", String(dark));
  theme.textContent = dark ? "Light mode" : "Dark mode";
}
let savedTheme;
try { savedTheme = localStorage.getItem("wa-rack-theme"); } catch {}
setTheme(savedTheme ? savedTheme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches);
theme.onclick = () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  setTheme(dark);
  try { localStorage.setItem("wa-rack-theme", dark ? "dark" : "light"); } catch {}
};
new ResizeObserver(() => {
  width = stage.clientWidth;
  height = stage.clientHeight;
  pitch = Math.min(245, Math.max(70, width * .235));
  queuePaint();
}).observe(stage);
stage.dataset.motion = "rest";
render();
