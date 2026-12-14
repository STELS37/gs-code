// Sparse exact ownership routing for file-owned semantic records.
// The external IDs already occur in immutable fragment descriptors.
// Store only the corresponding owner ordinals, bound to their key order
// and fragment order, rather than a second copy of the identifiers.
import {hashObject} from "./snapshot.mjs";

const schema="gs-code/fragment-boundary-routing-v1";
const fail=m=>{throw Error("GS fragment routing: "+m);};
const fields=["externalNodes","externalPorts"];
function boundaryKeys(fragments,field){
  return [...new Set(fragments.flatMap(f=>f[field]))].sort();
}
function orderHash(fragments){return hashObject(fragments.map(f=>f.file));}
export function boundaryRouting(fragments,nodeOwners,portOwners){
  const routes={schema,fileOrderHash:orderHash(fragments)};
  for(const [field,local] of [[fields[0],nodeOwners],[fields[1],portOwners]]){
    const keys=boundaryKeys(fragments,field);
    routes[field]={keysHash:hashObject(keys),owners:keys.map(id=>{
      const owner=local.get(id);
      if(!Number.isSafeInteger(owner)||owner<0||owner>=fragments.length||
        fragments[owner][field].includes(id))fail("invalid boundary owner");
      return owner;
    })};
  }
  return routes;
}
export function validateBoundaryRouting(routes,fragments){
  if(routes?.schema!==schema||routes.fileOrderHash!==orderHash(fragments))
    fail("invalid boundary routing domain");
  const result={};
  for(const field of fields){
    const keys=boundaryKeys(fragments,field),row=routes[field];
    if(row?.keysHash!==hashObject(keys)||!Array.isArray(row.owners)||row.owners.length!==keys.length)
      fail("invalid boundary routing membership");
    const owners=new Map();
    for(let i=0;i<keys.length;i++){
      const owner=row.owners[i],id=keys[i];
      if(!Number.isSafeInteger(owner)||owner<0||owner>=fragments.length||
        fragments[owner][field].includes(id))fail("invalid boundary routing owner");
      owners.set(id,owner);
    }
    result[field]=owners;
  }
  return result;
}

// One query-local router. Membership hints are derived only from admitted
// semantic records and their file-owned evidence; absent or old sidecars
// fall back to an exact original-record lookup.
export function createFragmentRouter(fragments,field,loadOwners,locate){
  const byFile=new Map(),external=[],foreign=new Map(),local=new Map(),missing=new Set();
  let boundary;
  for(let i=0;i<fragments.length;i++){
    const f=fragments[i];
    byFile.set(f.file,i);external.push(new Set(f[field]));
    for(const id of f[field]){
      if(!foreign.has(id))foreign.set(id,[]);
      foreign.get(id).push(i);
    }
  }
  function remember(id,owner){
    if(!Number.isSafeInteger(owner)||!fragments[owner]||external[owner].has(id))fail("nonlocal ownership hint");
    if(missing.has(id))fail("previously absent local ownership");
    const prior=local.get(id),expected=boundary?.get(id);
    if(prior!==undefined&&prior!==owner||expected!==undefined&&expected!==owner)fail("conflicting local ownership");
    local.set(id,owner);return owner;
  }
  function ownerOf(id){
    if(local.has(id))return local.get(id);
    if(missing.has(id))return undefined;
    if(foreign.has(id)){
      boundary??=loadOwners()??new Map();
      const owner=boundary.get(id);
      if(owner!==undefined)return remember(id,owner);
    }
    const owner=locate(id,external);
    if(owner!==undefined)return remember(id,owner);
    missing.add(id);return undefined;
  }
  function observeRecord(record){
    const owner=byFile.get(record.file);
    if(owner===undefined)fail("unknown record file");
    remember(record.id,owner);
  }
  function observeEdge(edge,row){
    for(const id of [edge.from,edge.to])if(!external[row].has(id))remember(id,row);
  }
  function observeEvidence(edge){
    for(const file of new Set(edge.evidence.map(e=>e.file))){
      const row=byFile.get(file);
      if(row===undefined)fail("unknown evidence file");
      observeEdge(edge,row);
    }
  }
  function rows(id){
    const owner=ownerOf(id);
    if(owner===undefined)return [];
    return [owner,...(foreign.get(id)??[])];
  }
  return {ownerOf,remember,observeRecord,observeEdge,observeEvidence,rows};
}
