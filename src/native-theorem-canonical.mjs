// Canonical weighted incidence forests. Integer columns and inequality
// rows are differently colored vertices; nonzero coefficients label edges.
// A tree has a canonical center and a rooted, sorted subtree encoding.
// Bounds deliberately do not participate in this retrieval identity.
// A matched key supplies a direct transport, never a proof of sufficiency.
import {createHash} from "node:crypto";
import {sparseTheoremRow} from "./native-theorem-pattern.mjs";
const schema="gs-code/theorem-canonical-tree-v1";
const cmp=(a,b)=>a<b?-1:a>b?1:0;

function canonicalTree(vertices,tick){
  const degree=new Map(vertices.map(v=>[v,v.edges.length]));
  let layer=vertices.filter(v=>v.edges.length<=1),remaining=vertices.length;
  while(remaining>2){
    remaining-=layer.length;
    const next=[];
    for(const v of layer){
      tick();
      degree.set(v,0);
      for(const [other] of v.edges){
        const d=degree.get(other)-1;degree.set(other,d);
        if(d===1)next.push(other);
      }
    }
    layer=next;
    if(!layer.length)return;
  }
  // The two centers of a bipartite tree have different colors.
  const root=layer.find(v=>v.kind==="r")??layer[0];
  if(!root)return;
  const order=[root],parents=new Map([[root,null]]),children=new Map();
  for(let i=0;i<order.length;i++){
    const v=order[i],out=[];
    for(const [other,label] of v.edges){
      tick();
      if(other===parents.get(v))continue;
      if(parents.has(other))throw new Error("Non-tree incidence component");
      parents.set(other,v);order.push(other);out.push({vertex:other,label});
    }
    children.set(v,out);
  }
  const codes=new Map();
  for(let i=order.length-1;i>=0;i--){
    const v=order[i],out=children.get(v);
    for(const edge of out)edge.code=edge.label+":"+codes.get(edge.vertex);
    out.sort((a,b)=>cmp(a.code,b.code));
    const length=3+out.reduce((n,e)=>n+e.code.length+1,0);
    tick(1+Math.ceil(length/64));
    if(length>65536)throw new Error("Canonical theorem tree too large");
    codes.set(v,v.kind+"("+out.map(e=>e.code).join(",")+")");
  }
  const rows=[],columns=[],stack=[root];
  while(stack.length){
    tick();
    const v=stack.pop();
    (v.kind==="r"?rows:columns).push(v.id);
    const out=children.get(v);
    for(let i=out.length-1;i>=0;i--)stack.push(out[i].vertex);
  }
  const key=createHash("sha256").update(schema).update("\0").update(codes.get(root)).digest("hex");
  return {key,rows,columns};
}

// entries: [original row index, sparse coefficient pairs]. Independent
// components are kept separate, so unrelated rows do not perturb a key.
// Cyclic components fall back to the general incidence matcher.
export function canonicalNativeComponents(entries,tick){
  const rows=[],columns=new Map(),vertices=[];
  for(const [id,pairs] of entries){
    tick(1+pairs.length);
    const row={kind:"r",id,edges:[]};rows.push(row);vertices.push(row);
    for(const [column,label] of pairs){
      let v=columns.get(column);
      if(!v){v={kind:"v",id:column,edges:[]};columns.set(column,v);vertices.push(v);}
      row.edges.push([v,label]);v.edges.push([row,label]);
    }
    if(vertices.length>1024)throw new Error("Canonical theorem graph too large");
  }
  const seen=new Set(),result=[];
  for(const row of rows){
    if(seen.has(row))continue;
    const component=[row];seen.add(row);
    let edges=0;
    for(let i=0;i<component.length;i++){
      const v=component[i];tick(1+v.edges.length);edges+=v.edges.length;
      for(const [other] of v.edges)if(!seen.has(other)){seen.add(other);component.push(other);}
    }
    if(edges!==2*(component.length-1))continue;
    const canonical=canonicalTree(component,tick);
    if(canonical)result.push(canonical);
  }
  return result;
}
export function canonicalNativeCore(inputs,tick){
  try{
    const entries=inputs.map(([id,signature])=>[id,sparseTheoremRow(signature)]);
    const components=canonicalNativeComponents(entries,tick);
    if(components.length===1&&components[0].rows.length===inputs.length)return components[0];
  }catch{}
}
export function canonicalNativeBranch(best,tick){
  try{return canonicalNativeComponents([...best].map(([signature,id])=>[id,sparseTheoremRow(signature)]),tick);}
  catch{return [];}
}
// Canonical traversal supplies the map in linear time, including pivot
// columns. Metadata can be absent or malformed; the caller still uses
// the ordinary independent checker for the transported derivation.
export function canonicalNativeEmbedding(source,target,tick){
  if(source?.key!==target.key||!Array.isArray(source.rows)||!Array.isArray(source.columns)||
    source.rows.length!==target.rows.length||source.columns.length!==target.columns.length)return;
  tick(source.rows.length+source.columns.length+1);
  const inputs=new Map(),columns=new Map();
  for(let i=0;i<source.rows.length;i++){
    const id=source.rows[i];
    if(!Number.isSafeInteger(id)||id<0||inputs.has(id))return;
    inputs.set(id,target.rows[i]);
  }
  for(let i=0;i<source.columns.length;i++){
    const id=source.columns[i];
    if(!Number.isSafeInteger(id)||id<0||columns.has(id))return;
    columns.set(id,target.columns[i]);
  }
  return {inputs,columns};
}
