// Read-only verification. No signed-in session, test orders, admin changes or service restarts.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {setTimeout as sleep} from "node:timers/promises";

const origin="https://waqar-al-anabi-preview.pages.dev";
const root=new URL("../",import.meta.url);
const git=(...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
const hash=b=>createHash("sha256").update(b).digest("hex");
const head=git("rev-parse","HEAD");
assert.equal(git("branch","--show-current"),"storefront-preview","Use the preview branch.");
assert.equal(git("status","--porcelain","--untracked-files=no"),"","Commit tracked changes before comparing revisions.");

async function get(path,expected=200){
  const response=await fetch(origin+path,{redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(60000)});
  assert.equal(response.status,expected,path+" returned HTTP "+response.status);
  return response;
}
async function readiness(){
  for(let n=0;n<3;n++){
    try{return await get("/api/ready");}
    catch(error){
      if(n===2||error.actual&&!([502,503,504].includes(error.actual)))throw error;
      console.warn("Preview unavailable. Retrying readiness without changing the service.");
      await sleep(12000);
    }
  }
}
const ready=await readiness();
assert.equal(ready.headers.get("x-wa-live-commerce"),"false","Stop. Live commerce must be off.");
const state=await ready.json();
assert.equal(state.status,"ready");
assert.equal(state.database,"connected");
const api=ready.headers.get("x-wa-api-revision");
assert.match(api||"",/^[0-9a-f]{40}$/);
assert.equal(ready.headers.get("x-wa-pages-revision"),head,"Pages is not serving this checkout.");
if(api!==head){
  // A documentation or test-only commit can legitimately lead manual Render deployment.
  // Every differing backend file must be an isolated regression test, never runtime inputs.
  const differences=git("diff","--name-only",api,head,"--","backend","render.yaml").split("\n").filter(Boolean);
  assert.deepEqual(differences.filter(path=>!path.startsWith("backend/tests/")),[],"Render runtime inputs differ from this checkout.");
}
assert.equal((await (await get("/api/checkout/config")).json()).previewOrdersEnabled,true);
console.log("Connected · simulated checkout only · Pages",head,"· API",api);
async function compare(path,file){
  const response=await get(path);
  const bytes=await readFile(new URL(file,root));
  assert.equal(hash(await response.bytes()),hash(bytes),file+" differs from the preview");
  return bytes.toString("utf8");
}
const [home,admin]=await Promise.all([compare("/?store=pk","index.html"),compare("/admin","admin.html")]);
const assets=new Set(Array.from((home+"\n"+admin).matchAll(/(?:src|href)="((?:script|account|admin|warehouse)\.(?:css|js)\?v=[\w.-]+)"/g),m=>m[1]));
assert.ok(assets.size>=6,"Review asset version tags");
await Promise.all([...assets].map(path=>compare("/"+path,path.split("?")[0])));
const protectedPaths=["admin/operations","admin/operations/finance","admin/operations/insights","admin/marketing","admin/customers","admin/finance","admin/warehouse","admin/newsletter","account/preferences"];
await Promise.all(protectedPaths.map(async path=>{
  const response=await get("/api/"+path,401);
  assert.match(response.headers.get("cache-control")||"",/no-store/,path+" must not be cached");
  await response.body?.cancel();
}));
console.log("Verified both HTML entry points,",assets.size,"assets and",protectedPaths.length,"signed-out access checks.");
