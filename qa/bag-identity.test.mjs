import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source=readFileSync(new URL("../script.js",import.meta.url),"utf8");
const reconcile=runInNewContext(source.slice(source.indexOf("function reconcileBag("),source.indexOf("function saveBag("))+";reconcileBag");
const variants=[{colour:"Black",size:"M",available:true}];
const current={id:"current",name:"Polo",variants};
const another={...current,id:"another"};
const bag=id=>[{id,color:"Black",size:"M",qty:2}];

test("refresh preserves product identity even when two published names match",()=>{
 assert.equal(reconcile(bag("current"),[current],[another,current])[0].id,"current");
 assert.equal(reconcile(bag("current"),[current],[another]).length,0);
});
test("legacy numeric items migrate only when the published name is unambiguous",()=>{
 const previous=[{id:1,name:"Polo"}];
 assert.equal(reconcile(bag(1),previous,[current])[0].qty,2);
 assert.equal(reconcile(bag(1),previous,[another,current]).length,0);
});
