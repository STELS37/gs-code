// Prioritize existing test identifiers using source evidence from both snapshots.
// This is scheduling, not a proof that remaining tests can safely be skipped.
import {hashObject} from "./snapshot.mjs";

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const fields=(x,allowed)=>record(x)&&Object.keys(x).every(k=>allowed.includes(k));
const nonempty=x=>typeof x==="string"&&x.length>0;
const priorities=["direct","unresolved","file-impact","remaining"];

function readCatalog(catalog) {
  if(!fields(catalog,["schema","tests"])||catalog.schema!=="gs-code/test-catalog-v1"||
     !Array.isArray(catalog.tests))throw new Error("Expected gs-code/test-catalog-v1");
  const tests=new Map();
  for(const test of catalog.tests) {
    if(!fields(test,["id","targets"])||!nonempty(test.id)||tests.has(test.id)||
       !Array.isArray(test.targets))throw new Error("Invalid or duplicate test identifier");
    const seen=new Set();
    for(const t of test.targets) {
      if(!fields(t,["file","name","category","ordinal"])||!nonempty(t.file)||
         (t.name!==undefined&&!nonempty(t.name))||
         (t.category!==undefined&&(!nonempty(t.category)||t.name===undefined))||
         (t.ordinal!==undefined&&(!Number.isSafeInteger(t.ordinal)||t.ordinal<0||t.name===undefined)))
        throw new Error("Invalid test target for "+test.id);
      const key=hashObject(t);
      if(seen.has(key))throw new Error("Duplicate test target for "+test.id);
      seen.add(key);
    }
    tests.set(test.id,{...test,targetHash:hashObject([...seen].sort(cmp))});
  }
  return tests;
}
function indexGraph(graph,witnesses) {
  const files=new Set(graph.inputs.filter(i=>i.kind==="source").map(i=>i.file));
  const nodes=new Map();
  for(const n of graph.nodes) {
    const key=JSON.stringify([n.file,n.name]);
    if(!nodes.has(key))nodes.set(key,[]);
    nodes.get(key).push(n);
  }
  return {files,nodes,witnesses:new Set(witnesses.map(w=>w.id))};
}
function classify(test,index,affectedFiles) {
  let direct=false,unresolved=false,fileImpact=false;
  if(!test||!test.targets.length)return {direct,unresolved:true,fileImpact};
  for(const target of test.targets) {
    if(!index.files.has(target.file)){unresolved=true;continue;}
    if(affectedFiles.has(target.file))fileImpact=true;
    if(target.name===undefined)continue;
    const nodes=(index.nodes.get(JSON.stringify([target.file,target.name]))??[])
      .filter(n=>(target.category===undefined||n.category===target.category)&&
                 (target.ordinal===undefined||n.ordinal===target.ordinal));
    if(nodes.length!==1)unresolved=true;
    if(nodes.some(n=>index.witnesses.has(n.id)))direct=true;
  }
  return {direct,unresolved,fileImpact};
}

export function prioritizeTests(before,after,delta,catalog,baselineCatalog=catalog) {
  if(delta.before!==before.snapshotHash||delta.after!==after.snapshotHash)
    throw new Error("Test plan does not match retained snapshot pair");
  const old=readCatalog(baselineCatalog),current=readCatalog(catalog);
  const beforeIndex=indexGraph(before,delta.declarationImpact.before);
  const afterIndex=indexGraph(after,delta.declarationImpact.after);
  const affectedFiles=new Set([...delta.changedFiles,...delta.graphAffectedFiles,
    ...(delta.valueFlow.affectedFiles??[])]);
  const items=[];
  const counts=Object.fromEntries(priorities.map(p=>[p,0]));
  for(const [id,test] of current) {
    const previous=old.get(id);
    const a=classify(previous,beforeIndex,affectedFiles),b=classify(test,afterIndex,affectedFiles);
    const reasons=[];
    if(!previous)reasons.push("new-test");
    else if(previous.targetHash!==test.targetHash)reasons.push("test-targets-changed");
    if(a.direct)reasons.push("baseline-declaration-impact");
    if(b.direct)reasons.push("candidate-declaration-impact");
    if(a.unresolved)reasons.push("baseline-target-unresolved");
    if(b.unresolved)reasons.push("candidate-target-unresolved");
    if(a.fileImpact||b.fileImpact)reasons.push("affected-source-file");
    const priority=!previous||previous.targetHash!==test.targetHash||a.direct||b.direct?"direct":
      a.unresolved||b.unresolved?"unresolved":a.fileImpact||b.fileImpact?"file-impact":"remaining";
    counts[priority]++;
    items.push({id,priority,reasons});
  }
  items.sort((a,b)=>priorities.indexOf(a.priority)-priorities.indexOf(b.priority)||cmp(a.id,b.id));
  const removed=[...old.keys()].filter(id=>!current.has(id)).sort(cmp);
  return {schema:"gs-code/test-priority-v1",baseline:delta.before,current:delta.after,
    catalogHash:hashObject(catalog),baselineCatalogHash:hashObject(baselineCatalog),
    verificationScope:delta.verificationScope,scopeReasons:delta.reasons,
    counts,items,removed,scope:"Prioritization only; run the remaining tests for complete catalog execution. No test execution or coverage proof is implied."};
}
