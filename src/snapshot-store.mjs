// Durable content-addressed snapshot blocks. SQLite is the transitional
// transactional byte-object adapter (also used by native program storage).
// The block identities and directory are independent of this physical ABI.
import {DatabaseSync} from "node:sqlite";
import {openSync,closeSync} from "node:fs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {digest,jsonChunks,assertSnapshot,createSnapshot,snapshotRecordBlocks,snapshotCollectionPaths,snapshotBlockDirectory,snapshotIdentityMode} from "./snapshot.mjs";
import {snapshotMerkleIdentity,snapshotSemanticHeader,snapshotMerkleDirectory} from "./snapshot-merkle.mjs";
import {snapshotLookupFields,recordKeys,collectionAt,graphSummary} from "./snapshot-access.mjs";
import {fragmentIdentity,fragmentDirectorySchema,fragmentCollections,fragmentRoot,fragmentBindingHash,
  fragmentRecordKey,mergeFragmentRuns,partitionFragmentGraph,fragmentBindings,lexicalPort} from "./fragment-snapshot.mjs";
import {assertFlow} from "./flow-model.mjs";
import {assertInterfaces} from "./interfaces.mjs";
import {nativeResourceClient} from "./native-resources.mjs";

const schema="gs-code/snapshot-block-directory-v1",hashRE=/^[a-f0-9]{64}$/;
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
export function openSnapshotStore(filename,{cacheBytes=16*1024*1024,sharedViews=false,resources=false}={}){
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
  const counters={objectsRead:0,rawBytesRead:0,storedBytesRead:0,cacheHits:0,viewBuilds:0,viewHits:0,
    materializationBuilds:0,materializationHits:0};
  // Views own decoded immutable directory and routing structures. The
  // weak registry never extends a pinned root's lifetime. Each caller
  // still receives detached mutable summary/relations and record results.
  const views=new Map(),materializedViews=new WeakMap();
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
  function saveFragments({header,fragments,sources}){
    assertOpen();
    if(!(sources instanceof Map))fail("expected captured sources");
    const inputs=new Map(header.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    if(inputs.size!==sources.size)fail("capture source set is incomplete");
    for(const [file,text] of sources)
      if(typeof text!=="string"||inputs.get(file)!==digest(text))fail("captured source mismatch "+file);
    const stats={newObjects:0,reusedObjects:0,rawBytes:0,storedBytes:0,blocks:0,records:0,
      encodedObjects:0,reusedKnownObjects:0,reusedRoutes:0,reusedFragments:0,writtenFragments:0,
      hashedRecords:0,referenceRecords:0};
    db.exec("BEGIN IMMEDIATE");
    try{
      const nodeIds=new Set(),portIds=new Set(),expressionIds=new Set(),responsePorts=[],fresh=[];
      const register=(nodes,ports)=>{
        for(const id of nodes){
          if(typeof id!=="string"||nodeIds.has(id))fail("duplicate declaration identity");
          nodeIds.add(id);
        }
        for(const id of ports){
          if(typeof id!=="string"||portIds.has(id)||expressionIds.has(id))fail("duplicate lexical port identity");
          portIds.add(id);
        }
      };
      const admitted=fragments.map(entry=>{
        if(entry.reference){
          const retained=fragmentHandles.get(entry.reference),prior=retained?.descriptor;
          if(!prior||prior.file!==entry.file||prior.sourceHash!==inputs.get(entry.file)||
            !Array.isArray(entry.bindings?.nodes)||!Array.isArray(entry.bindings?.ports)||
            fragmentBindingHash(entry.bindings.nodes,entry.bindings.ports)!==prior.bindingHash)
            fail("invalid retained fragment binding");
          register(entry.bindings.nodes,entry.bindings.ports);
          responsePorts.push(...retained.http);
          stats.reusedFragments++;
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
        register(nodes,ports);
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
        return {file:entry.file,sourceHash:inputs.get(entry.file),bindingHash,externalNodes,externalPorts,collections,
          relations:[...new Set(records.edges.map(e=>e.kind).filter(k=>k!=="contains"))]};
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
      const sourceRefs=[...sources].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([file,text])=>({
        file,sourceHash:inputs.get(file),object:put(text,stats)
      }));
      const counts={};
      for(const f of admitted)for(const [name,n] of Object.entries(countsFor(f)))counts[name]=(counts[name]??0)+n;
      const relations=[...new Set(admitted.flatMap(f=>f.relations))].sort();
      const summary={snapshot:snapshotHash,snapshotIdentity:fragmentIdentity,producer:header.producer,
        files:sources.size,capturedSources:sources.size,nodes:counts.nodes??0,edges:counts.edges??0,
        flowPorts:counts["flow.ports"]??0,interfaces:header.interfaces?.facts.length??0,
        compilerErrors:header.diagnostics.filter(d=>d.category==="Error").length,
        graphBoundaries:counts.boundaries??0,flowBoundaries:counts["flow.boundaries"]??0};
      const directory={schema:fragmentDirectorySchema,snapshotHash,header,fragments:admitted,sources:sourceRefs,summary,relations};
      const directoryHash=put(directory,stats);addRoot.run(snapshotHash,directoryHash);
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
  function openFragmentDirectory(directory,snapshot){
    const {header,fragments}=directory;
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
      const handle=Object.freeze({file:f.file,bindingHash:f.bindingHash,counts:Object.freeze(countsFor(f))});
      fragmentHandles.set(handle,{descriptor:f,http:httpByFile.get(f.file)??[]});byFile.set(f.file,handle);
    }
    // Routing filters are only a physical index; all loaded record objects
    // still undergo the ordinary byte hash and exact lookup checks.
    const tables=fragments.map(f=>Object.fromEntries(fragmentCollections.map(name=>[name,f.collections[name].map(block=>{
      const filter=block.filter===undefined?null:Buffer.from(block.filter,"base64");
      if(filter&&(!filter.length||filter.toString("base64")!==block.filter))fail("invalid routing filter");
      return {...block,filter};
    })])));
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
    return Object.freeze({snapshotHash:snapshot,identity:"fragment",summary:structuredClone(directory.summary),
      relations:directory.relations.slice(),hasFlow:true,
      fragment:file=>byFile.get(file),httpPorts:file=>structuredClone(httpByFile.get(file)??[]),
      all:name=>structuredClone(collect(name)),scan:function*(name){yield* structuredClone(collect(name));},
      select(name,field,key){
        if(!(snapshotLookupFields[name]??[]).includes(field)||typeof key!=="string")fail("invalid exact lookup");
        return structuredClone(collect(name,field,key));
      },
      hasSource:file=>refs.has(file),sourceHash:file=>refs.get(file)?.sourceHash,source,
      sources:()=>new Map([...refs.keys()].map(file=>[file,source(file)])),materialize});
  }
  function open(snapshot){return openView(snapshot,false);}
  function openView(snapshot,fresh){
    assertOpen();
    if(typeof snapshot!=="string"||!hashRE.test(snapshot))fail("invalid snapshot identity");
    const row=root.get(snapshot);
    if(!row)fail("unknown snapshot "+snapshot);
    if(sharedViews&&!fresh){
      const prior=views.get(snapshot),core=prior?.directory===row.directory?prior.ref.deref():undefined;
      if(core){counters.viewHits++;return detachedView(core);}
    }
    const core=buildView(snapshot,row.directory);
    counters.viewBuilds++;
    if(!sharedViews||fresh)return core;
    const entry={directory:row.directory,ref:new WeakRef(core)};
    views.set(snapshot,entry);viewRegistry.register(core,{snapshot,entry});
    return detachedView(core);
  }
  function detachedView(core){
    // Keep the shared core alive for precisely the lifetime of a facade.
    return Object.freeze({...core,summary:structuredClone(core.summary),relations:core.relations.slice(),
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
  }
  function buildView(snapshot,directoryHash){
    const directory=load(directoryHash);
    if(directory?.schema===fragmentDirectorySchema)return openFragmentDirectory(directory,snapshot);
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
    verify(snapshot){
      // Verification does not substitute a previously materialized graph
      // for the ordinary block-reading and identity verification path.
      const view=openView(snapshot,true);
      const graph=view.materialize(),sources=view.sources();
      const expected=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
      if(sources.size!==expected.size||[...sources].some(([file,text])=>expected.get(file)!==digest(text)))
        fail("snapshot source set mismatch");
      // Check canonical partitioning as well as legacy whole-stream identity.
      if(view.identity==="fragment")return {status:"verified",snapshot,files:sources.size,graphHash:graph.snapshotHash};
      const actual=snapshotMerkleDirectory(graph).root;
      if(actual!==view.merkleRoot)fail("noncanonical semantic block directory");
      return {status:"verified",snapshot,files:sources.size,graphHash:graph.snapshotHash,merkleRoot:actual};
    },
    list(){assertOpen();return db.prepare("SELECT snapshot,directory FROM gs_snapshot_roots ORDER BY snapshot").all();},
    stats(){assertOpen();return {...db.prepare("SELECT count(*) AS objects,coalesce(sum(raw_bytes),0) AS rawBytes,coalesce(sum(length(data)),0) AS storedBytes FROM gs_snapshot_objects").get(),
      snapshots:db.prepare("SELECT count(*) AS count FROM gs_snapshot_roots").get().count,
      captureReceipts:db.prepare("SELECT count(*) AS count FROM gs_snapshot_capture_cache").get().count,...counters,cachedBytes,liveViews:[...views.values()].filter(e=>e.ref.deref()).length};},
    close(){if(!closed){closed=true;decodeResource.close();cache.clear();views.clear();db.close();}}
  });
}
