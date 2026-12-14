// Convert externally collected per-test executed source lines into a test catalog.
// A receipt must identify the precise analyzed snapshot and normalized source hashes.
import {assertSnapshot,hashObject} from "./snapshot.mjs";
import {sourceFocus} from "./source-location.mjs";

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const valid=(v,keys)=>obj(v)&&Object.keys(v).every(k=>keys.includes(k));
const nonempty=v=>typeof v==="string"&&v.length>0;

export function catalogFromCoverage(graph,receipt) {
  assertSnapshot(graph);
  if(!valid(receipt,["schema","snapshotHash","tests"])||
     receipt.schema!=="gs-code/test-coverage-v1"||receipt.snapshotHash!==graph.snapshotHash||
     !Array.isArray(receipt.tests))throw new Error("Coverage does not match the analyzed snapshot");
  const sources=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const byFile=new Map(),ends=new Map(),memo=new Map();
  for(const node of graph.nodes) {
    if(!byFile.has(node.file))byFile.set(node.file,[]);
    byFile.get(node.file).push(node);
    if(node.category==="file")ends.set(node.file,node.endLine);
  }
  const ids=new Set(),tests=[];
  for(const test of receipt.tests) {
    if(!valid(test,["id","files"])||!nonempty(test.id)||ids.has(test.id)||!Array.isArray(test.files))
      throw new Error("Invalid or duplicate coverage test");
    ids.add(test.id);
    const files=new Set(),targets=new Map();
    for(const f of test.files) {
      if(!valid(f,["file","hash","lines"])||!nonempty(f.file)||files.has(f.file)||
         !sources.has(f.file)||sources.get(f.file)!==f.hash||!Array.isArray(f.lines))
        throw new Error("Coverage source does not match analyzed input: "+f?.file);
      files.add(f.file);
      const nodes=byFile.get(f.file)??[],last=ends.get(f.file);
      for(const line of new Set(f.lines)) {
        if(!Number.isSafeInteger(line)||line<1||last===undefined||line>last)
          throw new Error("Coverage line outside analyzed source: "+f.file);
        const key=JSON.stringify([f.file,line]);
        if(!memo.has(key)) {
          const focus=sourceFocus(nodes,line);
          memo.set(key,focus.length?focus.map(n=>n.category==="file"?{file:f.file}:{
            file:f.file,name:n.name,category:n.category,...(n.ordinal===undefined?{}:{ordinal:n.ordinal})
          }):[{file:f.file}]);
        }
        for(const target of memo.get(key))targets.set(hashObject(target),target);
      }
    }
    tests.push({id:test.id,targets:[...targets.entries()].sort(([a],[b])=>cmp(a,b)).map(([,t])=>t)});
  }
  return {schema:"gs-code/test-catalog-v1",tests:tests.sort((a,b)=>cmp(a.id,b.id))};
}
