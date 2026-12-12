// Catalogue and commerce are intentionally absent. IDs are local to this prototype.
export const garments = [
  {
    id: "polo",
    price: 4900,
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
    price: 6200,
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
    price: 5900,
    name: "The After Hours Crew",
    description: "A boxy crewneck with a dropped shoulder and ribbed hems.",
    colours: [
      {name:"Charcoal", swatch:"#29272b"},
      {name:"Plum", swatch:"#583849", filter:"sepia(.35) hue-rotate(287deg) saturate(1.45)"},
    ],
    sizes: ["S", "M", "L", "XL"],
  },
  {
    id:"field", price:6800, name:"The Field Overshirt", description:"Twin patch pockets in a softly structured olive twill.",
    colours:[{name:"Olive",swatch:"#52533c"},{name:"Graphite",swatch:"#39393a",filter:"grayscale(1)"}],
    sizes:["S","M","L"],
  },
  {
    id:"pleat", price:6400, name:"The Pleat Trouser", description:"A full-length silhouette with deep front pleats.",
    colours:[{name:"Cocoa",swatch:"#543f33"},{name:"Slate",swatch:"#514e50",filter:"grayscale(.95)"}],
    sizes:["S","M","L","XL"],
  },
  {
    id:"tee", price:3900, name:"The Day Tee", description:"An ivory jersey study with a broad sleeve and boxy hem.",
    colours:[{name:"Ivory",swatch:"#ede2cd"},{name:"Stone",swatch:"#c4b7a5",filter:"brightness(.82)"}],
    sizes:["M","L","XL"],
  },
];
