import { assertInterfaces } from './interfaces.mjs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { isProxy } from 'node:util/types';
import { snapshotMerkleSchema, snapshotMerkleIdentity, snapshotMerkleDirectory, snapshotSemanticHeader, mergeOrderedRecordRuns } from './engine.mjs';
import { traverse } from './contracts.mjs';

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
// Optional canonical fragments are derived by this serializer itself and
// keyed by admitted immutable objects, never supplied as caller bytes.
const canonicalFragmentCaches=new WeakMap();
export function isCanonicalFragmentCache(cache){return canonicalFragmentCaches.has(cache);}
export function createCanonicalFragmentCache(){
  const fragments=new WeakMap();
  const cache=Object.freeze({
    immutable(value){
      try{freezeSnapshotData(value,new Set(),true);return true;}
      catch{return false;}
    },
    remember(value){
      if(value===null||typeof value!=="object")return;
      const known=fragments.get(value);
      if(known!==undefined)return known;
      if(!cache.immutable(value))return;
      const encoded=[...jsonChunks(value)].join("");
      fragments.set(value,encoded);return encoded;
    }
  });
  canonicalFragmentCaches.set(cache,fragments);return cache;
}
export function* jsonChunks(value,{canonicalOrder=true,space=0,chunkChars=65536,arraySource,fragmentCache}={}) {
  if(!Number.isSafeInteger(chunkChars)||chunkChars<16||
     !Number.isSafeInteger(space)||space<0||space>10)
    throw new Error("Invalid JSON stream formatting");
  if(omitted(value))throw new TypeError("Expected JSON value");
  if(arraySource!==undefined&&(!Array.isArray(arraySource.array)||!Number.isSafeInteger(arraySource.length)||
    arraySource.length<0||typeof arraySource.values?.[Symbol.iterator]!=="function"))
    throw new TypeError("Invalid streamed JSON array");
  const fragments=canonicalOrder&&space===0&&arraySource===undefined?canonicalFragmentCaches.get(fragmentCache):undefined;
  let sourceUsed=false,sourceIterator,sourceFinished=false;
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
  try{
    while(hasNext||stack.length){
      if(hasNext){
        const v=next;hasNext=false;
        const fragment=fragments?.get(v);
        if(fragment!==undefined)append(fragment);
        else if(typeof v==="string"&&v.length>chunkChars){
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
          const array=Array.isArray(v),keys=array?null:canonicalOrder?canonicalKeys(v):Object.keys(v),
            streamed=array&&arraySource?.array===v;
          if(streamed&&sourceUsed)throw new TypeError("Streamed JSON array reused");
          if(streamed){sourceUsed=true;sourceIterator=arraySource.values[Symbol.iterator]();}
          append(array?"[":"{");
          stack.push({value:v,array,keys,length:streamed?arraySource.length:array?v.length:keys.length,index:0,emitted:0,
            ...(streamed?{source:sourceIterator}:{})});
        }else append(omitted(v)?"null":JSON.stringify(v));
      }else{
        const f=stack.at(-1);
        if(f.index===f.length){
          if(f.source){
            if(!f.source.next().done)throw new TypeError("Streamed JSON array has extra values");
            sourceFinished=true;
          }
          if(f.emitted)append(indent(stack.length-1));
          append(f.array?"]":"}");active.delete(f.value);stack.pop();
        }else{
          const key=f.array?f.index:f.keys[f.index];f.index++;
          const item=f.source?.next();
          if(item?.done){sourceFinished=true;throw new TypeError("Streamed JSON array ended early");}
          const v=f.source?item.value:f.value[key];
          if(!f.array&&omitted(v))continue;
          if(f.emitted++)append(",");
          append(indent(stack.length));
          if(!f.array){append(quoteKey(key));append(space?": ":":");}
          next=v;hasNext=true;
        }
      }
      if(out.length>=chunkChars){yield out;out="";}
    }
    if(arraySource&&!sourceUsed)throw new TypeError("Streamed JSON array not found");
    if(out)yield out;
  }finally{
    if(sourceIterator&&!sourceFinished)sourceIterator.return?.();
  }
}
export function hashObject(value,{fragmentCache}={}) {
  const hash=createHash("sha256");
  for(const chunk of jsonChunks(value,{fragmentCache}))hash.update(chunk);
  return hash.digest("hex");
}
const sealedSnapshots=new WeakSet(),sealedData=new WeakSet(),arenaStates=new WeakMap(),snapshotDirectories=new WeakMap();
export function snapshotIdentityMode(graph){
  if(graph.snapshotIdentity===undefined)return "legacy";
  if(graph.snapshotIdentity===snapshotMerkleSchema)return "merkle";
  if(graph.snapshotIdentity===fragmentIdentity)return "fragment";
  throw new Error("Unknown snapshot identity scheme");
}
export function snapshotBlockDirectory(graph){
  return snapshotDirectories.get(graph);
}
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
  const identity=snapshotIdentityMode(body);
  const actual=identity==="fragment"?snapshotFragmentRoot(body):identity==="merkle"?snapshotMerkleDirectory(body).root:hashObject(body);
  if(actual!==snapshotHash)throw new Error("Snapshot fingerprint mismatch");
}
// Identity reuse is sound only for deeply immutable, ordinary JSON data.
// Object.freeze alone does not protect getters, proxies or mutable exotic
// object internals. Check and seal each owned data object once.
function freezeSnapshotData(value,active=new Set(),frozenOnly=false) {
  if(value===null||["undefined","string","boolean","number"].includes(typeof value))return value;
  if(typeof value!=="object"||isProxy(value))throw new Error("Expected immutable snapshot JSON data");
  if(sealedData.has(value))return value;
  if(frozenOnly&&!Object.isFrozen(value))throw new Error("Expected already immutable snapshot data");
  if(active.has(value))throw new Error("Circular snapshot data");
  const proto=Object.getPrototypeOf(value),array=Array.isArray(value);
  if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)
    throw new Error("Expected plain snapshot JSON data");
  active.add(value);
  for(const key of Reflect.ownKeys(value)){
    if(array&&key==="length")continue;
    const d=Object.getOwnPropertyDescriptor(value,key);
    if(typeof key!=="string"||!d.enumerable||!Object.hasOwn(d,"value"))
      throw new Error("Expected snapshot data property");
    freezeSnapshotData(d.value,active,frozenOnly);
  }
  if(array)for(let i=0;i<value.length;i++)if(!Object.hasOwn(value,i))
    throw new Error("Expected dense snapshot array");
  active.delete(value);if(!frozenOnly)Object.freeze(value);sealedData.add(value);
  return value;
}
function sealArray(value){return freezeSnapshotData(value);}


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
  const pool=new Map(),leases=new WeakMap(),byFirst=new WeakMap();
  const arena=Object.freeze({stats(graph){return leases.get(graph)?.stats??null;}});
  arenaStates.set(arena,{pool,leases,byFirst});
  return arena;
}
function admitSnapshotBody(body,{pool,leases,byFirst},identity){
  const hash=identity==="legacy"?createHash("sha256"):null,blocks=[],directoryCollections={};
  const stats={blocks:0,records:0,reusedBlocks:0,reusedRecords:0,newBlocks:0,newRecords:0,
    hashedBlocks:0,hashedRecords:0,identityReusedBlocks:0,identityReusedRecords:0};
  for(const [key,ref] of pool)if(!ref.deref())pool.delete(key);
  const emit=text=>{if(hash&&text)hash.update(text);};
  function encodeBlock(records){
    const first=records[0],referenceable=first!==null&&typeof first==="object";
    let candidate;
    if(!hash&&referenceable){
      const refs=byFirst.get(first)??[],live=[];
      for(const ref of refs){
        const existing=ref.deref();
        if(!existing)continue;
        live.push(ref);
        if(!candidate&&existing.records.length===records.length&&
          records.every((r,i)=>Object.is(r,existing.records[i])))candidate=existing;
      }
      if(live.length!==refs.length)byFirst.set(first,live);
    }
    let block;
    if(candidate){
      block=candidate;stats.identityReusedBlocks++;stats.identityReusedRecords+=records.length;
    }else{
      // Freeze owned input before hashing. This rules out mutation after a
      // block enters the identity cache, including through a nested value.
      sealArray(records);
      let key;
      if(hash){
        const fingerprint=createHash("sha256");
        let previous,firstChunk=true;
        for(const chunk of jsonChunks(records)){
          fingerprint.update(chunk);
          if(previous!==undefined)emit(previous);
          previous=firstChunk?chunk.slice(1):chunk;firstChunk=false;
        }
        emit(previous.slice(0,-1));
        key=fingerprint.digest("hex");
      }else key=hashObject(records);
      stats.hashedBlocks++;stats.hashedRecords+=records.length;
      const old=pool.get(key)?.deref();
      // Preserve exact JS shape, including canonical-omitted own fields.
      if(old&&isDeepStrictEqual(old.records,records))block=old;
      else{
        block=Object.freeze({hash:key,count:records.length,records});
        pool.set(key,new WeakRef(block));stats.newBlocks++;stats.newRecords+=records.length;
      }
    }
    if(referenceable){
      const key=block.records[0],refs=(byFirst.get(key)??[]).filter(ref=>ref.deref());
      if(!refs.some(ref=>ref.deref()===block))refs.push(new WeakRef(block));
      byFirst.set(key,refs);
    }
    blocks.push(block);stats.blocks++;stats.records+=records.length;
    return block;
  }
  function visit(value,location){
    if(Array.isArray(value)&&collections.has(location)){
      const result=new Array(value.length),refs=[];
      emit("[");let start=0;
      for(const chunk of snapshotRecordBlocks(value)){
        if(start)emit(",");
        const block=encodeBlock(chunk);refs.push(block);
        for(let i=0;i<block.records.length;i++)result[start+i]=block.records[i];
        start+=block.records.length;
      }
      directoryCollections[location]=Object.freeze(refs);
      emit("]");Object.freeze(result);sealedData.add(result);return result;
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
          Object.defineProperty(result,key,{value:omitted(child)?child:
            visit(child,location?location+"."+key:key),enumerable:true,writable:true,configurable:true});
        }
        emit("}");return result;
      }
    }
    if(hash)for(const chunk of jsonChunks(value))emit(chunk);
    return value;
  }
  const shared=visit(body,"");
  const header=freezeSnapshotData(snapshotSemanticHeader(shared));
  const directory=Object.freeze({header,collections:Object.freeze(directoryCollections)});
  const snapshotHash=hash?hash.digest("hex"):snapshotMerkleIdentity(directory).root;
  stats.reusedBlocks=stats.blocks-stats.newBlocks;stats.reusedRecords=stats.records-stats.newRecords;
  return {shared,snapshotHash,blocks,directory,stats:Object.freeze(stats),leases};
}
export function createSnapshot(body,{immutable=false,arena,identity}={}) {
  if(immutable)freezeSnapshotData(body);
  identity??=snapshotIdentityMode(body);
  if(!["legacy","merkle","fragment"].includes(identity))throw new Error("Unknown snapshot identity mode");
  if(body.snapshotIdentity!==undefined&&identity!==snapshotIdentityMode(body))
    throw new Error("Snapshot identity mode mismatch");
  if(identity==="fragment"){
    const graph={...body,snapshotIdentity:fragmentIdentity,snapshotHash:snapshotFragmentRoot(body)};
    assertSnapshotShape(graph);
    if(immutable){freezeSnapshotData(graph);sealedSnapshots.add(graph);}
    return graph;
  }
  if(identity==="merkle"&&body.snapshotIdentity===undefined)body={...body,snapshotIdentity:snapshotMerkleSchema};
  if(immutable&&identity==="merkle"&&!arena)arena=createSnapshotArena();
  const state=immutable&&arena?arenaStates.get(arena):undefined;
  if(arena&&!state)throw new Error("Expected an immutable snapshot arena");
  if(immutable)freezeSnapshotData(body);
  const admission=state?admitSnapshotBody(body,state,identity):undefined;
  const snapshotHash=admission?.snapshotHash??(identity==="merkle"?snapshotMerkleDirectory(body).root:hashObject(body));
  const graph={...(admission?.shared??body),snapshotHash};
  assertSnapshotShape(graph);
  if(immutable){
    freezeSnapshotData(graph);sealedSnapshots.add(graph);
    if(admission){
      admission.leases.set(graph,{blocks:admission.blocks,stats:admission.stats});
      snapshotDirectories.set(graph,admission.directory);
    }
  }
  return graph;
}

// --- Merged from src/snapshot.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Language-neutral, source-provenanced candidate value/control dependence graph.
// Direction is producer -> consumer (opposite of declaration dependency edges).
export const flowPortId=(owner,kind,identity)=>"flow:"+createHash("sha256").update(JSON.stringify([owner,kind,identity])).digest("hex");
const kinds=new Set(["parameter","return","storage","expression","call-result","throw"]);
const edgeKinds=new Set(["value","argument","result","write","read","control","opaque"]);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const key=e=>JSON.stringify([e.from,e.kind,e.to]);
const atValid=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>0&&
  Number.isSafeInteger(a.column)&&a.column>0;
export function createFlowBuilder() {
  const ports=new Map(),edges=new Map(),boundaries=new Map();
  return {
    port(owner,kind,name,identity,at) {
      const id=flowPortId(owner,kind,identity);
      if(!ports.has(id))ports.set(id,{id,owner,kind,name,...at});
      return id;
    },
    edge(from,to,kind,at) {
      if(!from||!to||from===to)return;
      const e={from,to,kind,certainty:"candidate",evidence:[]};
      const k=key(e);
      if(!edges.has(k))edges.set(k,e);
      const list=edges.get(k).evidence;
      if(!list.some(x=>x.file===at.file&&x.start===at.start&&x.end===at.end))list.push(at);
    },
    boundary(owner,kind,detail,at) {
      const b={owner,kind,detail,...at};
      boundaries.set(JSON.stringify(b),b);
    },
    finish() {
      return {schema:"gs-code/flow-v1",ports:[...ports.values()].sort((a,b)=>cmp(a.id,b.id)),
        edges:[...edges.keys()].sort(cmp).map(k=>edges.get(k)),
        boundaries:[...boundaries.keys()].sort(cmp).map(k=>boundaries.get(k))};
    }
  };
}
export function assertFlow(flow,nodeIds,externalPorts) {
  if(flow===undefined)return;
  if(flow?.schema!=="gs-code/flow-v1"||!["ports","edges","boundaries"].every(k=>Array.isArray(flow[k])))
    throw new Error("Expected gs-code/flow-v1");
  const ports=new Set();
  for(const p of flow.ports) {
    if(typeof p.id!=="string"||ports.has(p.id)||!nodeIds.has(p.owner)||!kinds.has(p.kind)||
       typeof p.name!=="string"||!atValid(p)||
       (p.contentHash!==undefined&&(typeof p.contentHash!=="string"||!/^[a-f0-9]{64}$/.test(p.contentHash))))throw new Error("Invalid or duplicate value-flow port");
    ports.add(p.id);
  }
  const seen=new Set();
  for(const e of flow.edges) {
    if(!(ports.has(e.from)||externalPorts?.has(e.from))||!(ports.has(e.to)||externalPorts?.has(e.to))||e.from===e.to||!edgeKinds.has(e.kind)||
      e.certainty!=="candidate"||!Array.isArray(e.evidence)||!e.evidence.length||
      !e.evidence.every(atValid)||seen.has(key(e)))throw new Error("Invalid value-flow edge");
    seen.add(key(e));
  }
  if(flow.boundaries.some(b=>!nodeIds.has(b.owner)||typeof b.kind!=="string"||
      typeof b.detail!=="string"||!atValid(b)))throw new Error("Invalid value-flow boundary");
}
export function flowImpact(flow,changedFiles) {
  if(!flow)return {status:"unavailable"};
  const files=new Set(changedFiles);
  const seeds=flow.ports.filter(p=>files.has(p.file)).map(p=>p.id);
  const reached=traverse(flow,seeds,"dependencies");
  const affected=flow.ports.filter(p=>reached.has(p.id));
  return {status:"observed",
    affectedFiles:[...new Set(affected.map(p=>p.file))].sort(cmp),
    affectedOwners:[...new Set(affected.map(p=>p.owner))].sort(cmp),
    boundaryCount:flow.boundaries.length,
    scope:"Candidate downstream dependencies in the modeled value-flow graph."};
}
export function flowChanges(before,after) {
  if(!before||!after)return {status:"unavailable"};
  return flowChangesFromRecords(before,after,(graph,ports,edges)=>{
    const ids=new Set(graph.ports.map(p=>p.id));
    const seeds=[...ports.map(p=>p.id),...edges.flatMap(e=>[e.from,e.to])].filter(id=>ids.has(id));
    const reached=traverse(graph,seeds,"dependencies");
    return graph.ports.filter(p=>reached.has(p.id));
  },{before:before.boundaries.length,after:after.boundaries.length});
}
// The same change semantics apply to a complete graph and to an exact
// difference of its immutable physical records. Reachability is supplied
// by the consumer of the corresponding full snapshot, not the delta.
export function flowChangesFromRecords(before,after,downstream,boundaryCounts) {
  const a=new Map(before.edges.map(e=>[key(e),e])),b=new Map(after.edges.map(e=>[key(e),e]));
  const oldPorts=new Map(before.ports.map(p=>[p.id,p])),newPorts=new Map(after.ports.map(p=>[p.id,p]));
  const addedPorts=after.ports.filter(p=>!oldPorts.has(p.id));
  const removedPorts=before.ports.filter(p=>!newPorts.has(p.id));
  const modifiedPorts=after.ports.flatMap(p=>{
    const old=oldPorts.get(p.id);
    return old&&(old.name!==p.name||old.contentHash!==p.contentHash)?[{before:old,after:p}]:[];
  });
  const addedEdges=after.edges.filter(e=>!a.has(key(e)));
  const removedEdges=before.edges.filter(e=>!b.has(key(e)));
  const affected=[...downstream(before,[...removedPorts,...modifiedPorts.map(p=>p.before)],removedEdges),
    ...downstream(after,[...addedPorts,...modifiedPorts.map(p=>p.after)],addedEdges)];
  return {status:"observed",addedPorts,removedPorts,modifiedPorts,addedEdges,removedEdges,
    affectedFiles:[...new Set(affected.map(p=>p.file))].sort(cmp),
    affectedOwners:[...new Set(affected.map(p=>p.owner))].sort(cmp),
    boundaryCounts,
    scope:"Conservative candidate propagation in the modeled old and new value-flow graphs; not a complete behavioral delta."};
}

// --- Merged from src/snapshot.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Canonical file-owned semantic runs. Global ordering is a logical view,
// not a constraint on physical block placement.
export const fragmentIdentity="gs-code/snapshot-fragments-v1";
export const fragmentDirectorySchema="gs-code/snapshot-fragment-directory-v1";
export const fragmentCollections=Object.freeze(["nodes","edges","effects","boundaries","flow.ports","flow.edges","flow.boundaries"]);
const hashRE=/^[a-f0-9]{64}$/;
const _r11g2_cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=m=>{throw Error("GS fragment snapshot: "+m);};
const own=e=>({owner:e.owner,kind:e.kind,detail:e.detail,file:e.file,start:e.start,end:e.end,
  line:e.line,column:e.column,endLine:e.endLine,endColumn:e.endColumn});
export const lexicalPort=p=>["parameter","return","storage"].includes(p.kind);
export function fragmentRecordKey(name,r){
  return name==="nodes"||name==="flow.ports"?r.id:
    name==="edges"||name==="flow.edges"?JSON.stringify([r.from,r.kind,r.to]):JSON.stringify(own(r));
}
const mergeEvidence=(a,b)=>{
  const evidence=a.evidence.slice();
  for(const at of b.evidence)if(!evidence.some(p=>p.file===at.file&&p.start===at.start&&p.end===at.end))evidence.push(at);
  return {...a,evidence};
};
export function mergeFragmentRuns(name,runs){
  return mergeOrderedRecordRuns(runs,r=>fragmentRecordKey(name,r),
    name==="flow.edges"?mergeEvidence:name==="flow.boundaries"?(a)=>a:undefined);
}
export function fragmentBindingHash(nodes,ports){
  return hashObject({nodes:[...nodes].sort(_r11g2_cmp),ports:[...ports].sort(_r11g2_cmp)});
}
export function fragmentRecords(fragment){
  return {nodes:fragment.nodes,edges:fragment.edges,effects:fragment.effects,boundaries:fragment.boundaries,
    "flow.ports":fragment.flow.ports,"flow.edges":fragment.flow.edges,"flow.boundaries":fragment.flow.boundaries};
}
// The reference boundary is derived from the actual local records. Only
// lexical declarations and ports may be addressed by another fragment.
export function fragmentBindings(records){
  const nodes=records.nodes.map(n=>n.id),localNodes=new Set(nodes),
    ports=records["flow.ports"].filter(lexicalPort).map(p=>p.id),
    localPorts=new Set(records["flow.ports"].map(p=>p.id));
  const outside=(edges,local)=>[...new Set(edges.flatMap(e=>[e.from,e.to]).filter(id=>!local.has(id)))].sort(_r11g2_cmp);
  return {nodes,ports,bindingHash:fragmentBindingHash(nodes,ports),
    externalNodes:outside(records.edges,localNodes),externalPorts:outside(records["flow.edges"],localPorts)};
}
export function fragmentDescriptor(file,records){
  const collections={};
  for(const name of fragmentCollections){
    if(!Array.isArray(records[name]))fail("missing records "+name);
    collections[name]=Array.from(snapshotRecordBlocks(records[name]),block=>({hash:hashObject(block),count:block.length}));
  }
  const {bindingHash,externalNodes,externalPorts}=fragmentBindings(records);
  return {file,bindingHash,externalNodes,externalPorts,collections};
}
export function fragmentHeader(graph){
  const {snapshotHash,nodes,edges,effects,boundaries,flow,...rest}=graph;
  if(flow?.schema!=="gs-code/flow-v1")fail("expected flow observations");
  const {ports:discardPorts,edges:discardEdges,boundaries:discardBoundaries,...flowHeader}=flow;
  return {...rest,flow:flowHeader,snapshotIdentity:fragmentIdentity};
}
export function fragmentRoot(header,fragments){
  if(header?.schema!=="gs-code/graph-v1"||header.snapshotIdentity!==fragmentIdentity||
    header.producer?.id!=="typescript"||!Array.isArray(header.inputs)||!Array.isArray(header.diagnostics)||
    header.flow?.schema!=="gs-code/flow-v1"||!Array.isArray(header.fragmentOrder))fail("invalid fragment header");
  for(const name of fragmentCollections)if(name.split(".").reduce((v,k)=>v?.[k],header)!==undefined)
    fail("inline fragment records "+name);
  const sourceInputs=header.inputs.filter(i=>i.kind==="source"),sources=new Map(sourceInputs.map(i=>[i.file,i.hash]));
  if(sources.size!==sourceInputs.length||sources.size!==fragments.length||
    header.fragmentOrder.length!==fragments.length||new Set(header.fragmentOrder).size!==fragments.length)
    fail("fragment source membership mismatch");
  const manifest=fragments.map((fragment,i)=>{
    if(fragment.file!==header.fragmentOrder[i]||!sources.has(fragment.file)||!hashRE.test(fragment.bindingHash))
      fail("fragment source identity mismatch");
    const collections={};
    for(const name of fragmentCollections){
      const refs=fragment.collections?.[name];
      if(!Array.isArray(refs))fail("missing fragment collection "+name);
      collections[name]=refs.map(ref=>{
        if(!hashRE.test(ref.hash)||!Number.isSafeInteger(ref.count)||ref.count<1||ref.count>512)fail("invalid block reference");
        return {hash:ref.hash,count:ref.count};
      });
    }
    for(const name of ["externalNodes","externalPorts"]){
      const ids=fragment[name];
      if(!Array.isArray(ids)||ids.some((id,j)=>typeof id!=="string"||j>0&&id<=ids[j-1]))
        fail("invalid fragment reference boundary");
    }
    return {file:fragment.file,bindingHash:fragment.bindingHash,externalNodes:fragment.externalNodes,
      externalPorts:fragment.externalPorts,collections};
  });
  return hashObject({schema:fragmentIdentity,headerHash:hashObject(header),fragments:manifest});
}
export function partitionFragmentGraph(graph){
  const header=fragmentHeader(graph);
  if(!Array.isArray(header.fragmentOrder))fail("missing compiler source order");
  const map=new Map(header.fragmentOrder.map(file=>[file,Object.fromEntries(fragmentCollections.map(name=>[name,[]]))]));
  const add=(file,name,record)=>{
    const records=map.get(file);if(!records)fail("record has no file owner "+file);
    records[name].push(record);
  };
  const order=new Map(header.fragmentOrder.map((f,i)=>[f,i]));
  for(const name of fragmentCollections){
    const records=name.split(".").reduce((v,k)=>v?.[k],graph);
    if(!Array.isArray(records))fail("missing graph collection "+name);
    let previous;
    for(const record of records){
      const key=fragmentRecordKey(name,record);
      if(previous!==undefined&&key<=previous)fail("noncanonical graph record order "+name);
      previous=key;
      if(name==="edges"||name==="flow.edges"){
        const parts=new Map();let prior=-1;
        for(const at of record.evidence){
          const index=order.get(at.file);
          if(index===undefined||index<prior)fail("noncanonical evidence order");
          prior=index;
          if(!parts.has(at.file))parts.set(at.file,[]);
          parts.get(at.file).push(at);
        }
        if(!parts.size||name==="edges"&&parts.size!==1)fail("nonlocal declaration evidence");
        for(const [file,evidence] of parts)add(file,name,parts.size===1?record:{...record,evidence});
      }else add(record.file,name,record);
    }
  }
  return {header,fragments:[...map].map(([file,records])=>({file,records}))};
}
export function snapshotFragmentRoot(graph){
  const {header,fragments}=partitionFragmentGraph(graph);
  return fragmentRoot(header,fragments.map(f=>fragmentDescriptor(f.file,f.records)));
}
