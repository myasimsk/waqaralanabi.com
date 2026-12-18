import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

export async function pack(app,cookies,number){
  const call=(url,payload)=>app.inject({url,cookies,method:payload?"POST":"GET",remoteAddress:"192.0.2.212",payload});
  const detail=await call("/admin/orders/"+number);
  assert.equal(detail.statusCode,200);
  const lines=detail.json().items.map(({id,quantity})=>({id,quantity}));
  for(const action of ["pick","pack"]){
    const result=await call("/admin/warehouse",{id:randomUUID(),number,action,lines,note:"Synthetic verification"});
    assert.equal(result.statusCode,200,result.body);
  }
}
