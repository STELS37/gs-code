import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { isProxy } from 'node:util/types';
import { snapshotMerkleSchema, snapshotMerkleIdentity, snapshotMerkleDirectory, snapshotSemanticHeader, mergeOrderedRecordRuns } from './cli.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compare } from './cli.mjs';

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
function omitted(value){return value===undefined||typeof value==="function"||typeof value==="symbol";}

// Stream the existing canonical JSON representation without constructing a
// second object tree or a whole-document string. The format and SHA-256
// identities are unchanged for JSON data. Output chunks contain complete
// UTF-16 characters, including when a string crosses a chunk boundary.
// Optional canonical fragments are derived by this serializer itself and
// keyed by admitted immutable objects, never supplied as caller bytes.
var _canonicalFragmentCaches;
function getCanonicalFragmentCaches(){return _canonicalFragmentCaches??=new WeakMap();}
export function isCanonicalFragmentCache(cache){return getCanonicalFragmentCaches().has(cache);}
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
  getCanonicalFragmentCaches().set(cache,fragments);return cache;
}
export function* jsonChunks(value,{canonicalOrder=true,space=0,chunkChars=65536,arraySource,fragmentCache}={}) {
  if(!Number.isSafeInteger(chunkChars)||chunkChars<16||
     !Number.isSafeInteger(space)||space<0||space>10)
    throw new Error("Invalid JSON stream formatting");
  if(omitted(value))throw new TypeError("Expected JSON value");
  if(arraySource!==undefined&&(!Array.isArray(arraySource.array)||!Number.isSafeInteger(arraySource.length)||
    arraySource.length<0||typeof arraySource.values?.[Symbol.iterator]!=="function"))
    throw new TypeError("Invalid streamed JSON array");
  const fragments=canonicalOrder&&space===0&&arraySource===undefined?getCanonicalFragmentCaches().get(fragmentCache):undefined;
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

// --- Merged from src/snapshot.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Protocol observations and resolution are independent of source language.
// A match is evidence of a possible boundary interaction, not runtime proof.

const _r13g1_cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const methods=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);
const validAt=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>=1&&
  Number.isSafeInteger(a.column)&&a.column>=1;

export function interfaceId(f) {
  return "interface:"+hash([f.owner,f.role,f.protocol,f.method,f.address,f.ordinal??0]);
}

export function interfaceFacts(facts,coverage=[]) {
  const ordinals=new Map(),unique=new Map();
  const ordered=[...facts].sort((a,b)=>_r13g1_cmp(a.file,b.file)||a.start-b.start||a.end-b.end||
    _r13g1_cmp(a.owner,b.owner)||_r13g1_cmp(a.role,b.role)||_r13g1_cmp(a.protocol,b.protocol)||
    _r13g1_cmp(a.method??"",b.method??"")||_r13g1_cmp(a.address??"",b.address??""));
  for(const f of ordered) {
    const key=JSON.stringify([f.owner,f.role,f.protocol,f.method,f.address]);
    const ordinal=ordinals.get(key)??0;ordinals.set(key,ordinal+1);
    const fact={...f,ordinal};fact.id=interfaceId(fact);
    unique.set(fact.id,fact);
  }
  return {schema:"gs-code/interfaces-v1",coverage:[...coverage].sort((a,b)=>_r13g1_cmp(JSON.stringify(a),JSON.stringify(b))),facts:[...unique.values()].sort((a,b)=>_r13g1_cmp(a.id,b.id))};
}

export function assertInterfaces(interfaces,nodeIds,flow) {
  if(interfaces===undefined)return;
  if(interfaces?.schema!=="gs-code/interfaces-v1"||!Array.isArray(interfaces.facts))
    throw new Error("Expected gs-code/interfaces-v1");
  if(interfaces.coverage!==undefined&&(!Array.isArray(interfaces.coverage)||
    interfaces.coverage.some(c=>c.protocol!=="http"||!["consume","provide"].includes(c.role)||
      c.status!=="partial"||(c.component!==undefined&&typeof c.component!=="string"))))
    throw new Error("Invalid interface coverage");
  const ids=new Set(),ports=new Map((flow?.ports??[]).map(p=>[p.id,p]));
  for(const f of interfaces.facts) {
    if(typeof f.id!=="string"||ids.has(f.id)||!nodeIds.has(f.owner)||
      !Number.isSafeInteger(f.ordinal)||f.ordinal<0||f.id!==interfaceId(f)||
      !["consume","provide"].includes(f.role)||f.protocol!=="http"||
      !(f.method===null||methods.has(f.method))||
      !(f.address===null||(typeof f.address==="string"&&f.address.length>0))||
      f.certainty!=="candidate"||typeof f.detail!=="string"||!validAt(f))
      throw new Error("Invalid or duplicate interface observation");
    if(f.responsePort!==undefined) {
      const p=ports.get(f.responsePort);
      if(!p||p.owner!==f.owner||p.kind!==(f.role==="provide"?"return":"call-result"))
        throw new Error("Invalid interface response port");
    }
    assertResponseShapes(f.responseShapes,f.role);
    ids.add(f.id);
  }
  if(interfaces.links===undefined)return;
  if(!Array.isArray(interfaces.links))throw new Error("Invalid interface links");
  const byId=new Map(interfaces.facts.map(f=>[f.id,f])),seen=new Set();
  for(const link of interfaces.links) {
    if(!byId.has(link.consumer)||byId.get(link.consumer).role!=="consume"||seen.has(link.consumer)||
       !["matched","ambiguous","unmatched","unbound","unknown"].includes(link.status)||
       !Array.isArray(link.providers)||new Set(link.providers).size!==link.providers.length||
       link.providers.some(id=>byId.get(id)?.role!=="provide")||
       (link.status==="matched"?link.providers.length!==1:
        link.status==="ambiguous"?link.providers.length<2:link.providers.length!==0)||
       typeof link.reason!=="string")throw new Error("Invalid interface link");
    seen.add(link.consumer);
  }
  if(interfaces.checks!==undefined) {
    if(!Array.isArray(interfaces.checks))throw new Error("Invalid interface checks");
    const linked=new Set(interfaces.links.flatMap(l=>l.providers.map(p=>JSON.stringify([l.consumer,p]))));
    const checked=new Set();
    for(const check of interfaces.checks) {
      const pair=JSON.stringify([check.consumer,check.provider]);
      if(!linked.has(pair)||checked.has(pair)||
         !["potential-mismatch","incomplete","compatible-candidate"].includes(check.status)||
         !Array.isArray(check.issues)||typeof check.scope!=="string"||
         check.issues.some(i=>!["missing-field","field-type-mismatch"].includes(i.kind)||
           typeof i.field!=="string"||!validAt(i.consumerEvidence)||!validAt(i.providerEvidence)))
        throw new Error("Invalid interface check");
      checked.add(pair);
    }
  }
}

function requestAddress(address) {
  if(typeof address!=="string"||!address||address.trim()!==address||/[\\\x00-\x20]/.test(address))return null;
  try {
    const relative=address.startsWith("/")&&!address.startsWith("//");
    if(!relative&&!/^https?:\/\//i.test(address))return null;
    const url=new URL(address,relative?"http://gs-code.invalid":undefined);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null;
    if(/%(?:2f|5c|00)/i.test(url.pathname))return null;
    const decoded=url.pathname.split("/").map(segment=>decodeURIComponent(segment));
    if(decoded.some(p=>/[\\/\x00]/.test(p)))return null;
    return {origin:relative?null:url.origin,path:decoded.join("/")};
  }catch{return null;}
}
function routePattern(address) {
  if(typeof address!=="string"||!address.startsWith("/")||address.startsWith("//")||/[?#\\%\x00-\x20]/.test(address))
    return null;
  const parts=address.split("/").slice(1),names=new Set();
  for(const p of parts) {
    if(p==="."||p==="..")return null;
    if(/[{}]/.test(p)) {
      const m=/^\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(p);
      if(!m||names.has(m[1]))return null;
      names.add(m[1]);
    }
  }
  return parts;
}
function matchPath(pattern,request) {
  if(!pattern)return false;
  const parts=request.split("/").slice(1);
  return parts.length===pattern.length&&pattern.every((p,i)=>
    p.startsWith("{")?parts[i].length>0:p===parts[i]);
}
export function resolveHttpInterfaces(facts,routesByComponent,coverage) {
  const providers=new Map();
  for(const fact of facts) {
    if(fact.role!=="provide"||fact.protocol!=="http")continue;
    const pattern=routePattern(fact.address);
    if(!pattern||!fact.method)continue;
    const key=JSON.stringify([fact.component,fact.method]);
    if(!providers.has(key))providers.set(key,[]);
    providers.get(key).push({fact,pattern});
  }
  return facts.filter(f=>f.role==="consume").map(fact=>{
    const address=requestAddress(fact.address);
    const result=(status,reason,providers=[],target)=>({consumer:fact.id,status,reason,providers,
      ...(target===undefined?{}:{target})});
    if(!address||!fact.method)return result("unknown","HTTP address or method is not statically resolved");
    const routes=routesByComponent.get(fact.component);
    const target=address.origin===null?routes?.default:routes?.origins?.[address.origin];
    if(!target)return result("unbound","No deployment binding for the request origin");
    if(coverage&&!coverage.some(c=>c.component===target&&c.protocol==="http"&&c.role==="provide"))
      return result("unknown","Destination has no registered HTTP server observation coverage",[],target);
    const matches=(providers.get(JSON.stringify([target,fact.method]))??[])
      .filter(p=>matchPath(p.pattern,address.path)).map(p=>p.fact.id).sort(_r13g1_cmp);
    if(matches.length===1)return result("matched","Candidate method and path match in the configured destination",matches,target);
    if(matches.length>1)return result("ambiguous","Multiple candidate routes match in the configured destination",matches,target);
    return result("unmatched","No observed method/path match in the configured destination",[],target);
  }).sort((a,b)=>_r13g1_cmp(a.consumer,b.consumer));
}

// The relationship and evidence travel with a focused source query.
export function interfaceContext(graph,owners) {
  if(!graph.interfaces)return {status:"unavailable"};
  const selected=new Set(owners);
  const ids=new Set(graph.interfaces.facts.filter(f=>selected.has(f.owner)).map(f=>f.id));
  const links=(graph.interfaces.links??[]).filter(l=>ids.has(l.consumer)||l.providers.some(id=>ids.has(id)));
  for(const l of links) {
    ids.add(l.consumer);
    l.providers.forEach(id=>ids.add(id));
  }
  return {status:"observed",facts:graph.interfaces.facts.filter(f=>ids.has(f.id)),links,
    checks:(graph.interfaces.checks??[]).filter(c=>ids.has(c.consumer)||ids.has(c.provider))};
}
export function interfaceChanges(before,after) {
  if(!before||!after)return {status:"unavailable"};
  const old=new Map(before.facts.map(f=>[f.id,f])),next=new Map(after.facts.map(f=>[f.id,f]));
  const a=new Map((before.links??[]).map(l=>[l.consumer,l]));
  const b=new Map((after.links??[]).map(l=>[l.consumer,l]));
  return {status:"observed",addedFacts:after.facts.filter(f=>!old.has(f.id)),
    removedFacts:before.facts.filter(f=>!next.has(f.id)),
    modifiedFacts:after.facts.filter(f=>old.has(f.id)&&!isDeepStrictEqual(old.get(f.id),f))
      .map(f=>({before:old.get(f.id),after:f})),
    addedLinks:[...b.values()].filter(l=>!a.has(l.consumer)),
    removedLinks:[...a.values()].filter(l=>!b.has(l.consumer)),
    modifiedLinks:[...b.values()].filter(l=>a.has(l.consumer)&&!isDeepStrictEqual(a.get(l.consumer),l))
      .map(l=>({before:a.get(l.consumer),after:l})),
    checks:{before:before.checks??[],after:after.checks??[]},findings:compareFindings(before,after)};
}

// Finding identity uses source owners and protocol intent, not byte offsets.
// Multiple identical occurrences deliberately share a finding identity.
export function interfaceFindings(interfaces) {
  if(!interfaces||!Array.isArray(interfaces.links))return [];
  const facts=new Map(interfaces.facts.map(f=>[f.id,f])),out=new Map();
  function identity(f) {
    return [f.component??null,f.owner,f.protocol,f.role,f.method,f.address];
  }
  function add(kind,severity,consumer,provider,details,keyParts) {
    const key=hash([kind,identity(consumer),provider?identity(provider):null,...keyParts]);
    const previous=out.get(key);
    const occurrence={consumer:consumer.id,...(provider?{provider:provider.id}:{})};
    if(previous)previous.occurrences.push(occurrence);
    else out.set(key,{id:key,kind,severity,...details,occurrences:[occurrence]});
  }
  for(const link of interfaces.links) {
    const c=facts.get(link.consumer);
    if(link.status==="matched")continue;
    add("http-"+link.status,["unmatched","ambiguous"].includes(link.status)?"candidate-defect":"coverage-gap",
      c,null,{reason:link.reason,method:c.method,address:c.address,target:link.target??null},[link.target??null]);
  }
  for(const check of interfaces.checks??[]) {
    const c=facts.get(check.consumer),p=facts.get(check.provider);
    for(const issue of check.issues) {
      const {kind,field,expectedType,observedType}=issue;
      add(kind,"candidate-defect",c,p,{field,expectedType,observedType:observedType??null},
        [field,expectedType,observedType??null]);
    }
    if(check.status==="incomplete")add("http-response-incomplete","coverage-gap",c,p,
      {reason:"Response shape or field type is not fully observed"},[]);
  }
  return [...out.values()].sort((a,b)=>_r13g1_cmp(a.id,b.id));
}
function compareFindings(before,after) {
  const a=interfaceFindings(before),b=interfaceFindings(after);
  const old=new Set(a.map(f=>f.id)),next=new Set(b.map(f=>f.id));
  const introduced=b.filter(f=>!old.has(f.id));
  return {status:introduced.some(f=>f.severity==="candidate-defect")?"new-candidate-defects":
      b.some(f=>f.severity==="coverage-gap")?"incomplete":"no-new-candidate-defects",
    introduced,resolved:a.filter(f=>!next.has(f.id)),persisting:b.filter(f=>old.has(f.id)),
    scope:"Static protocol and response observations; no runtime proof."};
}

// --- merged from src/http-shapes.mjs (R7) ---
// Common response shape observations for source adapters. A cast describes
// consumer intent; a literal return describes producer evidence, not a schema
// proven for all runtime paths.
const types=new Set(["string","number","boolean","null","unknown"]);
const _r13g1_atValid=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>0&&
  Number.isSafeInteger(a.column)&&a.column>0;
export function assertResponseShapes(shapes,role) {
  if(shapes===undefined)return;
  if(shapes?.schema!=="gs-code/http-shapes-v1"||
     shapes.kind!==(role==="consume"?"expected":"observed")||
     typeof shapes.complete!=="boolean"||!Array.isArray(shapes.objects))
    throw new Error("Invalid HTTP response shape observations");
  for(const o of shapes.objects) {
    if(!o||!_r13g1_atValid(o.evidence)||!Array.isArray(o.fields))throw new Error("Invalid HTTP response object");
    const names=new Set();
    for(const field of o.fields) {
      if(!field||typeof field.name!=="string"||names.has(field.name)||
         !types.has(field.type)||typeof field.required!=="boolean")
        throw new Error("Invalid HTTP response field");
      names.add(field.name);
    }
  }
}
export function responseChecks(facts,links) {
  const byId=new Map(facts.map(f=>[f.id,f]));
  return links.flatMap(link=>link.providers.map(providerId=>{
    const consumer=byId.get(link.consumer),provider=byId.get(providerId);
    const expected=consumer.responseShapes,observed=provider.responseShapes;
    const issues=[];
    for(const demand of expected?.objects??[])for(const actual of observed?.objects??[]) {
      const fields=new Map(actual.fields.map(f=>[f.name,f]));
      for(const field of demand.fields) {
        const received=fields.get(field.name);
        if(!received||(field.required&&!received.required)) {
          if(field.required)issues.push({kind:"missing-field",field:field.name,
            expectedType:field.type,consumerEvidence:demand.evidence,providerEvidence:actual.evidence});
        } else if(field.type!=="unknown"&&received.type!=="unknown"&&field.type!==received.type) {
          issues.push({kind:"field-type-mismatch",field:field.name,expectedType:field.type,
            observedType:received.type,consumerEvidence:demand.evidence,providerEvidence:actual.evidence});
        }
      }
    }
    const available=expected?.objects.length>0&&observed?.objects.length>0;
    const known=available&&expected.complete&&observed.complete;
    const unknownTypes=available&&expected.objects.some(d=>observed.objects.some(a=>
      d.fields.some(f=>{
        const p=a.fields.find(x=>x.name===f.name);
        return p&&(f.type==="unknown"||p.type==="unknown");
      })));
    return {consumer:consumer.id,provider:provider.id,
      status:issues.length?"potential-mismatch":!available||!known||unknownTypes?"incomplete":"compatible-candidate",
      issues,scope:"Top-level JSON fields from source observations; response serialization and runtime paths are not proved."};
  }));
}

// --- Merged from src/snapshot.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Portable finite-domain contract IR. Expressions are interpreted, never eval'd.
// The same contract can be checked against observations from different languages.

const contractAssessmentElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/snapshot-fragment-zero-libc/gs_snapshot_fragment.elf",import.meta.url));

const _r13g2_types=new Set(["int","bool","string"]);
const _r13g2_own=(o,k)=>Object.hasOwn(o,k);
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const identifier=v=>typeof v==="string"&&/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v);
const _r13g2_cmp=(a,b)=>a<b?-1:a>b?1:0;
function shape(value,required,optional=[],at="value") {
  if(!record(value)||required.some(k=>!_r13g2_own(value,k))||
    Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))
    throw new Error("Invalid "+at+" fields");
}
function typeOf(v) {
  if(Number.isSafeInteger(v)) return "int";
  if(typeof v==="boolean") return "bool";
  if(typeof v==="string") return "string";
  throw new Error("Expected a safe integer, boolean or string");
}
function requireType(actual,expected,at) {
  if(actual!==expected) throw new Error(at+" expects "+expected+", got "+actual);
}
const typed=(type,run)=>({type,run});
const checkedInt=n=>{
  if(!Number.isSafeInteger(n)) throw new Error("Integer overflow in contract expression");
  return n===0?0:n;
};
function expression(e,env,depth=0) {
  if(depth>128) throw new Error("Contract expression nesting exceeds 128");
  if(!record(e)||typeof e.op!=="string") throw new Error("Expected a contract expression");
  const sub=x=>expression(x,env,depth+1);
  if(e.op==="literal") {
    shape(e,["op","value"],[],"literal");
    return typed(typeOf(e.value),()=>e.value===0?0:e.value);
  }
  if(e.op==="var") {
    shape(e,["op","name"],[],"variable");
    if(!env.has(e.name)) throw new Error("Unknown contract variable: "+e.name);
    return typed(env.get(e.name),args=>args[e.name]);
  }
  if(e.op==="if") {
    shape(e,["op","when","then","else"],[],"conditional expression");
    const w=sub(e.when),a=sub(e.then),b=sub(e.else);
    requireType(w.type,"bool","if");requireType(b.type,a.type,"if branches");
    return typed(a.type,args=>w.run(args)?a.run(args):b.run(args));
  }
  shape(e,["op","args"],[],"operator");
  if(!Array.isArray(e.args)) throw new Error("Operator args must be an array");
  const a=e.args.map(sub);
  const arity=n=>{if(a.length!==n)throw new Error(e.op+" expects "+n+" arguments");};
  const each=t=>a.forEach(x=>requireType(x.type,t,e.op));
  if(e.op==="not"||e.op==="to-string") {
    arity(1);if(e.op==="not")each("bool");
    return typed(e.op==="not"?"bool":"string",args=>e.op==="not"?!a[0].run(args):String(a[0].run(args)));
  }
  arity(2);
  if(e.op==="and"||e.op==="or") {
    each("bool");
    return typed("bool",args=>e.op==="and"?a[0].run(args)&&a[1].run(args):a[0].run(args)||a[1].run(args));
  }
  if(e.op==="eq"||e.op==="ne") {
    requireType(a[1].type,a[0].type,e.op);
    return typed("bool",args=>e.op==="eq"?a[0].run(args)===a[1].run(args):a[0].run(args)!==a[1].run(args));
  }
  const arithmetic={add:(x,y)=>checkedInt(x+y),sub:(x,y)=>checkedInt(x-y),mul:(x,y)=>checkedInt(x*y)};
  const comparison={lt:(x,y)=>x<y,lte:(x,y)=>x<=y,gt:(x,y)=>x>y,gte:(x,y)=>x>=y};
  if(_r13g2_own(arithmetic,e.op)||_r13g2_own(comparison,e.op)) {
    each("int");const numeric=_r13g2_own(arithmetic,e.op);
    const f=numeric?arithmetic[e.op]:comparison[e.op];
    return typed(numeric?"int":"bool",args=>f(a[0].run(args),a[1].run(args)));
  }
  throw new Error("Unknown contract operator: "+e.op);
}
function outcome(o,env,resultType,depth=0) {
  if(depth>128) throw new Error("Contract outcome nesting exceeds 128");
  if(!record(o))throw new Error("Expected a contract outcome");
  if(o.kind==="return") {
    shape(o,["kind","value"],[],"return");
    const value=expression(o.value,env);
    requireType(value.type,resultType,"return");
    return args=>({kind:"return",value:value.run(args)});
  }
  if(o.kind==="throw") {
    shape(o,["kind","name","message"],[],"throw");
    if(typeof o.name!=="string"||!o.name||typeof o.message!=="string")
      throw new Error("Expected a portable error name and message");
    return ()=>({kind:"throw",name:o.name,message:o.message});
  }
  if(o.kind==="if") {
    shape(o,["kind","when","then","else"],[],"conditional outcome");
    const w=expression(o.when,env),a=outcome(o.then,env,resultType,depth+1),b=outcome(o.else,env,resultType,depth+1);
    requireType(w.type,"bool","outcome if");
    return args=>w.run(args)?a(args):b(args);
  }
  throw new Error("Unknown contract outcome: "+o.kind);
}

export function compileContract(contract,{maxCases=100000}={}) {
  shape(contract,["schema","operations"],[],"contract");
  if(contract.schema!=="gs-code/contract-v1"||!Array.isArray(contract.operations)||!contract.operations.length)
    throw new Error("Expected gs-code/contract-v1 with operations");
  if(!Number.isSafeInteger(maxCases)||maxCases<1)throw new Error("Invalid case budget");
  const ids=new Set(),cases=[];
  for(const operation of contract.operations) {
    shape(operation,["id","inputs","resultType","before"],["after"],"operation");
    const {id,inputs,resultType}=operation;
    if(!identifier(id)||ids.has(id)||!Array.isArray(inputs)||!_r13g2_types.has(resultType))
      throw new Error("Invalid or duplicate contract operation: "+id);
    ids.add(id);
    const env=new Map();
    let count=1;
    for(const input of inputs) {
      shape(input,["name","type","values"],[],"input");
      const {name,type,values}=input;
      if(!identifier(name)||env.has(name)||!_r13g2_types.has(type)||!Array.isArray(values)||!values.length)
        throw new Error("Invalid or duplicate contract input: "+name);
      env.set(name,type);
      for(const v of values) requireType(typeOf(v),type,name);
      if(new Set(values).size!==values.length)throw new Error("Duplicate domain value: "+name);
      count*=values.length;
      if(!Number.isSafeInteger(count)||count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    }
    if(count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    const before=outcome(operation.before,env,resultType);
    const after=_r13g2_own(operation,"after")?outcome(operation.after,env,resultType):null;
    // Iterative mixed-radix expansion; no recursion over the number of inputs.
    for(let i=0;i<count;i++) {
      let n=i;
      const pairs=inputs.map(x=>{
        const value=x.values[n%x.values.length];n=Math.floor(n/x.values.length);
        return [x.name,value===0?0:value];
      });
      const args=Object.fromEntries(pairs);
      const caseId=id+":"+hashObject(args);
      cases.push({id:caseId,operation:id,args,before:before(args),...(after?{after:after(args)}:{})});
    }
  }
  cases.sort((a,b)=>_r13g2_cmp(a.id,b.id));
  const body={schema:"gs-code/contract-plan-v1",contractHash:hashObject(contract),cases};
  return {...body,planHash:hashObject(body)};
}
export function verifyContract(before,after,contract,baseline,candidate,options) {
  const plan=compileContract(contract,options);
  for(const receipt of [baseline,candidate])
    if(receipt?.planHash!==plan.planHash)throw new Error("Observations do not match the contract plan");
  const oracle={schema:"gs-code/oracle-v1",scenarios:plan.cases.map(({id,before,after})=>({id,before,...(after?{after}:{})}))};
  const report=verifyBehavior(before,after,oracle,baseline,candidate);
  const byId=new Map(plan.cases.map(c=>[c.id,c]));
  return {...report,schema:"gs-code/contract-verification-v1",planHash:plan.planHash,
    contractHash:plan.contractHash,caseCount:plan.cases.length,
    cases:report.cases.map(c=>({...c,operation:byId.get(c.id).operation,args:byId.get(c.id).args})),
    scope:"Finite declared domains and externally supplied observations; not a proof over arbitrary inputs."};
}

// Runners receive inputs only, not the expected outcomes. The hashes bind
// data to a snapshot and plan; they are not signatures or execution attestation.
export function contractRequest(plan) {
  if(plan?.schema!=="gs-code/contract-plan-v1"||!Array.isArray(plan.cases))
    throw new Error("Expected a compiled contract plan");
  const {planHash,...body}=plan;
  if(hashObject(body)!==planHash)throw new Error("Contract plan fingerprint mismatch");
  return {schema:"gs-code/contract-request-v1",planHash,
    cases:plan.cases.map(({id,operation,args})=>({id,operation,args:structuredClone(args)}))};
}
export function contractReceipt(graph,plan,scenarios) {
  assertSnapshot(graph);
  const request=contractRequest(plan);
  if(!Array.isArray(scenarios))throw new Error("Observations must be an array");
  return {schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,
    planHash:request.planHash,scenarios:structuredClone(scenarios)};
}

export function resolveBindings(graph,contract,bindings) {
  assertSnapshot(graph);
  if(bindings?.schema!=="gs-code/contract-bindings-v1"||!Array.isArray(bindings.operations))
    throw new Error("Expected gs-code/contract-bindings-v1");
  const operations=new Set(contract.operations.map(o=>o.id));
  const byOperation=new Map();
  for(const binding of bindings.operations) {
    if(!operations.has(binding?.id)||byOperation.has(binding.id)||
       !Array.isArray(binding.targets)||!binding.targets.length)
      throw new Error("Invalid or duplicate binding: "+binding?.id);
    const seen=new Set();
    const targets=binding.targets.map(target=>{
      if(!target||typeof target.file!=="string"||typeof target.name!=="string"||
         Object.keys(target).some(k=>!["file","name","category","ordinal"].includes(k))||
         (target.category!==undefined&&typeof target.category!=="string")||
         (target.ordinal!==undefined&&(!Number.isSafeInteger(target.ordinal)||target.ordinal<0)))
        throw new Error("Invalid source binding target");
      const key=hashObject(target);
      if(seen.has(key))throw new Error("Duplicate binding target");
      seen.add(key);
      const matches=graph.nodes.filter(n=>n.file===target.file&&n.name===target.name&&
        (target.category===undefined||n.category===target.category)&&
        (target.ordinal===undefined||n.ordinal===target.ordinal));
      return {target,status:matches.length===1?"resolved":matches.length?"ambiguous":"missing",
        nodes:matches};
    });
    byOperation.set(binding.id,targets);
  }
  return [...operations].sort().map(id=>({id,targets:byOperation.get(id)??[],
    status:byOperation.has(id)&&byOperation.get(id).every(t=>t.status==="resolved")?"resolved":"unresolved"}));
}
function assessChangedSeeds(graph,delta,side) {
  const before=side==="before";
  const changed=[...delta.modifiedNodes.map(n=>n[side]),...(before?delta.removedNodes:delta.addedNodes)];
  const ids=new Set(graph.nodes.map(n=>n.id));
  const detailed=changed.filter(n=>n.category!=="file");
  const detailedFiles=new Set(detailed.map(n=>n.file));
  const seeds=new Set([...detailed,...changed.filter(n=>n.category==="file"&&!detailedFiles.has(n.file))].map(n=>n.id));
  for(const edge of before?delta.removedEdges:delta.addedEdges) if(ids.has(edge.from)) seeds.add(edge.from);
  return [...seeds].filter(id=>ids.has(id));
}
function assessEvidence(graph,delta,bindings,side) {
  const seeds=assessChangedSeeds(graph,delta,side);
  const byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const reached=traverse(graph,seeds,"dependents");
  const calls=traverse({...graph,edges:graph.edges.filter(e=>e.kind==="calls")},seeds,"dependents");
  const affected=affectedNodes(graph,seeds);
  function pathTo(id) {
    const reachable=calls.has(id)?calls:reached;
    if(!reachable.has(id))return null;
    const steps=[];
    let cursor=reachable.get(id);
    while(cursor) {
      steps.push({node:byId.get(cursor.id),...(cursor.edge?{edge:cursor.edge}:{})});
      cursor=cursor.via===undefined?undefined:reachable.get(cursor.via);
    }
    return steps.reverse();
  }
  return new Map(bindings.map(binding=>[binding.id,{
    status:binding.status,
    targets:binding.targets.map(target=>({...target,paths:target.nodes.map(n=>({
      nodeId:n.id,affected:affected.has(n.id),path:pathTo(n.id)
    }))}))
  }]));
}
export function assessContractChange(before,after,contract,baseline,candidate,beforeBindings,afterBindings=beforeBindings) {
  const verification=verifyContract(before,after,contract,baseline,candidate);
  const impact=compare(before,after);
  const a=resolveBindings(before,contract,beforeBindings),b=resolveBindings(after,contract,afterBindings);
  const oldEvidence=assessEvidence(before,impact,a,"before"),newEvidence=assessEvidence(after,impact,b,"after");
  const cases=new Map();
  for(const c of verification.cases) {
    if(!cases.has(c.operation))cases.set(c.operation,[]);
    cases.get(c.operation).push(c);
  }
  const operations=[...cases].map(([id,checks])=>({
    id,caseCount:checks.length,
    failedCases:checks.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed").map(c=>c.id),
    missingCases:checks.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing").map(c=>c.id),
    before:oldEvidence.get(id),after:newEvidence.get(id)
  }));
  const unresolved=operations.filter(o=>o.before.status!=="resolved"||o.after.status!=="resolved").map(o=>o.id);
  const status=execFileSync(contractAssessmentElf,["assessment-status",verification.status,String(unresolved.length)],{encoding:"utf8",env:{PATH:""}}).trim();
  return {schema:"gs-code/contract-assessment-v1",status,verification,impact,operations,unresolved,
    bindingHashes:{before:hashObject(beforeBindings),after:hashObject(afterBindings)},
    scope:"Declared finite cases; dependency paths are source evidence, not a proof of runtime causation or full coverage."};
}

// Consolidated R6: behavior.mjs
// Compare independently specified, finite behavior scenarios against execution
// observations bound to exact source snapshots. This does not execute target code
// or infer expected behavior from an existing implementation.

function index(items,description) {
  if(!Array.isArray(items)) throw new Error(description+" must be an array");
  const map=new Map();
  for(const item of items) {
    if(!item||typeof item.id!=="string"||!item.id.trim()||map.has(item.id))
      throw new Error(description+" contains a missing or duplicate scenario ID");
    map.set(item.id,item);
  }
  return map;
}
function isOutcome(o) {
  return o && typeof o==="object" && (o.kind==="return"&&Object.hasOwn(o,"value")||
    o.kind==="throw"&&typeof o.name==="string"&&typeof o.message==="string");
}
function same(a,b) {return isDeepStrictEqual(canonical(a),canonical(b));}
export function verifyBehavior(before,after,oracle,baseline,candidate) {
  assertSnapshot(before);assertSnapshot(after);
  if(oracle?.schema!=="gs-code/oracle-v1") throw new Error("Expected gs-code/oracle-v1");
  const scenarios=index(oracle.scenarios,"Oracle scenarios");
  if(!scenarios.size) throw new Error("Oracle contains no scenarios");
  for(const s of scenarios.values())
    if(!isOutcome(s.before)||Object.hasOwn(s,"after")&&!isOutcome(s.after))
      throw new Error("Invalid expected outcome: "+s.id);
  const receipts=[[baseline,before,"Baseline"],[candidate,after,"Candidate"]];
  const maps=receipts.map(([receipt,graph,label])=>{
    if(receipt?.schema!=="gs-code/observations-v1"||receipt.snapshotHash!==graph.snapshotHash)
      throw new Error(label+" observations do not match the source snapshot");
    const m=index(receipt.scenarios,label+" observations");
    for(const item of m.values()) {
      if(!scenarios.has(item.id)) throw new Error(label+" contains an undeclared scenario: "+item.id);
      if(!isOutcome(item.outcome)) throw new Error(label+" contains an invalid outcome: "+item.id);
    }
    return m;
  });
  const [old,newer]=maps;
  const cases=[...scenarios.values()].sort((a,b)=>a.id.localeCompare(b.id,"en")).map(s=>{
    const a=old.get(s.id)?.outcome,b=newer.get(s.id)?.outcome;
    const expectedAfter=Object.hasOwn(s,"after")?s.after:s.before;
    const baselineStatus=a===undefined?"missing":same(a,s.before)?"passed":"failed";
    const candidateStatus=b===undefined?"missing":same(b,expectedAfter)?"passed":"failed";
    return {id:s.id,mode:Object.hasOwn(s,"after")?"specified-change":"preserve",
      baselineStatus,candidateStatus,expectedBefore:s.before,expectedAfter,
      ...(a===undefined?{}:{observedBefore:a}),...(b===undefined?{}:{observedAfter:b})};
  });
  const failures=cases.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed");
  const missing=cases.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing");
  const compilerErrors=[...before.diagnostics,...after.diagnostics].filter(d=>d.category==="Error");
  return {schema:"gs-code/behavior-v1",before:before.snapshotHash,after:after.snapshotHash,
    status:failures.length||compilerErrors.length?"failed":missing.length?"incomplete":"passed",
    cases,failures:failures.map(c=>c.id),missing:missing.map(c=>c.id),compilerErrors,
    scope:"only the declared scenarios; observations are supplied by the external runner, not proofs"};
}


// --- merged from src/traversal.mjs (R7) ---
// A shared graph traversal primitive for the single- and dual-snapshot analyzers.
const sorted=xs=>[...new Set(xs)].sort();
function adjacency(edges,reverse=false) {
  const result=new Map();
  for(const edge of edges) {
    const [from,to]=reverse?[edge.to,edge.from]:[edge.from,edge.to];
    if(!result.has(from)) result.set(from,[]);
    result.get(from).push({to,edge});
  }
  return result;
}
// Reusable adjacency indexes let a resident analysis session serve many
// bounded requests without rebuilding graph-wide maps or traversing everything.
export function createTraversalIndex(graph,{select}={}) {
  let forward,reverse;
  function walk(seeds,direction,{maxDepth=Infinity,maxNodes=Infinity,kinds}={}) {
    if(!["dependencies","dependents"].includes(direction))throw new Error("Invalid traversal direction");
    if(!(maxDepth===Infinity||Number.isSafeInteger(maxDepth)&&maxDepth>=0)||
      !(maxNodes===Infinity||Number.isSafeInteger(maxNodes)&&maxNodes>=1))throw new Error("Invalid traversal budget");
    const outgoing=direction==="dependencies";
    const adjacent=select?null:outgoing?(forward??=adjacency(graph.edges)):(reverse??=adjacency(graph.edges,true));
    const neighbors=id=>select?select(outgoing?"from":"to",id).map(edge=>({
      to:outgoing?edge.to:edge.from,edge})):adjacent.get(id)??[];
    const starts=sorted(seeds),initial=starts.slice(0,maxNodes);
    const reached=new Map(initial.map(id=>[id,{id,distance:0}]));
    const queue=[...initial];
    let truncated=initial.length<starts.length;
    const allowed=kinds?new Set(kinds):null;
    for(let i=0;i<queue.length;i++) {
      const id=queue[i],distance=reached.get(id).distance;
      for(const {to,edge} of neighbors(id)) {
        if(allowed&&!allowed.has(edge.kind)||reached.has(to))continue;
        if(distance>=maxDepth||reached.size>=maxNodes){truncated=true;continue;}
        reached.set(to,{id:to,distance:distance+1,via:id,edge});
        queue.push(to);
      }
    }
    return {reached,truncated};
  }
  return {walk};
}
export function traverse(graph,seeds,direction) {
  return createTraversalIndex(graph).walk(seeds,direction).reached;
}
// Shared state-aware impact traversal. A declaration-scoped query stops at
// implicit file ownership, while ordinary file verification remains broad.
export function createImpactIndex(graph,topology) {
  const reverse=topology?topology.reverse:(()=>{
    const rows=adjacency(graph.edges,true);return id=>rows.get(id)??[];
  })();
  const forward=topology?topology.forward:(()=>{
    const rows=adjacency(graph.edges);return id=>rows.get(id)??[];
  })();
  const isFile=topology?topology.isFile:(()=>{
    const files=new Set(graph.nodes.filter(n=>n.category==="file").map(n=>n.id));return id=>files.has(id);
  })();
  const step=topology?topology.step:e=>({from:e.from,to:e.to,kind:e.kind,certainty:e.certainty,
    ...(e.evidence[0]?{evidence:e.evidence[0]}:{})});
  function start({declarationScope=false,evidence=false,onVisit}={}) {
    const initial=new Set(),affected=new Map(),queue=[];
    const inspectedEffects=new Set();
    let cursor=0;
    function add(id,reason) {
      if(affected.has(id))return;
      affected.set(id,evidence?reason:null);queue.push(id);onVisit?.(id);
    }
    function propagateWrites(seed) {
      const pending=[{id:seed,link:null}];
      for(let i=0;i<pending.length;i++) {
        const {id,link}=pending[i];
        if(inspectedEffects.has(id))continue;
        inspectedEffects.add(id);
        for(const {to,edge} of forward(id)) {
          if(edge.kind==="writes") {
            if(affected.has(to))continue;
            let reason;
            if(evidence) {
              const chain=[step(edge)];
              for(let p=link;p;p=p.previous)chain.push(step(p.edge));
              chain.reverse();
              const parent=affected.get(seed);
              reason={id:to,root:parent.root,distance:parent.distance+chain.length,
                reason:"state-write",via:seed,chain};
            }
            add(to,reason);
          } else if(edge.kind==="calls"||edge.kind==="contains") {
            pending.push({id:to,link:evidence?{edge,previous:link}:null});
          }
        }
      }
    }
    function extend(seeds){
      for(const id of seeds){initial.add(id);add(id,{id,root:id,distance:0,reason:"direct"});}
      for(;cursor<queue.length;cursor++){
        const id=queue[cursor],parent=affected.get(id);
        // An import/reference at module scope does not imply every sibling
        // declaration is affected. Explicit file seeds still expand normally.
        if(declarationScope&&isFile(id)&&!initial.has(id))continue;
        for(const {to,edge} of reverse(id)){
          if(affected.has(to)||declarationScope&&edge.kind==="contains"&&isFile(to))continue;
          add(to,evidence?{id:to,root:parent.root,distance:parent.distance+1,
            reason:"dependent",via:id,chain:[step(edge)]}:undefined);
        }
        propagateWrites(id);
      }
      return affected;
    }
    return {extend};
  }
  function walk(seeds,options){return start(options).extend(seeds);}
  // Broad impact is monotone. A file newly discovered in either version
  // extends the existing closure rather than restarting the graph walk.
  // Evidence walks still start from one canonical ordered seed set.
  return {walk,closure:onVisit=>start({onVisit})};
}
export function affectedNodes(graph,seeds) {
  return new Set(createImpactIndex(graph).walk(seeds).keys());
}
