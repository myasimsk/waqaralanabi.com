// Curated preview slots. Hook x/y and hook-to-hem length in a 512-unit square.
// Uploaded media IDs can replace a complete pair without guessing from list order.
const sampleModel=()=>import('./mesh.js');
export const pieces=[
 {slug:'polo',name:'Signature Polo Shirt',description:'A structured collar and a clean, relaxed silhouette.',
  photo:'polo',anchor:[260,11,471],reverse:[260,9,471],colour:'Burgundy',model:sampleModel},
 {slug:'pleated-trousers',name:'Relaxed Pleated Trousers',description:'Soft pleats, a relaxed leg and a full-length drape.',
  photo:'pleat',anchor:[255,8,490],colour:'Brown',model:sampleModel}
];
const previewFilters={
 Black:'grayscale(1) brightness(.52)',Charcoal:'grayscale(1)',White:'grayscale(1) brightness(2.5) contrast(.48) brightness(1.6)',
 Beige:'sepia(.8) brightness(1.98) contrast(.74)'
};
export function media(piece,product,colour,variant){
 const data=product?.specifications?.rack;
 const mapping=data?.variants?.[variant?.id]??data?.colours?.[colour];
 const view=key=>{
  const entry=mapping?.[key],a=entry?.anchor;
  const image=entry && product.uploadedImages.find(p=>p.url.endsWith('/'+encodeURIComponent(entry.photoId))&&
    (!p.colour||p.colour===colour)&&(!p.variantId||p.variantId===variant?.id));
  if(!image||!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)||
    a[0]<0||a[0]>512||a[1]<0||a[2]<100||a[1]+a[2]>512)return null;
  return {src:image.url,anchor:a};
 };
 const front=view('front'),back=view('back');
 if(front&&back)return {front,back,filter:'none',other:['side','leftThreeQuarter','rightThreeQuarter','fabric'].map(view).filter(Boolean)};
 const src=face=>'/rack/media/'+piece.photo+'-'+face+'.webp';
 return {front:{src:src('front'),anchor:piece.anchor},back:{src:src('back'),anchor:piece.reverse||piece.anchor},
  filter:previewFilters[colour]||'none',model:piece.model,sample:true};
}
