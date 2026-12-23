// Transport-independent, selective, pull-only replication of published
// evidence. The private evolution journal is never exposed as a peer.
import {readdirSync,readFileSync,existsSync} from "node:fs";
import {createServer} from "node:http";
import path from "node:path";
import {z} from "./zero-dep-schema.mjs";
import {canonical} from "./snapshot.mjs";
import {createEvolutionInventory,verifyInventoryNode,verifyInventorySummary,inventoryIdentity,inventorySchema} from "./evolution-inventory.mjs";
import {bundleSchema,validateEvolutionRecord,evolutionReferences,writeEvolutionCatalog,portableEvolutionKind,exchangeEvolutionKind} from "./evolution.mjs";

export const evolutionPeerSchema="gs-code/evolution-peer-v1";
const version=evolutionPeerSchema,batchSize=64,pinnedRoots=8;
// Select a cold bulk scan only for a small enough working set. Larger
// catalogs continue through bounded dependency-closed Merkle batches.
const scanRecords=2048,scanBytes=16*1024*1024;
const maxMessageBytes=64*1024*1024;
const id=z.string().regex(/^[0-9a-f]{64}$/),prefix=z.string().regex(/^[0-9a-f]{0,64}$/);
const batch=z.strictObject({root:id,ids:z.array(id).min(1).max(batchSize)});
const scanInput=z.strictObject({root:id,after:id.optional()});
const nodeInput=z.strictObject({root:id,prefix});
export const syncFields={peer:z.string().min(1),mirror:z.string().min(1).optional(),scope:z.enum(["research","knowledge"]).optional()};
const bytes=value=>Buffer.byteLength(JSON.stringify(canonical(value)));
const error=message=>{throw new Error("GS evolution exchange: "+message);};
export class EvolutionSnapshotChanged extends Error{
  constructor(){super("GS evolution exchange: catalog snapshot changed; retry pull");this.name="EvolutionSnapshotChanged";}
}
function identities(directory){
  if(!existsSync(directory))return [];
  return readdirSync(directory,{withFileTypes:true}).filter(e=>e.name.endsWith(".json")).map(e=>{
    if(!e.isFile()||! /^[0-9a-f]{64}\.json$/.test(e.name))error("invalid catalog filename");
    return e.name.slice(0,-5);
  }).sort();
}
export function createCatalogPeer(directory){
  directory=path.resolve(directory);
  if(!existsSync(directory))error("catalog directory does not exist");
  let inventory,keys=[];
  const snapshots=new Map();
  function root(){
    const next=identities(directory);
    // Most synchronizations are append-only. Reuse cached subtree hashes.
    if(!inventory)inventory=createEvolutionInventory(next);
    else{
      const set=new Set(next);
      if(keys.some(k=>!set.has(k)))inventory=createEvolutionInventory(next);
      else for(const k of next)if(!inventory.has(k))inventory.add(k);
    }
    keys=next;
    const node=inventory.summary(),hash=node.hash;
    // Recent immutable roots remain readable during concurrent publication.
    snapshots.delete(hash);snapshots.set(hash,{inventory:inventory.snapshot(),keys:next});
    while(snapshots.size>pinnedRoots)snapshots.delete(snapshots.keys().next().value);
    return {schema:version,inventory:inventorySchema,root:node};
  }
  function pinned(hash){
    const snapshot=snapshots.get(hash);
    if(!snapshot)throw new EvolutionSnapshotChanged();
    return snapshot;
  }
  function recordsFor(known,ids){
    return {schema:bundleSchema,records:ids.map(id=>{
        if(!known.has(id))error("record absent from pinned catalog");
        let raw;
        try{raw=readFileSync(path.join(directory,id+".json"),"utf8");}
        catch(e){if(e.code==="ENOENT")throw new EvolutionSnapshotChanged();throw e;}
        const r=validateEvolutionRecord(JSON.parse(raw));
        if(r.id!==id||!portableEvolutionKind(r.kind))error("invalid portable catalog record");
        return r;
      })};
  }
  return Object.freeze({
    root,
    node(input){const {root,prefix}=nodeInput.parse(input);return pinned(root).inventory.node(prefix);},
    records(input){
      const {root,ids}=batch.parse(input),known=pinned(root).inventory;
      if(new Set(ids).size!==ids.length)error("duplicate requested record");
      return recordsFor(known,ids);
    },
    scan(input){
      const {root,after}=scanInput.parse(input),snapshot=pinned(root),keys=snapshot.keys;
      let lo=0,hi=keys.length;
      if(after!==undefined)while(lo<hi){
        const mid=Math.floor((lo+hi)/2);
        if(keys[mid]<=after)lo=mid+1;else hi=mid;
      }
      const page=keys.slice(lo,lo+batchSize);
      return recordsFor(snapshot.inventory,page);
    }
  });
}
async function readBody(stream){
  const chunks=[];let total=0;
  for await(const chunk of stream){
    const buffer=Buffer.from(chunk);
    total+=buffer.length;
    if(total>maxMessageBytes)error("peer message exceeds transport capacity");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks,total).toString("utf8"));
}
// Serves only a selected catalog, never source directories, arbitrary files
// or the local journal. No remote write/execute endpoint is exposed.
export function createEvolutionPeerServer(directory){
  const peer=createCatalogPeer(directory);
  return createServer(async(req,res)=>{
    function send(status,value){
      const data=JSON.stringify(value);
      res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(data),
        "cache-control":"no-store"});
      res.end(data);
    }
    try{
      const url=new URL(req.url,"http://localhost");
      if(req.method==="GET"&&url.pathname==="/v1/root")send(200,peer.root());
      else if(req.method==="GET"&&url.pathname==="/v1/node")
        send(200,peer.node({root:url.searchParams.get("root"),prefix:url.searchParams.get("prefix")}));
      else if(req.method==="POST"&&url.pathname==="/v1/records")
        send(200,peer.records(await readBody(req)));
      else if(req.method==="GET"&&url.pathname==="/v1/scan")
        send(200,peer.scan({root:url.searchParams.get("root"),...(url.searchParams.has("after")?{after:url.searchParams.get("after")}:{})}));
      else send(404,{error:"Unknown GS exchange operation"});
    }catch(e){send(e instanceof EvolutionSnapshotChanged?409:400,{error:String(e.message)});}
  });
}
export function openEvolutionPeer(address){
  if(!/^https?:\/\//i.test(address))return createCatalogPeer(address);
  const url=new URL(address);
  if(url.username||url.password||url.search||url.hash)error("use a peer base URL");
  url.pathname=url.pathname.replace(/\/+$/,"")+"/";
  async function request(endpoint,body){
    const target=new URL(endpoint,url);
    const reply=await fetch(target,{method:body===undefined?"GET":"POST",redirect:"error",
      ...(body===undefined?{}:{headers:{"content-type":"application/json"},body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(30000)});
    if(!reply.ok){
      await reply.body?.cancel();
      if(reply.status===409)throw new EvolutionSnapshotChanged();
      error("peer returned HTTP "+reply.status);
    }
    return readBody(reply.body);
  }
  return {root:()=>request("v1/root"),
    node:({root,prefix})=>request("v1/node?"+new URLSearchParams({root,prefix})),
    records:input=>request("v1/records",input),
    scan:({root,after})=>request("v1/scan?"+new URLSearchParams({root,...(after?{after}:{})}))};
}
function validateBatch(value,ids,scope){
  if(value?.schema!==bundleSchema||!Array.isArray(value.records)||value.records.length!==ids.length)
    error("invalid peer record batch");
  const expected=new Set(ids),result=[];
  for(const item of value.records){
    const record=validateEvolutionRecord(item);
    if(!exchangeEvolutionKind(record.kind,scope)||!expected.delete(record.id))error("unexpected peer record");
    result.push(record);
  }
  if(expected.size)error("missing peer record");
  return result;
}
// The store supplies a local-only membership index. Only the source's
// published prefixes and identities are sent to the peer. Local knowledge
// never appears in requests. Missing dependency closures are fetched in
// bounded batches and verified by the existing import transaction.
export async function pullEvolution({peer,knowledge,importBundle,read,mirror,coveredRoots,scope="research"}){
  const source=typeof peer==="string"?openEvolutionPeer(peer):peer;
  // A preexisting mirror is not evidence that the private store has
  // imported it. Compare only identities present in both places.
  const mirrorIndex=mirror===undefined?undefined:createEvolutionInventory(
    identities(path.resolve(mirror)).filter(id=>knowledge.has(id)));
  const advertised=await source.root();
  if(advertised?.schema!==version||advertised.inventory!==inventorySchema)error("unsupported exchange protocol");
  const root=verifyInventorySummary(advertised.root,{prefix:""});
  const view=mirrorIndex??knowledge;
  const stats={root:root.hash,sourceRecords:root.count,nodesReceived:0,recordsReceived:0,
    reusedLocal:0,inserted:0,skippedForgotten:0,mirrored:0,receiptsCompared:0,divergentReceipts:0,knowledgeChecked:0,batches:0,
    descriptorBytes:bytes(advertised),recordBytes:0,requestBodyBytes:0,requests:1,skippedSubtrees:0};
  const pending=new Set(),descriptors=new Map();
  const result=()=>({schema:"gs-code/evolution-sync-result-v1",...stats,
    ...(scope==="knowledge"?{selection:"knowledge"}:{}),
    scope:"Reconciled a selected published catalog. Warm Merkle pulls transfer missing identities; a near-empty receiver can use a verified bulk scan. Native evidence is independently checked; reported measurements remain observations. Byte counters cover JSON response bodies and record-request JSON, excluding HTTP headers. Optional mirror contains selected published records, not the private journal."});
  function covered(){
    const h=view.summary();
    return h.hash===root.hash&&h.count===root.count||!mirrorIndex&&coveredRoots?.get(root.hash)===root.count;
  }
  if(covered()){stats.skippedSubtrees++;return {...result(),strategy:"covered"};}
  // For a near-empty receiver, a sequential page scan avoids transferring
  // Merkle leaf identities twice. A complete scan is verified against the
  // advertised root before any of its records become durable.
  if(source.scan&&root.count>=batchSize&&root.count<=scanRecords&&knowledge.size<=root.count/16&&(!mirrorIndex||mirrorIndex.size<=root.count/16)){
    const received=new Map(),scanInventory=createEvolutionInventory();
    let after,tooLarge=false;
    while(received.size<root.count){
      const reply=await source.scan({root:root.hash,...(after===undefined?{}:{after})});
      stats.requests++;stats.recordBytes+=bytes(reply);
      if(reply?.schema!==bundleSchema||!Array.isArray(reply.records)||!reply.records.length||reply.records.length>batchSize)
        error("invalid peer scan page");
      for(const raw of reply.records){
        const record=validateEvolutionRecord(raw);
        if(!exchangeEvolutionKind(record.kind,scope)||after!==undefined&&record.id<=after)
          error("invalid or unordered peer scan record");
        after=record.id;scanInventory.add(record.id);received.set(record.id,record);
      }
      stats.recordsReceived+=reply.records.length;
      if(received.size>root.count)error("peer scan exceeds advertised count");
      if(stats.recordBytes>scanBytes){tooLarge=true;break;}
    }
    if(!tooLarge){
      const summary=scanInventory.summary();
      if(summary.hash!==root.hash||summary.count!==root.count)error("peer scan did not match advertised root");
      // A selected mirror must contain a closed published graph, not
      // implicitly acquire dependencies from unrelated local knowledge.
      if(mirrorIndex)for(const r of received.values())for(const [dep] of evolutionReferences(r))
        if(!received.has(dep)&&!mirrorIndex.has(dep))error("dependency absent from advertised catalog");
      const missing=[...received.values()].filter(r=>!knowledge.has(r.id));
      if(missing.length){
        const receipt=await importBundle({schema:bundleSchema,records:missing});
        stats.batches++;stats.inserted+=receipt.inserted;stats.skippedForgotten+=receipt.skippedForgotten??0;stats.receiptsCompared+=receipt.reproductions.length;
        stats.divergentReceipts+=receipt.reproductions.filter(r=>!r.matched).length;
        stats.knowledgeChecked+=receipt.knowledgeChecked??0;
      }
      if(mirrorIndex){
        const publication={schema:bundleSchema,records:[...received.values()]};
        const saved=writeEvolutionCatalog(mirror,publication);stats.mirrored=saved.inserted;
      }
      rememberRoot();
      return {...result(),strategy:"scan"};
    }
    stats.scanFallback=true;
  }
  async function getNode(expected){
    const known=descriptors.get(expected.prefix);
    if(known)return verifyInventoryNode(known,expected);
    const received=await source.node({root:root.hash,prefix:expected.prefix});
    const child=verifyInventoryNode(received,expected);
    descriptors.set(child.prefix,child);
    stats.nodesReceived++;stats.requests++;stats.descriptorBytes+=bytes(received);
    return child;
  }
  async function ensurePublished(key){
    let node=await getNode(root);
    while(!node.ids){
      const next=node.children.find(c=>key.startsWith(c.prefix));
      if(!next)error("dependency absent from advertised catalog");
      node=await getNode(next);
    }
    if(!node.ids.includes(key))error("dependency absent from advertised catalog");
  }
  async function importMissing(wanted){
    const all=new Map(),todo=new Set(wanted);
    // Retrieve each reachable record at most once in this batch. The
    // dependency graph is validated by importBundle, including record kind.
    while(todo.size){
      const fetchIds=[];
      for(const key of todo){
        todo.delete(key);
        if(all.has(key)||mirrorIndex?.has(key)&&knowledge.has(key))continue;
        if(!knowledge.has(key)||mirrorIndex)await ensurePublished(key);
        if(knowledge.has(key)){
          if(!mirrorIndex)continue;
          const record=read(key);
          if(record?.id!==key||!exchangeEvolutionKind(record.kind,scope))error("invalid local portable record");
          all.set(key,record);stats.reusedLocal++;
          for(const [dep] of evolutionReferences(record))if(!mirrorIndex.has(dep))todo.add(dep);
        }else{
          fetchIds.push(key);
          if(fetchIds.length===batchSize)break;
        }
      }
      if(!fetchIds.length)continue;
      const request={root:root.hash,ids:fetchIds};
      const reply=await source.records(request);
      stats.requests++;stats.requestBodyBytes+=bytes(request);
      const records=validateBatch(reply,fetchIds,scope);
      stats.recordsReceived+=records.length;stats.recordBytes+=bytes(reply);
      for(const record of records){
        all.set(record.id,record);
        for(const [dep] of evolutionReferences(record))
          if(!all.has(dep)&&(!knowledge.has(dep)||mirrorIndex&&!mirrorIndex.has(dep)))todo.add(dep);
      }
    }
    if(!all.size)return;
    const bundle={schema:bundleSchema,records:[...all.values()]};
    const receipt=await importBundle(bundle);
    stats.batches++;stats.inserted+=receipt.inserted;stats.skippedForgotten+=receipt.skippedForgotten??0;
    stats.receiptsCompared+=receipt.reproductions.length;
    stats.divergentReceipts+=receipt.reproductions.filter(r=>!r.matched).length;
    stats.knowledgeChecked+=receipt.knowledgeChecked??0;
    if(mirrorIndex){
      const result=writeEvolutionCatalog(mirror,bundle);
      stats.mirrored+=result.inserted;
      for(const r of all.values())mirrorIndex.add(r.id);
    }
  }
  async function flush(){
    if(!pending.size)return;
    const wanted=[...pending].filter(id=>!view.has(id));
    pending.clear();
    if(wanted.length)await importMissing(wanted);
  }
  async function visit(node){
    const local=view.summary(node.prefix);
    if(local.hash===node.hash&&local.count===node.count){stats.skippedSubtrees++;return;}
    if(node.ids){
      for(const id of node.ids)if(!view.has(id)){
        pending.add(inventoryIdentity(id));
        if(pending.size>=batchSize)await flush();
      }
    }else for(const expected of node.children){
      const local=view.summary(expected.prefix);
      if(local.hash===expected.hash&&local.count===expected.count){stats.skippedSubtrees++;continue;}
      await visit(await getNode(expected));
    }
  }
  await visit(await getNode(root));await flush();
  rememberRoot();
  return {...result(),strategy:"merkle"};
  // Only a completely reconciled root can be cached as covered. Local
  // knowledge grows monotonically; mirrors may be changed independently.
  function rememberRoot(){
    if(coveredRoots){
      coveredRoots.delete(root.hash);coveredRoots.set(root.hash,root.count);
      while(coveredRoots.size>256)coveredRoots.delete(coveredRoots.keys().next().value);
    }
  }
}
