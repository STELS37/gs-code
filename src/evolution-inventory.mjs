// Canonical radix Merkle set. Persistent path copying keeps a published
// root stable while later records are added; unchanged nodes share hashes.
import {hashObject} from "./snapshot.mjs";
export const inventorySchema="gs-code/evolution-inventory-v1";
const width=64,leafSize=32,hex="0123456789abcdef";
const validId=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const validPrefix=x=>typeof x==="string"&&/^[0-9a-f]{0,64}$/.test(x);
const digest=(prefix,kind,data)=>hashObject([inventorySchema,prefix,kind,data]);
function leaf(prefix,ids){
  const keys=[...ids].sort();
  return {prefix,count:keys.length,hash:digest(prefix,"leaf",keys),ids:keys};
}
function branch(prefix,children){
  return {prefix,count:children.reduce((n,c)=>n+c.count,0),
    hash:digest(prefix,"branch",children.map(c=>[c.prefix,c.count,c.hash])),children};
}
const header=({prefix,count,hash})=>({prefix,count,hash});
function build(ids,prefix){
  if(ids.length<=leafSize)return {count:ids.length,ids:new Set(ids)};
  const groups=new Map();
  for(const id of ids){
    const k=id[prefix.length];
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(id);
  }
  return {count:ids.length,children:new Map([...groups].map(([k,keys])=>[k,build(keys,prefix+k)]))};
}
function insert(node,id,prefix){
  if(!node.children){
    if(node.ids.has(id))return node;
    return build([...node.ids,id],prefix);
  }
  const k=id[prefix.length],old=node.children.get(k),child=old?insert(old,id,prefix+k):build([id],prefix+k);
  if(old===child)return node;
  const children=new Map(node.children);children.set(k,child);
  return {count:node.count+1,children};
}
function describe(node,prefix){
  if(node.cached)return node.cached;
  if(!node.children)return node.cached=leaf(prefix,node.ids);
  const children=[];
  for(const k of hex){
    const child=node.children.get(k);
    if(child)children.push(header(describe(child,prefix+k)));
  }
  return node.cached=branch(prefix,children);
}
function locate(root,prefix){
  if(!validPrefix(prefix))throw new Error("Invalid evolution inventory prefix");
  let n=root,p="";
  for(const digit of prefix){
    if(!n.children)return leaf(prefix,[...n.ids].filter(id=>id.startsWith(prefix)));
    n=n.children.get(digit);p+=digit;
    if(!n)return leaf(prefix,[]);
  }
  return describe(n,p);
}
function contains(root,id){
  if(!validId(id))return false;
  let n=root,i=0;
  while(n.children){n=n.children.get(id[i++]);if(!n)return false;}
  return n.ids.has(id);
}
function snapshot(root){
  return Object.freeze({has:id=>contains(root,id),node:(prefix="")=>structuredClone(locate(root,prefix)),
    summary:(prefix="")=>header(locate(root,prefix)),size:root.count});
}
export function createEvolutionInventory(ids=[]){
  const keys=[...new Set(ids)];
  if(!keys.every(validId))throw new Error("Invalid evolution inventory identity");
  let root=build(keys,"");
  return Object.freeze({
    add(id){
      if(!validId(id))throw new Error("Invalid evolution inventory identity");
      const next=insert(root,id,"");
      if(next===root)return false;
      root=next;return true;
    },
    has:id=>contains(root,id),node:(prefix="")=>structuredClone(locate(root,prefix)),
    summary:(prefix="")=>header(locate(root,prefix)),
    snapshot:()=>snapshot(root),get size(){return root.count;}
  });
}
export function verifyInventorySummary(value,expected={}){
  const fail=()=>{throw new Error("Invalid evolution inventory summary");};
  if(!value||typeof value!=="object"||Array.isArray(value)||
     Object.keys(value).sort().join(",")!=="count,hash,prefix"||!validPrefix(value.prefix)||
     !validId(value.hash)||!Number.isSafeInteger(value.count)||value.count<0)fail();
  const {prefix,count,hash}=value;
  if(expected.prefix!==undefined&&prefix!==expected.prefix||
     expected.count!==undefined&&count!==expected.count||
     expected.hash!==undefined&&hash!==expected.hash)fail();
  return {prefix,count,hash};
}
// Each child commits to the prefix, count and hash. Only validated leaf
// identities are requested; a received descriptor cannot name arbitrary paths.
export function verifyInventoryNode(value,expected={}){
  const fail=()=>{throw new Error("Invalid evolution inventory node");};
  if(!value||typeof value!=="object")fail();
  const {prefix,count,hash}=verifyInventorySummary(header(value),expected);
  let actual;
  if(Array.isArray(value.ids)){
    if(Object.keys(value).sort().join(",")!=="count,hash,ids,prefix"||
       count!==value.ids.length||count>leafSize)fail();
    let previous="";
    for(const id of value.ids){
      if(!validId(id)||!id.startsWith(prefix)||id<=previous)fail();
      previous=id;
    }
    actual=leaf(prefix,value.ids);
  }else if(Array.isArray(value.children)){
    if(Object.keys(value).sort().join(",")!=="children,count,hash,prefix"||
       count<=leafSize||prefix.length>=width||value.children.length<1||value.children.length>16)fail();
    let previous="";
    for(const c of value.children){
      verifyInventorySummary(c);
      if(!c.prefix.startsWith(prefix)||c.prefix.length!==prefix.length+1||
        c.prefix<=previous||c.count<1)fail();
      previous=c.prefix;
    }
    actual=branch(prefix,value.children);
  }else fail();
  if(actual.hash!==hash||actual.count!==count)fail();
  return actual;
}
export function inventoryIdentity(value){
  if(!validId(value))throw new Error("Invalid evolution content identity");
  return value;
}
