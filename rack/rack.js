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
let active = 0;
let focused = false;
let back = false;
let gesture = null;
let ignoreClickUntil = 0;
let wheelAt = 0;
let dragOffset = 0;
let frame = 0;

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
  const width = stage.clientWidth;
  const narrow = matchMedia("(max-width:850px)").matches;
  const spacing = width * (narrow ? .31 : .205);
  const center = width * (narrow ? .13 : .27);
  const hookOffset = stage.clientHeight * .01 + width * .004 + 5;
  items.forEach((item, index) => {
    const delta = index - active;
    const offset = delta + dragOffset / spacing;
    const depth = Math.abs(offset);
    const x = center + offset * spacing;
    const y = -x * (narrow ? .23 : .194) - hookOffset + (focused && !delta ? 24 : 0);
    const size = focused && !delta ? 1.13 : Math.max(.51, 1 - depth * .22);
    item.style.setProperty("--x", `${x}px`);
    item.style.setProperty("--y", `${y}px`);
    item.style.setProperty("--scale", size);
    item.style.setProperty("--layer", 10 - Math.round(depth * 3));
    item.style.setProperty("--opacity", focused && delta ? .28 : Math.max(.48, 1 - depth * .18));
    item.style.setProperty("--tilt", `${focused ? 0 : Math.max(-7, Math.min(7, offset * 5))}deg`);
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
  byId("piece-name").textContent = piece.name;
  byId("piece-title").textContent = piece.name;
  byId("piece-description").textContent = piece.description;
  byId("piece-controls").hidden = !focused;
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

function select(index, inspect = false) {
  const old = active;
  active = Math.max(0, Math.min(garments.length - 1, index));
  if (old !== active || inspect !== focused) back = false;
  focused = inspect;
  render();
}

function step(direction) {
  select(active + direction, focused);
}

function inspect() {
  select(active, true);
  rotate.focus({preventScroll:true});
}

items.forEach((item, index) => {
  item.onclick = () => {
    if (performance.now() < ignoreClickUntil) return;
    select(index, true);
    rotate.focus({preventScroll:true});
  };
});
previous.onclick = () => step(-1);
next.onclick = () => step(1);
view.onclick = inspect;
rotate.onclick = () => { back = !back; render(); };
backToRack.onclick = () => { select(active); items[active].focus({preventScroll:true}); };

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
  select(index, focused);
  items[active].focus({preventScroll:true});
});

stage.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  gesture = {x:event.clientX, y:event.clientY, id:event.pointerId, dragging:false};
});
stage.addEventListener("pointermove", event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.dragging && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 9) {
    gesture = null;
    return;
  }
  if (Math.abs(dx) > 9 && !gesture.dragging) {
    gesture.dragging = true;
    if (event.isTrusted) stage.setPointerCapture(event.pointerId);
    stage.classList.add("dragging");
  }
  if (gesture.dragging) {
    dragOffset = Math.max(-stage.clientWidth * .34, Math.min(stage.clientWidth * .34, dx));
    queuePaint();
  }
});
function endDrag(event) {
  if (gesture?.id !== event.pointerId) return;
  if (gesture.dragging) {
    ignoreClickUntil = performance.now() + 300;
    const distance = event.clientX - gesture.x;
    dragOffset = 0;
    stage.classList.remove("dragging");
    if (event.type === "pointerup" && Math.abs(distance) > 35) step(distance < 0 ? 1 : -1);
    else queuePaint();
  }
  gesture = null;
}
stage.addEventListener("pointerup", endDrag);
stage.addEventListener("pointercancel", endDrag);
stage.addEventListener("lostpointercapture", endDrag);
stage.addEventListener("pointerleave", event => { if (!gesture?.dragging) endDrag(event); });
stage.addEventListener("wheel", event => {
  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const delta = horizontal ? event.deltaX : event.deltaY;
  if (Math.abs(delta) < 5 || event.ctrlKey) return;
  const direction = Math.sign(delta);
  if ((direction < 0 && active === 0) || (direction > 0 && active === garments.length - 1)) return;
  event.preventDefault();
  if (performance.now() - wheelAt < 260) return;
  wheelAt = performance.now();
  step(direction);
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
new ResizeObserver(queuePaint).observe(stage);
render();
