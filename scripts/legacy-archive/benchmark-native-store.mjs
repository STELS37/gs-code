import {mkdtempSync,rmSync,statSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {nativeNode,applyNativeEdits} from "../src/native-edit-session.mjs";

const count=Number(process.argv[2]??300),edits=Number(process.argv[3]??30);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(edits)||edits<1)
  throw new Error("Expected positive function and edit counts");
const reuseFunctions=!process.argv.includes("--full"),backend=process.argv.includes("--native")?"native":"sqlite";
const dir=mkdtempSync(path.join(tmpdir(),"gs-native-store-bench-"));
const file=path.join(dir,backend==="native"?"program":"program.sqlite");
let store;
try{
  const source=Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result == x + "+i+" = x + "+i+";").join("\n");
  let program=compileNative(source);
  const original=program;
  let fullBytes=Buffer.byteLength(JSON.stringify(program));
  store=openNativeStore(file,{reuseFunctions,backend});
  const t0=performance.now(),first=store.initialize(program),initialMs=performance.now()-t0;
  const samples=[],newObjects=[],serialized=[],visited=[];
  for(let i=0;i<edits;i++){
    const target={function:"f"+(i%count),section:"body",path:[1]};
    const node=nativeNode(program,target);
    const t=performance.now();
    program=applyNativeEdits(program,[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:count+i}}]);
    const saved=store.commit(i,program);
    samples.push(performance.now()-t);
    newObjects.push(saved.inserted);
    serialized.push(saved.serializedFunctions);visited.push(saved.objectsVisited);
    assert.equal(saved.serializedFunctions,reuseFunctions?1:count);
    fullBytes+=Buffer.byteLength(JSON.stringify(program));
  }
  assert.deepEqual(store.checkout(0).program,original);
  assert.deepEqual(store.head().program,program);
  const stats=store.stats();
  store.close();store=null;
  const seen=new Set();
  function measure(file){
    const stat=statSync(file,{bigint:true});
    const identity=stat.dev+":"+stat.ino;
    if(seen.has(identity))return {bytes:0,allocated:0};
    seen.add(identity);
    const result={bytes:stat.isFile()?Number(stat.size):0,allocated:Number(stat.blocks)*512};
    if(stat.isDirectory())for(const name of readdirSync(file)){
      const child=measure(path.join(file,name));result.bytes+=child.bytes;result.allocated+=child.allocated;
    }
    return result;
  }
  const {bytes,allocated}=measure(file);
  const sorted=samples.slice().sort((a,b)=>a-b);
  console.log(JSON.stringify({functions:count,edits,reuseFunctions,backend,serializedFunctionsPerEdit:[Math.min(...serialized),Math.max(...serialized)],objectsVisitedPerEdit:[Math.min(...visited),Math.max(...visited)],initialObjects:first.inserted,initialMs,
    newObjectsPerEdit:[Math.min(...newObjects),Math.max(...newObjects)],
    medianEditAndCommitMs:sorted[Math.floor(sorted.length/2)],...stats,
    storageBytes:bytes,allocatedStorageBytes:allocated,...(backend==="sqlite"?{databaseBytes:bytes}:{}),fullUncompressedJsonHistoryBytes:fullBytes,ratio:fullBytes/bytes,
    scope:"Synthetic programs; comparison to separate uncompressed full JSON snapshots, not optimized Git or compressed archives. Timings include structured edit validation and commit, not proof."
  },null,2));
}finally{store?.close();rmSync(dir,{recursive:true,force:true});}
