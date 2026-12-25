// Durable content-addressed snapshot blocks. SQLite is the transitional
// transactional byte-object adapter (also used by native program storage).
// The block identities and directory are independent of this physical ABI.
import {DatabaseSync} from "node:sqlite";
import {openSync,closeSync} from "node:fs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {fileURLToPath} from "node:url";
import {digest,hashObject,jsonChunks,assertSnapshot,createSnapshot,snapshotRecordBlocks,snapshotCollectionPaths,snapshotBlockDirectory,snapshotIdentityMode} from "./snapshot.mjs";
import {snapshotMerkleIdentity,snapshotSemanticHeader,snapshotMerkleDirectory} from "./snapshot-merkle.mjs";
// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces src/snapshot-access.mjs.
// Common record access algebra. The resident index and persistent snapshots
// use the same selection and traversal logic; only physical lookup differs.
export const snapshotLookupFields=Object.freeze({
  inputs:["file"],nodes:["id","name","file","owner"],edges:["from","to"],
  effects:["owner"],boundaries:["owner"],"flow.ports":["id","owner"],
  "flow.edges":["from","to"],"flow.boundaries":["owner"],
  "interfaces.facts":["owner","id"],"interfaces.links":["endpoint"],
  "interfaces.checks":["endpoint"]
});
export function recordKeys(collection,field,record){
  if(field==="endpoint"){
    if(collection==="interfaces.links")return [record.consumer,...record.providers];
    if(collection==="interfaces.checks")return [record.consumer,record.provider];
  }
  return typeof record[field]==="string"?[record[field]]:[];
}
export function collectionAt(graph,collection){
  return collection.split(".").reduce((v,k)=>v?.[k],graph);
}
export function graphSummary(graph,sourceCount){
  return {snapshot:graph.snapshotHash,...(graph.snapshotIdentity?{snapshotIdentity:graph.snapshotIdentity}:{}),producer:graph.producer,components:graph.components?.map(c=>({
    id:c.id,provider:c.producer.id,snapshot:c.snapshotHash
  })),
  files:graph.inputs.filter(i=>i.kind==="source").length,capturedSources:sourceCount,
  nodes:graph.nodes.length,edges:graph.edges.length,flowPorts:graph.flow?.ports.length??0,
  interfaces:graph.interfaces?.facts.length??0,compilerErrors:graph.diagnostics.filter(d=>d.category==="Error").length,
  graphBoundaries:graph.boundaries.length,flowBoundaries:graph.flow?.boundaries.length??0};
}
export function residentSnapshotAccess(graph,sources){
  const maps=new Map(),hashes=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  return {
    snapshotHash:graph.snapshotHash,summary:graphSummary(graph,sources.size),
    hasFlow:!!graph.flow,relations:[...new Set(graph.edges.map(e=>e.kind).filter(k=>k!=="contains"))],
    all:collection=>collectionAt(graph,collection)??[],
    select(collection,field,key){
      const identity=collection+":"+field;
      let map=maps.get(identity);
      if(!map){
        map=new Map();
        for(const record of collectionAt(graph,collection)??[])
          for(const value of new Set(recordKeys(collection,field,record))){
            if(!map.has(value))map.set(value,[]);
            map.get(value).push(record);
          }
        maps.set(identity,map);
      }
      return map.get(key)??[];
    },
    sourceHash:file=>hashes.get(file),
    hasSource:file=>sources.has(file),source:file=>sources.get(file),
    materialize:()=>graph,sources:()=>sources
  };
}

import {fragmentIdentity,fragmentDirectorySchema,fragmentCollections,fragmentRoot,fragmentBindingHash,
  fragmentRecordKey,mergeFragmentRuns,partitionFragmentGraph,fragmentBindings,lexicalPort} from "./fragment-snapshot.mjs";
import {assertFlow,flowChangesFromRecords} from "./flow-model.mjs";
import {createImpactIndex} from "./traversal.mjs";
import {compareAccess} from "./change.mjs";
import {assertInterfaces} from "./interfaces.mjs";
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";

// Consolidated zero-libc ELF64 replacing fragment-impact.mjs, fragment-routing.mjs, snapshot-review.mjs.
const snapshotFragmentElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/snapshot-fragment-zero-libc/gs_snapshot_fragment.elf",import.meta.url));
const fragCmp=(a,b)=>a<b?-1:a>b?1:0;
const fragTopologySchema="gs-code/fragment-impact-topology-v1";
const fragRoutingSchema="gs-code/fragment-boundary-routing-v1";
const fragRoutingFields=["externalNodes","externalPorts"];
const fragFail=(tag,m)=>{throw Error(tag+": "+m);};
const fragElf=(...args)=>execFileSync(snapshotFragmentElf,args,{encoding:"utf8",env:{PATH:""}}).trim();
function fragmentTopology(nodes,edges,externalNodes){
  const ids=nodes.map(n=>n.id),endpoints=[...ids,...externalNodes];
  const index=new Map(endpoints.map((id,i)=>[id,i]));
  const kinds=[...new Set(edges.map(e=>e.kind))].sort(fragCmp),kindIndex=new Map(kinds.map((kind,i)=>[kind,i]));
  const arcs=[];
  for(const e of edges){
    const from=index.get(e.from),to=index.get(e.to);
    if(from===undefined||to===undefined)fragFail("GS impact topology","missing edge endpoint");
    arcs.push(from,kindIndex.get(e.kind),to);
  }
  return {schema:fragTopologySchema,nodes:ids,fileIds:nodes.filter(n=>n.category==="file").map(n=>n.id),externalNodes:[...externalNodes],kinds,arcs};
}
function validateFragmentTopology(topology,descriptor,table){
  const {nodes,fileIds,externalNodes,kinds,arcs}=topology??{};
  const ordered=xs=>Array.isArray(xs)&&xs.every((x,i)=>typeof x==="string"&&(i===0||xs[i-1]<x));
  const count=name=>table[name].reduce((n,r)=>n+r.count,0);
  if(topology?.schema!==fragTopologySchema||!ordered(nodes)||!ordered(externalNodes)||!ordered(kinds)||
    !ordered(fileIds)||!fileIds.includes("file:"+descriptor.file)||nodes.length!==count("nodes")||
    fileIds.some(id=>!nodes.includes(id))||externalNodes.length!==descriptor.externalNodes.length||
    externalNodes.some((id,i)=>id!==descriptor.externalNodes[i])||!Array.isArray(arcs)||arcs.length!==count("edges")*3)
    fragFail("GS impact topology","invalid fragment topology");
  const endpoints=[...nodes,...externalNodes];
  if(new Set(endpoints).size!==endpoints.length)fragFail("GS impact topology","duplicate topology endpoint");
  let previous;
  for(let i=0;i<arcs.length;i+=3){
    const [a,k,b]=[arcs[i],arcs[i+1],arcs[i+2]];
    if(!Number.isSafeInteger(a)||a<0||a>=endpoints.length||!Number.isSafeInteger(b)||b<0||b>=endpoints.length||
      !Number.isSafeInteger(k)||k<0||k>=kinds.length)fragFail("GS impact topology","invalid topology arc");
    const key=fragmentRecordKey("edges",{from:endpoints[a],kind:kinds[k],to:endpoints[b]});
    if(previous!==undefined&&key<=previous)fragFail("GS impact topology","unordered topology arcs");
    previous=key;
  }
  return topology;
}
function indexFragmentTopology(topology,onExpand){
  let forward,reverse;
  const add=(map,id,entry)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(entry);};
  function expand(){
    if(forward)return;
    forward=new Map();reverse=new Map();
    const endpoints=[...topology.nodes,...topology.externalNodes];
    for(let p=0;p<topology.arcs.length;p+=3){
      const from=endpoints[topology.arcs[p]],kind=topology.kinds[topology.arcs[p+1]],to=endpoints[topology.arcs[p+2]];
      const edge={from,kind,to,key:fragmentRecordKey("edges",{from,kind,to}),ordinal:p/3};
      add(forward,from,{to,edge});add(reverse,to,{to:from,edge});
    }
    onExpand?.();
  }
  return {nodes:topology.nodes,fileIds:topology.fileIds,externalNodes:topology.externalNodes,edgeCount:topology.arcs.length/3,
    neighbors(id,outgoing){expand();return (outgoing?forward:reverse).get(id)??[];}};
}
function fragLocate(blocks,ordinal,read){
  for(const block of blocks){
    if(ordinal<block.count)return read(block)[ordinal];
    ordinal-=block.count;
  }
  fragFail("GS impact topology","record ordinal outside topology");
}
function fragOrdinalOf(ids,id){
  let lo=0,hi=ids.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(ids[mid]<id)lo=mid+1;else hi=mid;}
  return ids[lo]===id?lo:-1;
}
function createFragmentImpactDomain(fragments,getPart,router,read,absent){
  const byFile=new Map(fragments.map((f,i)=>[f.file,i])),parts=new Map(),forward=new Map(),reverse=new Map();
  function part(i){
    if(parts.has(i))return parts.get(i);
    const p=getPart(i);
    for(const id of p.index.nodes)router.remember(id,i);
    parts.set(i,p);return p;
  }
  function ownerOf(id){
    if(absent.has(id))return undefined;
    const i=router.ownerOf(id);
    if(i!==undefined&&fragOrdinalOf(part(i).index.nodes,id)<0)fragFail("GS impact topology","boundary owner does not contain declaration");
    return i;
  }
  function neighbors(id,outgoing){
    const cache=outgoing?forward:reverse;
    if(cache.has(id))return cache.get(id);
    if(ownerOf(id)===undefined)return [];
    const row=[];
    for(const i of router.rows(id)){
      const p=part(i);
      for(const entry of p.index.neighbors(id,outgoing)){
        router.observeEdge(entry.edge,i);
        row.push({to:entry.to,edge:{...entry.edge,table:p.table}});
      }
    }
    row.sort((a,b)=>fragCmp(a.edge.key,b.edge.key));
    cache.set(id,row);return row;
  }
  const fileOf=id=>{const i=ownerOf(id);return i===undefined?undefined:fragments[i].file;};
  const isFile=id=>{const i=ownerOf(id);return i!==undefined&&part(i).index.fileIds.includes(id);};
  const node=id=>{
    const i=ownerOf(id);if(i===undefined)return undefined;
    const p=part(i),r=fragLocate(p.table.nodes,fragOrdinalOf(p.index.nodes,id),read);
    if(r?.id!==id||r.file!==p.file)fragFail("GS impact topology","node ordinal mismatch");
    return structuredClone(r);
  };
  const step=edge=>{
    const r=fragLocate(edge.table.edges,edge.ordinal,read);
    if(r?.from!==edge.from||r?.to!==edge.to||r?.kind!==edge.kind)fragFail("GS impact topology","edge ordinal mismatch");
    return structuredClone({from:r.from,to:r.to,kind:r.kind,certainty:r.certainty,...(r.evidence[0]?{evidence:r.evidence[0]}:{})});
  };
  const impact=createImpactIndex(null,{forward:id=>neighbors(id,true),reverse:id=>neighbors(id,false),isFile,step});
  return {files:[...byFile.keys()],hasNode:id=>ownerOf(id)!==undefined,fileOf,node,impact,
    *nodesInFiles(files){for(const file of files){const i=byFile.get(file);if(i!==undefined)yield* part(i).index.nodes;}}};
}
const fragBoundaryKeys=(fragments,field)=>[...new Set(fragments.flatMap(f=>f[field]))].sort();
const fragOrderHash=fragments=>hashObject(fragments.map(f=>f.file));
function boundaryRouting(fragments,nodeOwners,portOwners){
  const routes={schema:fragRoutingSchema,fileOrderHash:fragOrderHash(fragments)};
  for(const [field,local] of [[fragRoutingFields[0],nodeOwners],[fragRoutingFields[1],portOwners]]){
    const keys=fragBoundaryKeys(fragments,field);
    routes[field]={keysHash:hashObject(keys),owners:keys.map(id=>{
      const owner=local.get(id);
      if(!Number.isSafeInteger(owner)||owner<0||owner>=fragments.length||fragments[owner][field].includes(id))
        fragFail("GS fragment routing","invalid boundary owner");
      return owner;
    })};
  }
  return routes;
}
function validateBoundaryRouting(routes,fragments){
  if(routes?.schema!==fragRoutingSchema||routes.fileOrderHash!==fragOrderHash(fragments))
    fragFail("GS fragment routing","invalid boundary routing domain");
  const result={};
  for(const field of fragRoutingFields){
    const keys=fragBoundaryKeys(fragments,field),row=routes[field];
    if(row?.keysHash!==hashObject(keys)||!Array.isArray(row.owners)||row.owners.length!==keys.length)
      fragFail("GS fragment routing","invalid boundary routing membership");
    const owners=new Map();
    for(let i=0;i<keys.length;i++){
      const owner=row.owners[i],id=keys[i];
      if(!Number.isSafeInteger(owner)||owner<0||owner>=fragments.length||fragments[owner][field].includes(id))
        fragFail("GS fragment routing","invalid boundary routing owner");
      owners.set(id,owner);
    }
    result[field]=owners;
  }
  return result;
}
function createFragmentRouter(fragments,field,loadOwners,locate){
  const byFile=new Map(),external=[],foreign=new Map(),local=new Map(),missing=new Set();
  let boundary;
  for(let i=0;i<fragments.length;i++){
    const f=fragments[i];byFile.set(f.file,i);external.push(new Set(f[field]));
    for(const id of f[field]){if(!foreign.has(id))foreign.set(id,[]);foreign.get(id).push(i);}
  }
  function remember(id,owner){
    if(!Number.isSafeInteger(owner)||!fragments[owner]||external[owner].has(id))fragFail("GS fragment routing","nonlocal ownership hint");
    if(missing.has(id))fragFail("GS fragment routing","previously absent local ownership");
    const prior=local.get(id),expected=boundary?.get(id);
    if(prior!==undefined&&prior!==owner||expected!==undefined&&expected!==owner)fragFail("GS fragment routing","conflicting local ownership");
    local.set(id,owner);return owner;
  }
  function ownerOf(id){
    if(local.has(id))return local.get(id);
    if(missing.has(id))return undefined;
    if(foreign.has(id)){
      boundary??=loadOwners()??new Map();
      const owner=boundary.get(id);if(owner!==undefined)return remember(id,owner);
    }
    const owner=locate(id,external);
    if(owner!==undefined)return remember(id,owner);
    missing.add(id);return undefined;
  }
  const observeRecord=record=>{const owner=byFile.get(record.file);if(owner===undefined)fragFail("GS fragment routing","unknown record file");remember(record.id,owner);};
  const observeEdge=(edge,row)=>{for(const id of [edge.from,edge.to])if(!external[row].has(id))remember(id,row);};
  const observeEvidence=edge=>{for(const file of new Set(edge.evidence.map(e=>e.file))){const row=byFile.get(file);if(row===undefined)fragFail("GS fragment routing","unknown evidence file");observeEdge(edge,row);}};
  const rows=id=>{const owner=ownerOf(id);return owner===undefined?[]:[owner,...(foreign.get(id)??[])];};
  return {ownerOf,remember,observeRecord,observeEdge,observeEvidence,rows};
}
function fragSealReport(report){
  let bytes=0;
  const seen=new WeakSet(),pending=[report];
  while(pending.length){
    const value=pending.pop();
    if(typeof value==="string"){bytes+=24+value.length*2;continue;}
    if(value===null||typeof value!=="object"){bytes+=8;continue;}
    if(seen.has(value)){bytes+=8;continue;}
    seen.add(value);bytes+=64;
    if(Array.isArray(value)){bytes+=value.length*8;for(const child of value)pending.push(child);}
    else for(const [key,child] of Object.entries(value)){bytes+=24+key.length*2;pending.push(child);}
    Object.freeze(value);
  }
  return bytes;
}
function createSnapshotReviewCache(resources){
  const entries=new Map();
  let estimatedBytes=0,hits=0,misses=0,builds=0,evictions=0,bypasses=0,failures=0,computeNs=0,savedNs=0,closed=false;
  const remove=key=>{const entry=entries.get(key);if(entry){entries.delete(key);estimatedBytes-=entry.bytes;}};
  const resource=nativeResourceClient(resources,"snapshot-review",target=>{
    while(estimatedBytes>target&&entries.size){remove(entries.keys().next().value);evictions++;}
    return estimatedBytes;
  });
  function review(before,after){
    if(closed)throw Error("Snapshot review cache closed");
    const key=fragElf("review-key",before.snapshotHash,after.snapshotHash);
    return resource.run(()=>{
      const entry=entries.get(key);
      if(entry){hits++;entries.delete(key);entries.set(key,entry);savedNs+=entry.costNs;resource.observe(entry.costNs);return entry.report;}
      misses++;const started=performance.now();
      let report,bytes;
      try{report=compareAccess(before,after);bytes=fragSealReport(report)+key.length*2+256;}
      catch(error){failures++;throw error;}
      const costNs=Math.max(0,Math.round((performance.now()-started)*1e6));
      builds++;computeNs+=costNs;
      if(fragElf("review-policy",String(bytes),String(resources.budget()),String(estimatedBytes))==="bypass"){bypasses++;return report;}
      entries.set(key,{report,bytes,costNs});estimatedBytes+=bytes;
      resource.update(estimatedBytes);resource.observe(costNs);
      return report;
    });
  }
  return Object.freeze({review,stats:()=>({entries:entries.size,estimatedBytes,hits,misses,builds,evictions,bypasses,failures,computeNs,savedNs}),
    close(){if(!closed){closed=true;entries.clear();estimatedBytes=0;resource.close();}}});
}

const schema="gs-code/snapshot-block-directory-v1",hashRE=/^[a-f0-9]{64}$/;
// The semantic identity is unchanged. Pages are a physical representation
// of the original ordered descriptors, with an inline single-page form.
const pagedDirectorySchema="gs-code/snapshot-fragment-directory-v2";
const fragmentPageSchema="gs-code/snapshot-fragment-page-v1",pageCapacity=16;
const encode=value=>Buffer.from([...jsonChunks(value)].join(""),"utf8");
const fail=message=>{throw new Error("GS snapshot store: "+message);};
const at=(object,path,value)=>{
  const keys=path.split(".");
  let owner=object;
  for(const key of keys.slice(0,-1))owner=owner[key];
  owner[keys.at(-1)]=value;
};
// Double hashing over exact UTF-16 field/value keys. Bloom filters are
// disposable routing metadata: every candidate is tested against the
// decoded, SHA-256-verified record, never accepted by filter membership.
function pair(field,value){
  let a=2166136261,b=0x9e3779b9;
  for(const text of [field,"\u0000",value])for(let i=0;i<text.length;i++){
    const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);
  }
  return [a>>>0,(b|1)>>>0];
}
function bits(bytes,[a,b],write){
  const n=bytes.length*8;
  for(let i=0;i<6;i++){
    const bit=((a+Math.imul(i,b))>>>0)%n,offset=bit>>>3,mask=1<<(bit&7);
    if(write)bytes[offset]|=mask;
    else if(!(bytes[offset]&mask))return false;
  }
  return true;
}
function routing(collection,records){
  const fields=snapshotLookupFields[collection]??[],keys=new Map();
  for(const record of records)for(const field of fields)for(const key of recordKeys(collection,field,record)){
    if(!keys.has(field))keys.set(field,new Set());
    keys.get(field).add(key);
  }
  const count=[...keys.values()].reduce((n,s)=>n+s.size,0);
  if(!count)return undefined;
  const buffer=Buffer.alloc(Math.max(32,Math.ceil(count*14/8)));
  for(const [field,values] of keys)for(const key of values)bits(buffer,pair(field,key),true);
  return buffer.toString("base64");
}
export function openSnapshotStore(filename,{cacheBytes=16*1024*1024,sharedViews=false,resources=sharedViews?nativeResources:false}={}){
  if(!Number.isSafeInteger(cacheBytes)||cacheBytes<0)fail("invalid cache budget");
  // Source snapshots may contain private application data. Preserve an
  // existing file's permissions; a new local database is owner-private.
  if(filename!==":memory:"){
    try{closeSync(openSync(filename,"wx",0o600));}
    catch(error){if(error.code!=="EEXIST")throw error;}
  }
  const db=new DatabaseSync(filename);
  let closed=false;
  try{
    db.exec("PRAGMA busy_timeout=30000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS gs_snapshot_meta (id INTEGER PRIMARY KEY CHECK(id=1), format TEXT NOT NULL);
      INSERT OR IGNORE INTO gs_snapshot_meta VALUES (1,'gs-code/snapshot-store-v1');
      CREATE TABLE IF NOT EXISTS gs_snapshot_objects (
        hash TEXT PRIMARY KEY, raw_bytes INTEGER NOT NULL, data BLOB NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS gs_snapshot_roots (
        snapshot TEXT PRIMARY KEY, directory TEXT NOT NULL REFERENCES gs_snapshot_objects(hash)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS gs_snapshot_capture_cache (
        key TEXT PRIMARY KEY, snapshot TEXT NOT NULL REFERENCES gs_snapshot_roots(snapshot),
        receipt_hash TEXT NOT NULL, raw_bytes INTEGER NOT NULL, data BLOB NOT NULL
      ) WITHOUT ROWID;
    `);
    if(db.prepare("SELECT format FROM gs_snapshot_meta WHERE id=1").get()?.format!=="gs-code/snapshot-store-v1")
      fail("unsupported format");
  }catch(error){db.close();throw error;}
  const object=db.prepare("SELECT raw_bytes,data FROM gs_snapshot_objects WHERE hash=?");
  const exists=db.prepare("SELECT raw_bytes FROM gs_snapshot_objects WHERE hash=?");
  const insert=db.prepare("INSERT INTO gs_snapshot_objects(hash,raw_bytes,data) VALUES (?,?,?)");
  const root=db.prepare("SELECT directory FROM gs_snapshot_roots WHERE snapshot=?");
  const addRoot=db.prepare("INSERT INTO gs_snapshot_roots(snapshot,directory) VALUES (?,?)");
  const assertOpen=()=>{if(closed)fail("closed");};
  const captureRow=db.prepare("SELECT snapshot,receipt_hash,raw_bytes,data FROM gs_snapshot_capture_cache WHERE key=?");
  const putCapture=db.prepare(`INSERT INTO gs_snapshot_capture_cache(key,snapshot,receipt_hash,raw_bytes,data)
    VALUES (?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET snapshot=excluded.snapshot,
    receipt_hash=excluded.receipt_hash,raw_bytes=excluded.raw_bytes,data=excluded.data`);
  function readCapture(key){
    assertOpen();if(!hashRE.test(key))fail("invalid capture key");
    const row=captureRow.get(key);
    if(!row)return undefined;
    let raw;
    try{raw=inflateRawSync(row.data,{maxOutputLength:row.raw_bytes});}
    catch{fail("capture receipt decompression failed");}
    if(raw.length!==row.raw_bytes||digest(raw)!==row.receipt_hash)fail("capture receipt fingerprint mismatch");
    return {snapshot:row.snapshot,receiptHash:row.receipt_hash,receipt:JSON.parse(raw.toString("utf8"))};
  }
  function rememberCapture(key,snapshot,receipt){
    assertOpen();if(!hashRE.test(key)||!hashRE.test(snapshot)||!root.get(snapshot))fail("invalid capture binding");
    const raw=encode(receipt),hash=digest(raw),data=deflateRawSync(raw,{level:3});
    // One replaceable acceleration receipt per logical manifest and scheme.
    // Old snapshot roots and their byte objects are unchanged.
    putCapture.run(key,snapshot,hash,raw.length,data);
    return {hash,rawBytes:raw.length,storedBytes:data.length};
  }

  const cache=new Map();let cachedBytes=0;
  function reclaimDecoded(target){
    while(cachedBytes>target&&cache.size){
      const key=cache.keys().next().value;
      cachedBytes-=cache.get(key).bytes;cache.delete(key);
    }
    return cachedBytes;
  }
  // Account the reconstructible decoded cache in the same resource
  // pool as compiler owners when a pool is supplied. Raw byte size is
  // the existing cache weight, not a measurement of JS object heap.
  const decodeResource=nativeResourceClient(resources,"snapshot-decode",reclaimDecoded);
  const reviewCache=sharedViews&&resources!==false?createSnapshotReviewCache(resources??nativeResources):undefined;
  const ownedViews=new WeakSet();
  const counters={objectsRead:0,rawBytesRead:0,storedBytesRead:0,cacheHits:0,viewBuilds:0,viewHits:0,
    materializationBuilds:0,materializationHits:0,directoryObjectsRead:0,directoryRawBytesRead:0,fragmentRouteBuilds:0,fragmentRouteHits:0,impactTopologyReads:0,impactTopologyBytes:0,impactTopologyBuilds:0,impactTopologyHits:0,impactLegacyBuilds:0,impactAdjacencyBuilds:0,impactWitnessReads:0,impactWitnessBytes:0,
    boundaryRoutingReads:0,boundaryRoutingBytes:0,flowRoutedEdgeBlocks:0,flowRoutedPortBlocks:0,flowSharedCandidateRows:0,flowOwnerSearchBlocks:0,impactOwnerSearchBlocks:0,
    flowSeedPortHints:0,flowSeedEdgeHints:0,flowPortFactsReused:0};
  // Views own decoded immutable directory and routing structures. The
  // weak registry never extends a pinned root's lifetime. Each caller
  // still receives detached mutable summary/relations and record results.
  const views=new Map(),materializedViews=new WeakMap(),fragmentViews=new WeakMap();
  const pageViews=new Map(),pageMembership=new WeakMap(),fragmentRoutes=new WeakMap();
  const pageRegistry=new FinalizationRegistry(({hash,entry})=>{
    if(pageViews.get(hash)===entry)pageViews.delete(hash);
  });
  const viewRegistry=new FinalizationRegistry(({snapshot,entry})=>{
    if(views.get(snapshot)===entry)views.delete(snapshot);
  });
  function load(hash){
    assertOpen();
    if(!hashRE.test(hash))fail("invalid object identity");
    if(cache.has(hash)){
      const entry=cache.get(hash);cache.delete(hash);cache.set(hash,entry);counters.cacheHits++;
      decodeResource.run(()=>decodeResource.update(cachedBytes));
      return entry.value;
    }
    const row=object.get(hash);
    if(!row)fail("missing object "+hash);
    let raw;
    try{raw=inflateRawSync(row.data,{maxOutputLength:row.raw_bytes});}
    catch(error){throw new Error("GS snapshot store: object decompression failed "+hash,{cause:error});}
    if(raw.length!==row.raw_bytes||digest(raw)!==hash)fail("object fingerprint mismatch "+hash);
    const value=JSON.parse(raw.toString("utf8"));
    counters.objectsRead++;counters.rawBytesRead+=raw.length;counters.storedBytesRead+=row.data.length;
    if(raw.length<=cacheBytes){
      reclaimDecoded(cacheBytes-raw.length);
      cache.set(hash,{value,bytes:raw.length});cachedBytes+=raw.length;
      decodeResource.run(()=>decodeResource.update(cachedBytes));
    }
    return value;
  }
  function loadDirectoryObject(hash){
    const reads=counters.objectsRead,bytes=counters.rawBytesRead;
    const value=load(hash);
    counters.directoryObjectsRead+=counters.objectsRead-reads;
    counters.directoryRawBytesRead+=counters.rawBytesRead-bytes;
    return value;
  }
  function readFragmentPage(ref,fresh){
    if(!hashRE.test(ref?.hash)||!Number.isSafeInteger(ref.count)||ref.count<1||ref.count>pageCapacity)
      fail("invalid fragment directory page reference");
    let page=!fresh&&sharedViews?pageViews.get(ref.hash)?.deref():undefined;
    if(!page){
      const value=loadDirectoryObject(ref.hash);
      if(value?.schema!==fragmentPageSchema||!Array.isArray(value.fragments)||!Array.isArray(value.sources)||
        value.fragments.length!==value.sources.length||value.fragments.length!==ref.count||
        value.fragments.some((f,i)=>f.file!==value.sources[i]?.file))fail("invalid fragment directory page");
      page={hash:ref.hash,fragments:value.fragments,sources:value.sources};
      if(sharedViews&&!fresh){
        const entry=new WeakRef(page);pageViews.set(ref.hash,entry);pageRegistry.register(page,{hash:ref.hash,entry});
      }
    }
    if(page.fragments.length!==ref.count)fail("fragment directory page count mismatch");
    for(const f of page.fragments)pageMembership.set(f,page);
    return page;
  }
  function putDirectoryObject(value,stats){
    const bytes=stats.rawBytes,stored=stats.storedBytes;
    const hash=put(value,stats);
    stats.directoryRawBytesWritten+=stats.rawBytes-bytes;
    stats.directoryStoredBytesWritten+=stats.storedBytes-stored;
    return hash;
  }
  function put(value,stats,expectedHash){
    // Only a sealed, internally admitted block can supply expectedHash.
    // Its content has already been verified by the snapshot arena.
    if(expectedHash&&exists.get(expectedHash)){
      stats.reusedObjects++;stats.reusedKnownObjects++;return expectedHash;
    }
    const raw=encode(value),hash=digest(raw),old=exists.get(hash);
    stats.encodedObjects++;
    if(expectedHash&&expectedHash!==hash)fail("admitted block fingerprint mismatch");
    if(old){
      if(old.raw_bytes!==raw.length)fail("object size collision "+hash);
      stats.reusedObjects++;return hash;
    }
    const data=deflateRawSync(raw,{level:3});
    insert.run(hash,raw.length,data);
    stats.newObjects++;stats.rawBytes+=raw.length;stats.storedBytes+=data.length;
    return hash;
  }
  // One directory's routing metadata suffices for sequential refreshes
  // and resumes; no parallel disk index or duplicate record store.
  let priorRoutes=new Map();
  function rememberRoutes(collections){
    priorRoutes=new Map(Object.entries(collections).map(([name,blocks])=>
      [name,new Map(blocks.map(block=>[block.hash,block.filter]))]));
  }
  // Capabilities for immutable fragment references belong to this store
  // instance. A caller cannot substitute an arbitrary block directory.
  const fragmentHandles=new WeakMap();
  function countsFor(fragment){
    return Object.fromEntries(fragmentCollections.map(name=>[name,fragment.collections[name].reduce((n,r)=>n+r.count,0)]));
  }
  function saveFragments({header,fragments,sources,previous}){
    assertOpen();
    if(!(sources instanceof Map))fail("expected captured sources");
    const inputs=new Map(header.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    if(inputs.size!==sources.size)fail("capture source set is incomplete");
    for(const [file,text] of sources)
      if(typeof text!=="string"||inputs.get(file)!==digest(text))fail("captured source mismatch "+file);
    const stats={newObjects:0,reusedObjects:0,rawBytes:0,storedBytes:0,blocks:0,records:0,
      encodedObjects:0,reusedKnownObjects:0,reusedRoutes:0,reusedFragments:0,writtenFragments:0,
      hashedRecords:0,referenceRecords:0,reusedSources:0,encodedSources:0,
      directoryPagesReused:0,directoryPagesEncoded:0,directoryRawBytesWritten:0,directoryStoredBytesWritten:0,
      topologyObjectsWritten:0,topologyObjectsReused:0,topologyRawBytesWritten:0,topologyStoredBytesWritten:0,
      boundaryRoutingObjectsWritten:0,boundaryRoutingObjectsReused:0,boundaryRoutingRawBytesWritten:0,boundaryRoutingStoredBytesWritten:0};
    const previousSources=fragmentViews.get(previous)?.refs,retainedSources=new Map();
    db.exec("BEGIN IMMEDIATE");
    try{
      const nodeIds=new Map(),portIds=new Map(),expressionIds=new Set(),responsePorts=[],fresh=[],pendingTopologies=[];
      const register=(nodes,ports,row)=>{
        for(const id of nodes){
          if(typeof id!=="string"||nodeIds.has(id))fail("duplicate declaration identity");
          nodeIds.set(id,row);
        }
        for(const id of ports){
          if(typeof id!=="string"||portIds.has(id)||expressionIds.has(id))fail("duplicate lexical port identity");
          portIds.set(id,row);
        }
      };
      const admitted=fragments.map((entry,row)=>{
        if(entry.reference){
          const retained=fragmentHandles.get(entry.reference),prior=retained?.descriptor;
          if(!prior||prior.file!==entry.file||prior.sourceHash!==inputs.get(entry.file)||
            !Array.isArray(entry.bindings?.nodes)||!Array.isArray(entry.bindings?.ports)||
            fragmentBindingHash(entry.bindings.nodes,entry.bindings.ports)!==prior.bindingHash)
            fail("invalid retained fragment binding");
          register(entry.bindings.nodes,entry.bindings.ports,row);
          responsePorts.push(...retained.http);
          retainedSources.set(entry.file,retained.source);
          stats.reusedFragments++;
          if(prior.impactTopology)stats.topologyObjectsReused++;
          for(const name of fragmentCollections)for(const ref of prior.collections[name]){
            stats.reusedObjects++;stats.reusedKnownObjects++;stats.reusedRoutes++;
            stats.blocks++;stats.records+=ref.count;stats.referenceRecords+=ref.count;
          }
          return prior;
        }
        const records=entry.records,collections={};
        if(!records)fail("missing fragment data");
        for(const name of fragmentCollections){
          const run=records[name];
          if(!Array.isArray(run))fail("missing fragment collection");
          let last;
          for(const record of run){
            const key=fragmentRecordKey(name,record);
            if(typeof key!=="string"||last!==undefined&&key<=last)fail("unordered fragment collection");
            if(name==="edges"||name==="flow.edges"){
              if(!record.evidence?.length||record.evidence.some(at=>at.file!==entry.file))fail("nonlocal fragment evidence");
            }else if(record.file!==entry.file)fail("nonlocal fragment record");
            last=key;
          }
          collections[name]=[];
          for(const block of snapshotRecordBlocks(run)){
            const hash=put(block,stats),filter=routing(name,block);
            collections[name].push({hash,count:block.length,...(filter?{filter}:{})});
            stats.blocks++;stats.records+=block.length;stats.hashedRecords+=block.length;
          }
        }
        const {nodes,ports,bindingHash,externalNodes,externalPorts}=fragmentBindings(records);
        register(nodes,ports,row);
        const local=new Set(nodes),fileNode=records.nodes.find(n=>n.id==="file:"+entry.file);
        if(fileNode?.contentHash!==inputs.get(entry.file)||fileNode.category!=="file"||
          records.nodes.some(n=>typeof n.category!=="string"||n.owner!==undefined&&!local.has(n.owner))||
          [...records.effects,...records.boundaries,...records["flow.boundaries"],...records["flow.ports"]].some(r=>!local.has(r.owner)))
          fail("invalid local fragment ownership");
        for(const p of records["flow.ports"])if(!lexicalPort(p)){
          if(portIds.has(p.id)||expressionIds.has(p.id))fail("duplicate expression port identity");
          expressionIds.add(p.id);
          if(p.kind==="call-result")responsePorts.push(p);
        }
        fresh.push(records);
        stats.writtenFragments++;
        const descriptor={file:entry.file,sourceHash:inputs.get(entry.file),bindingHash,externalNodes,externalPorts,collections,
          relations:[...new Set(records.edges.map(e=>e.kind).filter(k=>k!=="contains"))]};
        pendingTopologies.push({descriptor,records});
        return descriptor;
      });
      // Check both new and retained inter-file references against the
      // currently admitted lexical identities, without reading old records.
      for(const f of admitted)
        if(f.externalNodes.some(id=>!nodeIds.has(id))||f.externalPorts.some(id=>!portIds.has(id)))
          fail("dangling fragment reference boundary");
      for(const r of fresh){
        if(r.edges.some(e=>!nodeIds.has(e.from)||!nodeIds.has(e.to)||e.certainty!=="static-observation"))
          fail("invalid declaration dependency");
        assertFlow({schema:"gs-code/flow-v1",ports:r["flow.ports"],edges:r["flow.edges"],boundaries:r["flow.boundaries"]},nodeIds,portIds);
      }
      assertInterfaces(header.interfaces,nodeIds,{ports:responsePorts});
      const snapshotHash=fragmentRoot(header,admitted),known=root.get(snapshotHash);
      if(known){db.exec("COMMIT");return {...stats,snapshot:snapshotHash,directory:known.directory,reusedSnapshot:true};}
      // Existing roots never acquire unreferenced acceleration objects.
      for(const {descriptor,records} of pendingTopologies){
        const rawBefore=stats.rawBytes,storedBefore=stats.storedBytes;
        descriptor.impactTopology=put(fragmentTopology(records.nodes,records.edges,descriptor.externalNodes),stats);
        stats.topologyObjectsWritten+=Number(stats.rawBytes!==rawBefore);
        stats.topologyObjectsReused+=Number(stats.rawBytes===rawBefore);
        stats.topologyRawBytesWritten+=stats.rawBytes-rawBefore;
        stats.topologyStoredBytesWritten+=stats.storedBytes-storedBefore;
      }
      const sourceRefs=[...sources].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([file,text])=>{
        const sourceHash=inputs.get(file),prior=previousSources?.get(file)??retainedSources.get(file);
        // The text has already been checked against the current input
        // hash above. The object capability comes only from this store.
        if(prior?.sourceHash===sourceHash){
          stats.reusedSources++;stats.reusedObjects++;stats.reusedKnownObjects++;
          return prior;
        }
        stats.encodedSources++;
        return {file,sourceHash,object:put(text,stats)};
      });
      const routingRawBefore=stats.rawBytes,routingStoredBefore=stats.storedBytes;
      const boundaryRoutingRef=put(boundaryRouting(admitted,nodeIds,portIds),stats);
      stats.boundaryRoutingObjectsWritten=Number(stats.rawBytes!==routingRawBefore);
      stats.boundaryRoutingObjectsReused=1-stats.boundaryRoutingObjectsWritten;
      stats.boundaryRoutingRawBytesWritten=stats.rawBytes-routingRawBefore;
      stats.boundaryRoutingStoredBytesWritten=stats.storedBytes-routingStoredBefore;
      const counts={};
      for(const f of admitted)for(const [name,n] of Object.entries(countsFor(f)))counts[name]=(counts[name]??0)+n;
      const relations=[...new Set(admitted.flatMap(f=>f.relations))].sort();
      const summary={snapshot:snapshotHash,snapshotIdentity:fragmentIdentity,producer:header.producer,
        files:sources.size,capturedSources:sources.size,nodes:counts.nodes??0,edges:counts.edges??0,
        flowPorts:counts["flow.ports"]??0,interfaces:header.interfaces?.facts.length??0,
        compilerErrors:header.diagnostics.filter(d=>d.category==="Error").length,
        graphBoundaries:counts.boundaries??0,flowBoundaries:counts["flow.boundaries"]??0};
      let directory;
      if(admitted.length<=pageCapacity){
        directory={schema:fragmentDirectorySchema,snapshotHash,header,fragments:admitted,sources:sourceRefs,summary,relations,boundaryRouting:boundaryRoutingRef};
      }else{
        const pages=[],byFile=new Map(sourceRefs.map(s=>[s.file,s]));
        for(let start=0;start<admitted.length;start+=pageCapacity){
          const fragments=admitted.slice(start,start+pageCapacity),sources=fragments.map(f=>byFile.get(f.file));
          const prior=pageMembership.get(fragments[0]);
          const reusable=prior&&prior.fragments.length===fragments.length&&
            fragments.every((f,i)=>f===prior.fragments[i]&&sources[i].object===prior.sources[i].object&&
              sources[i].sourceHash===prior.sources[i].sourceHash);
          let hash;
          if(reusable&&exists.get(prior.hash)){
            hash=prior.hash;stats.directoryPagesReused++;stats.reusedObjects++;stats.reusedKnownObjects++;
          }else{
            hash=putDirectoryObject({schema:fragmentPageSchema,fragments,sources},stats);
            stats.directoryPagesEncoded++;
          }
          pages.push({hash,count:fragments.length});
        }
        directory={schema:pagedDirectorySchema,snapshotHash,header,pages,summary,relations,boundaryRouting:boundaryRoutingRef};
      }
      const directoryHash=putDirectoryObject(directory,stats);addRoot.run(snapshotHash,directoryHash);
      db.exec("COMMIT");return {...stats,snapshot:snapshotHash,directory:directoryHash,reusedSnapshot:false};
    }catch(error){db.exec("ROLLBACK");throw error;}
  }
  function save({graph,sources}){
    assertOpen();assertSnapshot(graph);
    if(snapshotIdentityMode(graph)==="fragment")return saveFragments({...partitionFragmentGraph(graph),sources});
    if(!(sources instanceof Map))fail("expected captured sources");
    const inputs=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    if(inputs.size!==sources.size)fail("capture source set is incomplete");
    for(const [file,text] of sources)
      if(typeof text!=="string"||inputs.get(file)!==digest(text))fail("captured source mismatch "+file);
    const stats={newObjects:0,reusedObjects:0,rawBytes:0,storedBytes:0,blocks:0,records:0,
      encodedObjects:0,reusedKnownObjects:0,reusedRoutes:0};
    db.exec("BEGIN IMMEDIATE");
    try{
      const known=root.get(graph.snapshotHash);
      if(known){
        const view=open(graph.snapshotHash);
        db.exec("COMMIT");return {...stats,snapshot:graph.snapshotHash,merkleRoot:view.merkleRoot,directory:known.directory,reusedSnapshot:true};
      }
      const snapshotHash=graph.snapshotHash,admitted=snapshotBlockDirectory(graph);
      const header=admitted?.header??snapshotSemanticHeader(graph),collections={};
      for(const collection of snapshotCollectionPaths){
        const records=collectionAt(graph,collection);
        if(records===undefined)continue;
        if(!Array.isArray(records))fail("invalid collection "+collection);
        const blocks=[],oldRoutes=priorRoutes.get(collection);
        const chunks=admitted?.collections[collection]??(function*(){
          for(const records of snapshotRecordBlocks(collectionAt(graph,collection)))yield {records};
        })();
        for(const block of chunks){
          const hash=put(block.records,stats,block.hash);
          let filter;
          if(oldRoutes?.has(hash)){filter=oldRoutes.get(hash);stats.reusedRoutes++;}
          else filter=routing(collection,block.records);
          blocks.push({hash,count:block.records.length,...(filter?{filter}:{})});
          stats.blocks++;stats.records+=block.records.length;
        }
        collections[collection]=blocks;
      }
      const merkleRoot=snapshotMerkleIdentity({header,collections}).root;
      if(snapshotIdentityMode(graph)==="merkle"&&merkleRoot!==snapshotHash)
        fail("Merkle snapshot fingerprint mismatch");
      const sourceRefs=[...sources].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([file,text])=>({
        file,sourceHash:inputs.get(file),object:put(text,stats)
      }));
      const directory={schema,snapshotHash,merkleRoot,header,collections,sources:sourceRefs,
        summary:graphSummary(graph,sources.size),
        relations:[...new Set(graph.edges.map(e=>e.kind).filter(k=>k!=="contains"))]};
      const directoryHash=put(directory,stats);
      addRoot.run(snapshotHash,directoryHash);
      db.exec("COMMIT");rememberRoutes(collections);
      return {...stats,snapshot:snapshotHash,merkleRoot,directory:directoryHash,reusedSnapshot:false};
    }catch(error){db.exec("ROLLBACK");throw error;}
  }
  function openFragmentDirectory(directory,snapshot,fresh){
    const {header,fragments}=directory;
    if(directory.boundaryRouting!==undefined&&!hashRE.test(directory.boundaryRouting))fail("invalid boundary routing reference");
    if(directory.snapshotHash!==snapshot||directory.summary?.snapshot!==snapshot||
       !Array.isArray(fragments)||fragmentRoot(header,fragments)!==snapshot)fail("fragment root fingerprint mismatch");
    const refs=new Map(directory.sources.map(s=>[s.file,s])),inputs=new Map(header.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    if(refs.size!==inputs.size||directory.sources.length!==refs.size||
      [...refs].some(([file,ref])=>inputs.get(file)!==ref.sourceHash))fail("fragment source references mismatch");
    const byFile=new Map(),httpByFile=new Map();
    for(const fact of header.interfaces?.facts??[])if(fact.responsePort){
      if(!httpByFile.has(fact.file))httpByFile.set(fact.file,[]);
      httpByFile.get(fact.file).push({id:fact.responsePort,owner:fact.owner,kind:"call-result",file:fact.file,start:fact.start,end:fact.end});
    }
    for(const f of fragments){
      if(f.sourceHash!==inputs.get(f.file))fail("fragment source fingerprint mismatch");
      if(f.impactTopology!==undefined&&!hashRE.test(f.impactTopology))fail("invalid impact topology reference");
      const handle=Object.freeze({file:f.file,bindingHash:f.bindingHash,counts:Object.freeze(countsFor(f))});
      fragmentHandles.set(handle,{descriptor:f,http:httpByFile.get(f.file)??[],source:refs.get(f.file)});byFile.set(f.file,handle);
    }
    // Routing filters are only a physical index; all loaded record objects
    // still undergo the ordinary byte hash and exact lookup checks.
    const tables=fragments.map(f=>{
      const prior=!fresh&&sharedViews?fragmentRoutes.get(f):undefined;
      if(prior){counters.fragmentRouteHits++;return prior;}
      const table=Object.fromEntries(fragmentCollections.map(name=>[name,f.collections[name].map(block=>{
        const filter=block.filter===undefined?null:Buffer.from(block.filter,"base64");
        if(filter&&(!filter.length||filter.toString("base64")!==block.filter))fail("invalid routing filter");
        return {...block,filter};
      })]));
      counters.fragmentRouteBuilds++;
      if(sharedViews&&!fresh)fragmentRoutes.set(f,table);
      return table;
    });
    function read(block){
      const data=load(block.hash);
      if(!Array.isArray(data)||data.length!==block.count)fail("fragment block count mismatch");
      return data;
    }
    function collect(name,field,key){
      if(!fragmentCollections.includes(name)){
        const data=collectionAt(header,name)??[];
        return field===undefined?data:data.filter(r=>recordKeys(name,field,r).includes(key));
      }
      const runs=[],probe=field===undefined?null:pair(field,key);
      for(const table of tables){
        const records=[];
        for(const block of table[name]){
          if(probe&&block.filter&&!bits(block.filter,probe,false))continue;
          for(const r of read(block))if(field===undefined||recordKeys(name,field,r).includes(key))records.push(r);
        }
        if(records.length)runs.push(records);
      }
      return mergeFragmentRuns(name,runs);
    }
    // Batch probes operate on the verified physical index. A large
    // frontier can scan a block more cheaply than testing each key.
    const probes=(field,keys)=>[...keys].map(k=>pair(field,k));
    function mayMatch(block,ps){
      return ps.length>0&&(!block.filter||ps.length>=block.count||ps.some(p=>bits(block.filter,p,false)));
    }
    function makeRouter(field,collection,onRecord){
      return createFragmentRouter(fragments,field,()=>{
        if(directory.boundaryRouting===undefined)return undefined;
        const count=counters.objectsRead,bytes=counters.rawBytesRead;
        const routes=load(directory.boundaryRouting);
        counters.boundaryRoutingReads+=counters.objectsRead-count;
        counters.boundaryRoutingBytes+=counters.rawBytesRead-bytes;
        return validateBoundaryRouting(routes,fragments)[field];
      },(id,external)=>{
        const probe=pair("id",id);
        for(let i=0;i<tables.length;i++){
          if(external[i].has(id))continue;
          for(const block of tables[i][collection]){
            if(block.filter&&!bits(block.filter,probe,false))continue;
            counters[collection==="nodes"?"impactOwnerSearchBlocks":"flowOwnerSearchBlocks"]++;
            const record=read(block).find(p=>p.id===id);
            if(record){onRecord?.(record);return i;}
          }
        }
      });
    }
    const makeFlowRouter=onRecord=>makeRouter("externalPorts","flow.ports",onRecord);
    const makeImpactRouter=()=>makeRouter("externalNodes","nodes");
    const domain={refs,tables,header,snapshot,fragments,makeFlowRouter,makeImpactRouter,reachableFlow};
    function changedRecords(previous,name,sharedKey,sharedField){
        const a=previous.tables,b=tables;
        const hashes=rows=>new Set(rows.flatMap(row=>row[name].map(r=>r.hash)));
        const oldHashes=hashes(a),newHashes=hashes(b);
        const changed=(rows,against)=>mergeFragmentRuns(name,rows.map(row=>
          row[name].filter(block=>!against.has(block.hash)).flatMap(read)));
        let before=changed(a,newHashes),after=changed(b,oldHashes);
        if(sharedKey&&before.length+after.length){
          // A semantic fact can have more than one evidence record.
          // A matching common block prevents a false addition/removal.
          const key=sharedKey,oldKeys=new Set(before.map(key)),newKeys=new Set(after.map(key)),shared=new Set();
          // Search common blocks only in rows that could own the fact.
          // An external endpoint can occur outside its owner only in a
          // fragment whose exact external boundary contains that endpoint.
          for(const [side,records,otherKeys,commonHashes] of
            [[previous,before,newKeys,newHashes],[domain,after,oldKeys,oldHashes]]){
            const candidates=records.filter(r=>!otherKeys.has(key(r)));
            if(!candidates.length)continue;
            const router=name==="flow.edges"?side.makeFlowRouter():null;
            const fileRows=router?null:new Map(side.fragments.map((f,i)=>[f.file,i]));
            const rows=new Map();
            for(const record of candidates){
              let locations;
              if(router){
                router.observeEvidence(record);locations=router.rows(record.from);
                if(!locations.length)fail("missing shared-edge endpoint");
              }else locations=[fileRows.get(record.file)];
              for(const i of locations){
                if(!rows.has(i))rows.set(i,{keys:new Set(),values:new Set()});
                const row=rows.get(i);row.keys.add(key(record));row.values.add(record[sharedField]);
              }
            }
            if(router)counters.flowSharedCandidateRows+=rows.size;
            for(const [i,row] of rows){
              const ps=probes(sharedField,row.values);
              for(const block of side.tables[i][name])if(commonHashes.has(block.hash)&&mayMatch(block,ps))
                for(const e of read(block))if(row.values.has(e[sharedField])&&row.keys.has(key(e)))shared.add(key(e));
            }
          }
          if(shared.size){
            before=before.filter(r=>!shared.has(key(r)));
            after=after.filter(r=>!shared.has(key(r)));
          }
        }
        return {before,after};
    }
    function changedFlow(other){
      const previous=fragmentViews.get(other);
      if(!previous)fail("expected a fragment view from this store");
      const ports=changedRecords(previous,"flow.ports"),
        edges=changedRecords(previous,"flow.edges",r=>fragmentRecordKey("flow.edges",r),"from");
      return structuredClone({before:{ports:ports.before,edges:edges.before},
        after:{ports:ports.after,edges:edges.after},
        boundaryCounts:{before:previous.tables.reduce((n,row)=>n+row["flow.boundaries"].reduce((a,b)=>a+b.count,0),0),
          after:tables.reduce((n,row)=>n+row["flow.boundaries"].reduce((a,b)=>a+b.count,0),0)}});
    }
    function reachableFlow(seeds,knownPorts=[],knownEdges=[]){
      const starts=[...new Set(seeds)];if(!starts.length)return [];
      const facts=new Map(),rememberFact=p=>facts.set(p.id,{owner:p.owner,file:p.file});
      const router=makeFlowRouter(rememberFact);
      // Only the internal review path passes facts. Their exact immutable
      // record provenance is already established by changedFlow.
      for(const p of knownPorts){router.observeRecord(p);rememberFact(p);counters.flowSeedPortHints++;}
      for(const e of knownEdges){router.observeEvidence(e);counters.flowSeedEdgeHints++;}
      const reached=new Set(starts.filter(id=>router.ownerOf(id)!==undefined));
      let frontier=[...reached];
      const remaining=new Map(),adjacency=new Map();
      while(frontier.length){
        const rows=new Map();
        for(const id of frontier)for(const i of router.rows(id)){
          if(!rows.has(i))rows.set(i,[]);
          rows.get(i).push(id);
        }
        for(const [i,ids] of rows){
          const ps=probes("from",ids),pending=[];
          for(const block of remaining.get(i)??tables[i]["flow.edges"]){
            if(!mayMatch(block,ps)){pending.push(block);continue;}
            counters.flowRoutedEdgeBlocks++;
            for(const e of read(block)){
              router.observeEdge(e,i);
              if(!adjacency.has(e.from))adjacency.set(e.from,[]);
              adjacency.get(e.from).push(e.to);
            }
          }
          remaining.set(i,pending);
        }
        const next=[];
        for(const id of frontier)for(const target of adjacency.get(id)??[])if(!reached.has(target)){
          reached.add(target);next.push(target);
        }
        frontier=next;
      }
      // A port record belongs to exactly one file. Never read a foreign
      // port block merely because a large frontier shares its Bloom bits.
      const rows=new Map(),result=[];
      for(const id of reached){
        const owner=router.ownerOf(id);
        if(owner===undefined)fail("missing reached flow port");
        if(!rows.has(owner))rows.set(owner,{known:[],unknown:new Set()});
        const row=rows.get(owner),fact=facts.get(id);
        if(fact){
          if(fact.file!==fragments[owner].file)fail("conflicting reached port fact");
          row.known.push([id,fact]);counters.flowPortFactsReused++;
        }else row.unknown.add(id);
      }
      for(const [i,{known,unknown}] of [...rows].sort(([a],[b])=>a-b)){
        const ps=probes("id",unknown);
        for(const block of tables[i]["flow.ports"])if(mayMatch(block,ps)){
          counters.flowRoutedPortBlocks++;
          for(const p of read(block))if(unknown.has(p.id))known.push([p.id,{owner:p.owner,file:p.file}]);
        }
        known.sort(([a],[b])=>a<b?-1:a>b?1:0);
        for(const [,fact] of known)result.push(fact);
      }
      if(result.length!==reached.size)fail("incomplete flow route");
      return result;
    }
    function reviewFlow(other){
      const previous=fragmentViews.get(other);
      if(!previous)fail("expected a fragment view from this store");
      const delta=changedFlow(other);
      return flowChangesFromRecords(delta.before,delta.after,(records,ports,edges)=>
        (records===delta.before?previous:domain).reachableFlow(
          [...ports.map(p=>p.id),...edges.flatMap(e=>[e.from,e.to])],ports,edges),
        delta.boundaryCounts);
    }
    function reviewDomains(other){
      const previous=fragmentViews.get(other);
      if(!previous)fail("expected a fragment view from this store");
      const current=domain;
      const decoded=new Map(),indexes=new Map();
      // Share compact immutable projections and demanded witness blocks
      // for exactly the lifetime of this comparison, not every pinned root.
      function readWitness(block){
        let records=decoded.get(block.hash);
        if(!records){
          const count=counters.objectsRead,bytes=counters.rawBytesRead;
          records=read(block);decoded.set(block.hash,records);
          counters.impactWitnessReads+=counters.objectsRead-count;
          counters.impactWitnessBytes+=counters.rawBytesRead-bytes;
        }
        return records;
      }
      function project(domain,records,other){
        const router=domain.makeImpactRouter();
        const present=new Set(records.nodes.map(n=>n.id));
        const absent=new Set(other.nodes.filter(n=>!present.has(n.id)).map(n=>n.id));
        for(const n of records.nodes)router.observeRecord(n);
        for(const e of records.edges)router.observeEvidence(e);
        for(const name of ["effects","boundaries"])
          for(const fact of records[name])router.observeRecord({id:fact.owner,file:fact.file});
        const getPart=i=>{
          const descriptor=domain.fragments[i],table=domain.tables[i];
          // Old directories have no topology object. Their canonical
          // record block identities still permit reuse within this review.
          const key=descriptor.impactTopology??JSON.stringify([descriptor.file,
            table.nodes.map(b=>b.hash),table.edges.map(b=>b.hash)]);
          let entry=indexes.get(key);
          if(entry)counters.impactTopologyHits++;
          else{
            let topology;
            if(descriptor.impactTopology){
              const count=counters.objectsRead,bytes=counters.rawBytesRead;
              topology=load(descriptor.impactTopology);
              counters.impactTopologyReads+=counters.objectsRead-count;
              counters.impactTopologyBytes+=counters.rawBytesRead-bytes;
            }else{
              counters.impactLegacyBuilds++;
              topology=fragmentTopology(table.nodes.flatMap(read),table.edges.flatMap(read),descriptor.externalNodes);
            }
            validateFragmentTopology(topology,descriptor,table);
            entry=indexFragmentTopology(topology,()=>counters.impactAdjacencyBuilds++);indexes.set(key,entry);
            counters.impactTopologyBuilds++;
          }
          if(entry.nodes.length!==table.nodes.reduce((n,b)=>n+b.count,0)||
            entry.edgeCount!==table.edges.reduce((n,b)=>n+b.count,0)||
            entry.externalNodes.length!==descriptor.externalNodes.length||
            entry.externalNodes.some((id,j)=>id!==descriptor.externalNodes[j])||
            !entry.fileIds.includes("file:"+descriptor.file))fail("impact topology binding mismatch");
          return {file:descriptor.file,table,index:entry};
        };
        return createFragmentImpactDomain(domain.fragments,getPart,router,readWitness,absent);
      }
      const before=structuredClone(previous.header),after=structuredClone(header);
      before.snapshotHash=previous.snapshot;after.snapshotHash=snapshot;
      for(const name of ["nodes","edges","effects","boundaries"]){
        const fact=name==="effects"||name==="boundaries"?r=>JSON.stringify([r.owner,r.kind,r.detail]):undefined;
        const records=changedRecords(previous,name,fact,fact?"owner":undefined);
        before[name]=structuredClone(records.before);after[name]=structuredClone(records.after);
      }
      const boundaryCount=domain=>domain.tables.reduce((n,row)=>n+row.boundaries.reduce((a,b)=>a+b.count,0),0);
      const emptyDomain=domain=>({files:domain.header.fragmentOrder.slice(),hasNode:()=>false,fileOf:()=>undefined,node:()=>undefined,
        nodesInFiles:()=>[],impact:{walk:()=>new Map(),closure:()=>({extend(){}})}});
      const same=previous.snapshot===snapshot;
      return {before,after,oldDomain:same?emptyDomain(previous):project(previous,before,after),
        newDomain:same?emptyDomain(current):project(current,after,before),
        boundaryCounts:{before:boundaryCount(previous),after:boundaryCount(current)}};
    }
    function verifyBoundaryRouting(graph){
      if(directory.boundaryRouting===undefined)return;
      const routes=load(directory.boundaryRouting),rows=new Map(fragments.map((f,i)=>[f.file,i]));
      validateBoundaryRouting(routes,fragments);
      const expected=boundaryRouting(fragments,new Map(graph.nodes.map(n=>[n.id,rows.get(n.file)])),
        new Map(graph.flow.ports.map(p=>[p.id,rows.get(p.file)])));
      if(digest(encode(expected))!==directory.boundaryRouting)fail("boundary routing fingerprint mismatch");
    }
    function verifyTopologies(){
      for(let i=0;i<fragments.length;i++){
        const f=fragments[i],table=tables[i];
        if(!f.impactTopology)continue;
        const actual=load(f.impactTopology);
        validateFragmentTopology(actual,f,table);
        const expected=fragmentTopology(table.nodes.flatMap(read),table.edges.flatMap(read),f.externalNodes);
        if(digest(encode(expected))!==f.impactTopology)fail("fragment topology fingerprint mismatch");
      }
    }
    function source(file){
      const ref=refs.get(file);if(!ref)return undefined;
      const text=load(ref.object);
      if(typeof text!=="string"||digest(text)!==ref.sourceHash)fail("source fingerprint mismatch "+file);
      return text;
    }
    function materialize(){
      const body=structuredClone(header);
      for(const name of fragmentCollections)at(body,name,collect(name));
      const graph=createSnapshot(body,{immutable:true});
      if(graph.snapshotHash!==snapshot)fail("fragment materialization fingerprint mismatch");
      return graph;
    }
    const access=Object.freeze({snapshotHash:snapshot,identity:"fragment",summary:structuredClone(directory.summary),
      relations:directory.relations.slice(),hasFlow:true,
      fragment:file=>byFile.get(file),httpPorts:file=>structuredClone(httpByFile.get(file)??[]),
      changedFlow,reachableFlow:seeds=>reachableFlow(seeds),reviewFlow,reviewDomains,verifyTopologies,verifyBoundaryRouting,canCompare:other=>fragmentViews.has(other),
      all:name=>structuredClone(collect(name)),scan:function*(name){yield* structuredClone(collect(name));},
      select(name,field,key){
        if(!(snapshotLookupFields[name]??[]).includes(field)||typeof key!=="string")fail("invalid exact lookup");
        return structuredClone(collect(name,field,key));
      },
      hasSource:file=>refs.has(file),sourceHash:file=>refs.get(file)?.sourceHash,source,
      sources:()=>new Map([...refs.keys()].map(file=>[file,source(file)])),materialize});
    fragmentViews.set(access,domain);
    return access;
  }
  function open(snapshot){const view=openView(snapshot,false);ownedViews.add(view);return view;}
  function openView(snapshot,fresh){
    assertOpen();
    if(typeof snapshot!=="string"||!hashRE.test(snapshot))fail("invalid snapshot identity");
    const row=root.get(snapshot);
    if(!row)fail("unknown snapshot "+snapshot);
    if(sharedViews&&!fresh){
      const prior=views.get(snapshot),core=prior?.directory===row.directory?prior.ref.deref():undefined;
      if(core){counters.viewHits++;return detachedView(core);}
    }
    const core=buildView(snapshot,row.directory,fresh);
    counters.viewBuilds++;
    if(!sharedViews||fresh)return core;
    const entry={directory:row.directory,ref:new WeakRef(core)};
    views.set(snapshot,entry);viewRegistry.register(core,{snapshot,entry});
    return detachedView(core);
  }
  function detachedView(core){
    // Keep the shared core alive for precisely the lifetime of a facade.
    const access=Object.freeze({...core,summary:structuredClone(core.summary),relations:core.relations.slice(),
      materialize(options){
        assertOpen();
        // An explicitly supplied arena retains its own admission contract.
        if(options!==undefined)return core.materialize(options);
        const prior=materializedViews.get(core)?.deref();
        if(prior){counters.materializationHits++;return prior;}
        const graph=core.materialize();
        materializedViews.set(core,new WeakRef(graph));counters.materializationBuilds++;
        return graph;
      }});
    if(fragmentViews.has(core))fragmentViews.set(access,fragmentViews.get(core));
    return access;
  }
  function buildView(snapshot,directoryHash,fresh){
    const directory=loadDirectoryObject(directoryHash);
    if(directory?.schema===fragmentDirectorySchema)return openFragmentDirectory(directory,snapshot,fresh);
    if(directory?.schema===pagedDirectorySchema){
      if(directory.snapshotHash!==snapshot||!Array.isArray(directory.pages)||directory.pages.length<2)
        fail("invalid paged fragment directory");
      const fragments=[],sources=[];
      for(let i=0;i<directory.pages.length;i++){
        const ref=directory.pages[i];
        if(i<directory.pages.length-1&&ref.count!==pageCapacity)fail("noncanonical fragment directory page");
        const page=readFragmentPage(ref,fresh);
        fragments.push(...page.fragments);sources.push(...page.sources);
      }
      sources.sort((a,b)=>a.file<b.file?-1:a.file>b.file?1:0);
      return openFragmentDirectory({...directory,fragments,sources},snapshot,fresh);
    }
    if(directory?.schema!==schema||directory.snapshotHash!==snapshot||directory.summary?.snapshot!==snapshot||
      !directory.collections||!Array.isArray(directory.sources)||!Array.isArray(directory.relations))
      fail("invalid block directory");
    const merkleRoot=snapshotMerkleIdentity(directory).root;
    if(directory.merkleRoot!==undefined&&directory.merkleRoot!==merkleRoot||
      snapshotIdentityMode(directory.header)==="merkle"&&snapshot!==merkleRoot)fail("Merkle directory fingerprint mismatch");
    const refs=new Map(directory.sources.map(s=>[s.file,s]));
    if(refs.size!==directory.sources.length)fail("duplicate captured source");
    const tables=new Map();
    for(const [collection,blocks] of Object.entries(directory.collections)){
      if(!snapshotCollectionPaths.includes(collection)||!Array.isArray(blocks))fail("invalid block collection");
      tables.set(collection,blocks.map(block=>{
        if(!hashRE.test(block.hash)||!Number.isSafeInteger(block.count)||block.count<1||block.count>512)
          fail("invalid block reference");
        const filter=block.filter===undefined?null:Buffer.from(block.filter,"base64");
        if(filter&&(!filter.length||filter.toString("base64")!==block.filter))fail("invalid routing filter");
        return {...block,filter};
      }));
    }
    function read(block){
      const records=load(block.hash);
      if(!Array.isArray(records)||records.length!==block.count)fail("block record count mismatch");
      return records;
    }
    function all(collection){
      const result=[];
      for(const block of tables.get(collection)??[])for(const record of read(block))result.push(record);
      return result;
    }
    // A streaming defensive copy of verified records, one physical block
    // at a time. Restoration of semantic fragments need not materialize
    // or rehash the entire old graph.
    function* scan(collection){
      for(const block of tables.get(collection)??[])yield* structuredClone(read(block));
    }
    function select(collection,field,key){
      if(!(snapshotLookupFields[collection]??[]).includes(field))fail("unindexed lookup field");
      if(typeof key!=="string")fail("invalid lookup key");
      const result=[],probe=pair(field,key);
      for(const block of tables.get(collection)??[]){
        if(block.filter&&!bits(block.filter,probe,false))continue;
        for(const record of read(block))if(recordKeys(collection,field,record).includes(key))result.push(record);
      }
      return result;
    }
    function source(file){
      const ref=refs.get(file);
      if(!ref)return undefined;
      const text=load(ref.object);
      if(typeof text!=="string"||digest(text)!==ref.sourceHash)fail("source fingerprint mismatch "+file);
      return text;
    }
    function materialize({arena}={}){
      const body=structuredClone(directory.header);
      for(const collection of tables.keys())at(body,collection,all(collection));
      const graph=createSnapshot(body,{immutable:true,arena});
      if(graph.snapshotHash!==snapshot)fail("snapshot fingerprint mismatch");
      // A full consumer can share validated immutable records with the
      // decoded cache instead of allocating a second entire graph.
      return graph;
    }
    rememberRoutes(directory.collections);
    return Object.freeze({snapshotHash:snapshot,merkleRoot,identity:snapshotIdentityMode(directory.header),summary:structuredClone(directory.summary),
      relations:directory.relations.slice(),hasFlow:!!directory.header.flow,
      all:collection=>structuredClone(all(collection)),scan,
      select:(...args)=>structuredClone(select(...args)),
      hasSource:file=>refs.has(file),sourceHash:file=>refs.get(file)?.sourceHash,source,
      sources:()=>new Map([...refs.keys()].map(file=>[file,source(file)])),materialize});
  }
  return Object.freeze({save,saveFragments,open,readCapture,rememberCapture,
    ...(reviewCache?{review(before,after){
      assertOpen();
      if(!ownedViews.has(before)||!ownedViews.has(after))fail("expected pinned review views from this store");
      return reviewCache.review(before,after);
    }}:{}),
    verify(snapshot){
      // Verification does not substitute a previously materialized graph
      // for the ordinary block-reading and identity verification path.
      const view=openView(snapshot,true);
      const graph=view.materialize(),sources=view.sources();
      const expected=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
      if(sources.size!==expected.size||[...sources].some(([file,text])=>expected.get(file)!==digest(text)))
        fail("snapshot source set mismatch");
      // Check canonical partitioning as well as legacy whole-stream identity.
      if(view.identity==="fragment"){
        view.verifyTopologies();view.verifyBoundaryRouting(graph);
        return {status:"verified",snapshot,files:sources.size,graphHash:graph.snapshotHash};
      }
      const actual=snapshotMerkleDirectory(graph).root;
      if(actual!==view.merkleRoot)fail("noncanonical semantic block directory");
      return {status:"verified",snapshot,files:sources.size,graphHash:graph.snapshotHash,merkleRoot:actual};
    },
    list(){assertOpen();return db.prepare("SELECT snapshot,directory FROM gs_snapshot_roots ORDER BY snapshot").all();},
    stats(){assertOpen();return {...db.prepare("SELECT count(*) AS objects,coalesce(sum(raw_bytes),0) AS rawBytes,coalesce(sum(length(data)),0) AS storedBytes FROM gs_snapshot_objects").get(),
      snapshots:db.prepare("SELECT count(*) AS count FROM gs_snapshot_roots").get().count,
      captureReceipts:db.prepare("SELECT count(*) AS count FROM gs_snapshot_capture_cache").get().count,...counters,cachedBytes,...(reviewCache?{reviews:reviewCache.stats()}:{}),liveViews:[...views.values()].filter(e=>e.ref.deref()).length};},
    close(){if(!closed){closed=true;reviewCache?.close();decodeResource.close();cache.clear();views.clear();pageViews.clear();db.close();}}
  });
}
