import { garments } from "./demo-garments.js";

const byId = id => document.getElementById(id);
const price = new Intl.NumberFormat("en-PK");
const displayPrice = piece => "PKR " + price.format(piece.price);
const samples = garments.filter(piece => ["polo","shirt","pleat"].includes(piece.id));
const audience = piece => piece.id === "shirt" ? "Unisex" : "Menswear";
const tabs = [...document.querySelectorAll(".rack-tabs button")];
const grid = byId("sample-grid");
const search = byId("sample-search");
const size = byId("sample-size");
const colour = byId("sample-colour");
const sort = byId("sample-sort");
const dialog = byId("sample-dialog");
const image = byId("sample-photo");
const zoom = byId("study-zoom");
const study = dialog.querySelector(".study-image");
function magnify(enabled) {
  zoom.setAttribute("aria-pressed",String(enabled));
  zoom.textContent = enabled ? "Zoom −" : "Zoom +";
  study.classList.toggle("magnified",enabled);
  study.scrollLeft = (study.scrollWidth-study.clientWidth)/2;
  study.scrollTop = (study.scrollHeight-study.clientHeight)/2;
}
zoom.onclick = () => magnify(!study.classList.contains("magnified"));
const flip = byId("sample-flip");
const optionColour = byId("sample-detail-colour");
const optionSize = byId("sample-detail-size");
let category = "All";
let selected;
let back = false;
let opener;

const sizes = ["S","M","L","XL"].filter(label => samples.some(piece => piece.sizes.includes(label)));
size.append(...sizes.map(label => new Option(label)));
colour.append(...[...new Set(samples.flatMap(piece => piece.colours.map(option => option.name)))].sort()
  .map(label => new Option(label)));

function displayFace() {
  const option = selected.colours[optionColour.selectedIndex];
  image.src = "./media/" + selected.id + (back ? "-back.webp" : "-front.webp");
  image.alt = option.name + " " + selected.name + (back ? ", back view" : ", front view");
  image.style.filter = option.filter || "none";
  byId("study-view").textContent = back ? "02 / Back" : "01 / Front";
  flip.textContent = back ? "Show front" : "Show back";
}

// The detail and the hero share a selection only when opened from the rail.
export function openPiece(piece, trigger, selection, update) {
  selected = piece;
  opener = trigger;
  back = false;
  byId("sample-title").textContent = piece.name;
  byId("sample-description").textContent = piece.description;
  byId("sample-price").textContent = displayPrice(piece);
  optionColour.replaceChildren(...piece.colours.map(option => new Option(option.name)));
  optionSize.replaceChildren(...sizes.filter(label => piece.sizes.includes(label)).map(label => new Option(label)));
  optionColour.selectedIndex = selection?.colour ?? 0;
  optionSize.value = selection?.size ?? piece.sizes[0];
  const controls = byId("direct-options");
  controls.replaceChildren();
  for (const select of [optionColour, optionSize]) {
    const group = document.createElement("div");
    const isColour = select === optionColour;
    group.setAttribute("role","group");
    group.setAttribute("aria-label",isColour ? "Colour" : "Size");
    for (const option of select.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = option.text;
      if (isColour) button.style.setProperty("--sample-tone",piece.colours[option.index].swatch);
      button.setAttribute("aria-pressed",String(option.selected));
      button.onclick = () => {
        select.value = option.value;
        for (const child of group.children) child.setAttribute("aria-pressed",String(child === button));
        if (selection) {
          selection.colour = optionColour.selectedIndex;
          selection.size = optionSize.value;
          update();
        }
        displayFace();
      };
      group.append(button);
    }
    controls.append(group);
  }
  displayFace();
  dialog.showModal();
  magnify(false);
  dialog.scrollTop = 0;
  dialog.querySelector("details").open = false;
  dialog.querySelector(".rack-dialog-close").focus();
}

function card(piece,index,entries) {
  const count = entries.length;
  const article = document.createElement("article");
  article.className = "rack-editorial-product";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "rack-editorial-photo";
  trigger.setAttribute("aria-label", "Explore sample " + piece.name);
  const photo = document.createElement("img");
  photo.src = "./media/" + piece.id + "-front.webp";
  photo.alt = "";
  photo.width = photo.height = 512;
  photo.loading = "lazy";
  photo.decoding = "async";
  trigger.append(photo);
  if (index === count-1 && count % 2 && count > 1) {
    const reverse = photo.cloneNode();
    reverse.src = "./media/" + piece.id + "-back.webp";
    reverse.className = "reverse-study";
    trigger.append(reverse);
    trigger.setAttribute("aria-description","Front and back views");
  }
  trigger.onclick = () => openPiece(piece, trigger);
  const metadata = document.createElement("div");
  metadata.className = "rack-editorial-meta";
  const name = document.createElement("h3");
  name.textContent = piece.name;
  const amount = document.createElement("span");
  amount.textContent = displayPrice(piece);
  metadata.append(name, amount);
  const colourRow = document.createElement("p");
  colourRow.className = "rack-card-colours";
  for (const option of piece.colours) {
    const dot = document.createElement("span");
    dot.title = option.name;
    dot.style.setProperty("--swatch", option.swatch);
    colourRow.append(dot);
  }
  colourRow.append(" " + piece.colours.length + " colours");
  article.append(trigger, metadata, colourRow);
  return article;
}

function renderCollection() {
  const term = search.value.trim().toLowerCase();
  const visible = samples.filter(piece => (category === "All" || audience(piece) === category) &&
    (!term || piece.name.toLowerCase().includes(term)) &&
    (!size.value || piece.sizes.includes(size.value)) &&
    (!colour.value || piece.colours.some(option => option.name === colour.value)));
  if (sort.value === "low") visible.sort((a,b) => a.price - b.price);
  if (sort.value === "high") visible.sort((a,b) => b.price - a.price);
  if (sort.value === "name") visible.sort((a,b) => a.name.localeCompare(b.name));
  grid.replaceChildren(...visible.map(card));
  byId("sample-results").textContent = visible.length
    ? visible.length + (visible.length === 1 ? " sample piece" : " sample pieces")
    : "No samples match these filters.";
  const filters = [search.value.trim(),size.value,colour.value,
    sort.value !== "featured" && sort.selectedOptions[0].text].filter(Boolean);
  const summary = document.querySelector(".rack-filter-panel summary");
  summary.dataset.active = filters.join(" · ");
  summary.title = filters.join(" · ");
  byId("sample-reset").hidden = category === "All" && filters.length === 0;
}

function setCategory(value) {
  category = value;
  tabs.forEach(tab => tab.setAttribute("aria-pressed", String(tab.dataset.category === value)));
  renderCollection();
}

tabs.forEach(tab => tab.onclick = () => setCategory(tab.dataset.category));
search.oninput = renderCollection;
for (const select of [size,colour,sort]) select.onchange = renderCollection;
byId("sample-reset").onclick = () => {
  search.value = size.value = colour.value = "";
  sort.value = "featured";
  tabs[0].focus();
  setCategory("All");
};
optionColour.onchange = displayFace;
flip.onclick = () => { back = !back; displayFace(); };
dialog.addEventListener("close", () => opener?.focus({preventScroll:true}));
renderCollection();
