import {assertFlow} from "./flow-model.mjs";
import {assertInterfaces} from "./interfaces.mjs";
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
export const digest=value=>createHash("sha256").update(value).digest("hex");
export const canonical=value=>{
  if(Array.isArray(value)) return value.map(canonical);
  if(value&&typeof value==="object") return Object.fromEntries(
    Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])]));
  return value;
};
// JSON's enumeration order puts array-index keys before other keys even
// when the canonical object was constructed in lexicographic key order.
function canonicalKeys(value) {
  const keys=Object.keys(value);
  const index=k=>{const n=Number(k);return Number.isInteger(n)&&n>=0&&n<4294967295&&String(n)===k;};
  let prefix=0;
  while(prefix<keys.length&&index(keys[prefix]))prefix++;
  if(prefix===0)return keys.sort();
  if(prefix===keys.length)return keys;
  return keys.slice(0,prefix).concat(keys.slice(prefix).sort());
}
const omitted=value=>value===undefined||typeof value==="function"||typeof value==="symbol";

// Stream the existing canonical JSON representation without constructing a
// second object tree or a whole-document string. The format and SHA-256
// identities are unchanged for JSON data. Output chunks contain complete
// UTF-16 characters, including when a string crosses a chunk boundary.
export function* jsonChunks(value,{canonicalOrder=true,space=0,chunkChars=65536}={}) {
  if(!Number.isSafeInteger(chunkChars)||chunkChars<16||
     !Number.isSafeInteger(space)||space<0||space>10)
    throw new Error("Invalid JSON stream formatting");
  if(omitted(value))throw new TypeError("Expected JSON value");
  const active=new Set(),stack=[];
  const quotes=new Map();
  const quoteKey=k=>{
    let q=quotes.get(k);
    if(q===undefined){
      q=JSON.stringify(k);
      if(quotes.size<1024)quotes.set(k,q);
    }
    return q;
  };
  let out="",next=value,hasNext=true;
  const append=s=>{out+=s;};
  const indent=depth=>space?"\n"+" ".repeat(depth*space):"";
  while(hasNext||stack.length){
    if(hasNext){
      const v=next;hasNext=false;
      if(typeof v==="string"&&v.length>chunkChars){
        append('"');
        for(let start=0;start<v.length;){
          let end=Math.min(v.length,start+Math.max(2,Math.floor(chunkChars/6)));
          if(end<v.length&&/[\uD800-\uDBFF]/.test(v[end-1])&&/[\uDC00-\uDFFF]/.test(v[end]))end++;
          append(JSON.stringify(v.slice(start,end)).slice(1,-1));start=end;
          if(out.length>=chunkChars){yield out;out="";}
        }
        append('"');
      }else if(v!==null&&typeof v==="object"){
        if(active.has(v))throw new TypeError("Circular JSON value");
        active.add(v);
        const array=Array.isArray(v),keys=array?null:canonicalOrder?canonicalKeys(v):Object.keys(v);
        append(array?"[":"{");
        stack.push({value:v,array,keys,length:array?v.length:keys.length,index:0,emitted:0});
      }else append(omitted(v)?"null":JSON.stringify(v));
    }else{
      const f=stack.at(-1);
      if(f.index===f.length){
        if(f.emitted)append(indent(stack.length-1));
        append(f.array?"]":"}");active.delete(f.value);stack.pop();
      }else{
        const key=f.array?f.index:f.keys[f.index];f.index++;
        const v=f.value[key];
        if(!f.array&&omitted(v))continue;
        if(f.emitted++)append(",");
        append(indent(stack.length));
        if(!f.array){append(quoteKey(key));append(space?": ":":");}
        next=v;hasNext=true;
      }
    }
    if(out.length>=chunkChars){yield out;out="";}
  }
  if(out)yield out;
}
export function hashObject(value) {
  const hash=createHash("sha256");
  for(const chunk of jsonChunks(value))hash.update(chunk);
  return hash.digest("hex");
}
const sealedSnapshots=new WeakSet(),sealedArrays=new WeakSet(),arenaStates=new WeakMap();
function assertSnapshotShape(g) {
  if(g?.schema!=="gs-code/graph-v1" ||
    !["nodes","edges","inputs","effects","boundaries","diagnostics"].every(k=>Array.isArray(g[k])) ||
    typeof g.snapshotHash!=="string" || !g.producer || typeof g.producer.id!=="string" ||
    typeof g.producer.version!=="string" || !Array.isArray(g.capabilities)) throw new Error("Expected gs-code/graph-v1 snapshot");
  const ids=new Set(g.nodes.map(n=>n.id));
  if(g.nodes.some(n=>typeof n.category!=="string") || ids.size!==g.nodes.length||g.edges.some(e=>!ids.has(e.from)||!ids.has(e.to)||!["static-observation","candidate"].includes(e.certainty)||!Array.isArray(e.evidence)||!e.evidence.length)||
    [...g.effects,...g.boundaries].some(e=>!ids.has(e.owner)))
    throw new Error("Invalid snapshot: duplicate node IDs or dangling reference");
  assertFlow(g.flow,ids);
  assertInterfaces(g.interfaces,ids,g.flow);
}


// Only the producer-owned snapshot is sealed. Ordinary callers still receive
// mutable copies, whose evidence is checked again at every trust boundary.
export function assertSnapshot(g) {
  if(sealedSnapshots.has(g))return;
  assertSnapshotShape(g);
  const {snapshotHash,...body}=g;
  if(hashObject(body)!==snapshotHash)throw new Error("Snapshot fingerprint mismatch");
}
function freezeSnapshotData(value) {
  if(value!==null&&typeof value==="object"&&!sealedArrays.has(value)){
    for(const child of Object.values(value))freezeSnapshotData(child);
    Object.freeze(value);
  }
  return value;
}
function sealArray(value){
  freezeSnapshotData(value);sealedArrays.add(value);return value;
}

// Content-defined boundaries use only stable record identity, not mutable
// payloads or positional block offsets. The block's cryptographic identity
// still covers every canonical byte of its ordered records.
function blockBoundary(record){
  let h=2166136261;
  const keys=typeof record?.id==="string"?["id"]:typeof record?.from==="string"&&typeof record?.to==="string"?
    ["from","kind","to"]:record?.owner===undefined?["file","kind","start","end"]:["owner","file","kind","start","end"];
  for(const key of keys){
    const v=record?.[key];
    if(typeof v==="number")h=Math.imul(h^v,16777619);
    else if(typeof v==="string")for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
  }
  return (h&127)===0;
}
export const snapshotCollectionPaths=Object.freeze(["inputs","nodes","edges","effects","boundaries","diagnostics","components",
  "flow.ports","flow.edges","flow.boundaries","interfaces.facts","interfaces.links","interfaces.checks"]);
const collections=new Set(snapshotCollectionPaths);
export function* snapshotRecordBlocks(records){
  for(let start=0;start<records.length;){
    let end=start;
    while(end<records.length){
      end++;
      if(end-start>=512||end-start>=32&&blockBoundary(records[end-1]))break;
    }
    yield records.slice(start,end);
    start=end;
  }
}

// One resident arena serves successive immutable captures. Weak block
// references and snapshot-owned leases retain only live snapshot data.
// This is a storage representation of graph-v1, not a second graph schema.
export function createSnapshotArena(){
  const pool=new Map(),leases=new WeakMap();
  const arena=Object.freeze({stats(graph){return leases.get(graph)?.stats??null;}});
  arenaStates.set(arena,{pool,leases});
  return arena;
}
function admitSnapshotBody(body,{pool,leases}){
  const hash=createHash("sha256"),blocks=[];
  const stats={blocks:0,records:0,reusedBlocks:0,reusedRecords:0,newBlocks:0,newRecords:0};
  for(const [key,ref] of pool)if(!ref.deref())pool.delete(key);
  const emit=text=>{if(text)hash.update(text);};
  function encodeBlock(records){
    const fingerprint=createHash("sha256");
    let previous,first=true;
    // Each canonical block array is encoded once. The same bytes, minus
    // the outer brackets, feed the compatible whole-snapshot fingerprint.
    for(const chunk of jsonChunks(records)){
      fingerprint.update(chunk);
      if(previous!==undefined)emit(previous);
      previous=first?chunk.slice(1):chunk;first=false;
    }
    emit(previous.slice(0,-1));
    const key=fingerprint.digest("hex"),old=pool.get(key)?.deref();
    let block;
    // Canonical JSON omits undefined object fields. Preserve the exact
    // JavaScript data shape as well as the canonical identity.
    if(old&&isDeepStrictEqual(old.records,records)){
      block=old;stats.reusedBlocks++;stats.reusedRecords+=records.length;
    }else{
      block=Object.freeze({hash:key,records:sealArray(records)});
      pool.set(key,new WeakRef(block));stats.newBlocks++;stats.newRecords+=records.length;
    }
    blocks.push(block);stats.blocks++;stats.records+=records.length;
    return block.records;
  }
  function visit(value,location){
    if(Array.isArray(value)&&collections.has(location)){
      const result=new Array(value.length);
      emit("[");
      let start=0;
      for(const chunk of snapshotRecordBlocks(value)){
        if(start)emit(",");
        const records=encodeBlock(chunk);
        for(let i=0;i<records.length;i++)result[start+i]=records[i];
        start+=records.length;
      }
      emit("]");Object.freeze(result);sealedArrays.add(result);return result;
    }
    if(location===""||location==="flow"||location==="interfaces"){
      if(value&&typeof value==="object"&&!Array.isArray(value)){
        const result={};let count=0;emit("{");
        for(const key of canonicalKeys(value)){
          const child=value[key];
          if(!omitted(child)){
            if(count++)emit(",");
            emit(JSON.stringify(key));emit(":");
          }
          // Preserve own omitted properties in the resident view.
          Object.defineProperty(result,key,{value:omitted(child)?child:
            visit(child,location?location+"."+key:key),enumerable:true,writable:true,configurable:true});
        }
        emit("}");return result;
      }
    }
    for(const chunk of jsonChunks(value))emit(chunk);
    return value;
  }
  const shared=visit(body,""),snapshotHash=hash.digest("hex");
  return {shared,snapshotHash,blocks,stats:Object.freeze(stats),leases};
}
export function createSnapshot(body,{immutable=false,arena}={}) {
  const state=immutable&&arena?arenaStates.get(arena):undefined;
  if(arena&&!state)throw new Error("Expected an immutable snapshot arena");
  const admission=state?admitSnapshotBody(body,state):undefined;
  const graph={...(admission?.shared??body),snapshotHash:admission?.snapshotHash??hashObject(body)};
  assertSnapshotShape(graph);
  if(immutable){
    freezeSnapshotData(graph);sealedSnapshots.add(graph);
    if(admission)admission.leases.set(graph,{blocks:admission.blocks,stats:admission.stats});
  }
  return graph;
}
