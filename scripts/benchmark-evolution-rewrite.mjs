// Reproduce a learned compiler law through two independent research
// stores, then measure actual generated JS and verify machine candidates.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";

const repeats=Number(process.argv[2]??30),samples=Number(process.argv[3]??256);
if(!Number.isSafeInteger(repeats)||repeats<1||!Number.isSafeInteger(samples)||samples<1)
  throw new Error("Expected positive repetition and sample counts");
const graph=s=>compileNative(s,{schema:nativeGraphSchema}),wire=s=>exportNativeProgramGraph(graph(s));
const median=rows=>[...rows].sort((a,b)=>a-b)[Math.floor(rows.length/2)];
const startDir=mkdtempSync(path.join(tmpdir(),"gs-rewrite-bench-"));
const timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
try{
  const author=openEvolutionStore(path.join(startDir,"author")),peer=openEvolutionStore(path.join(startDir,"peer")),
    catalog=path.join(startDir,"catalog");
  const receipt=await author.contribute({proposal:{area:"compiler",problem:"Difference of squares uses two exact multiplications",
    hypothesis:"A proved factored representation can reduce arithmetic work on independent inputs."},
    baseline:wire("fn difference(x:int,y:int)->int=x*x-y*y;"),
    candidate:wire("fn difference(x:int,y:int)->int=(x-y)*(x+y);")});
  assert.equal(receipt.status,"positive");
  writeEvolutionCatalog(catalog,author.exportBundle(receipt.proposal));
  const imported=await peer.sync({peer:catalog});assert.equal(imported.divergentReceipts,0);
  const {value:rewrites,ms:deriveMs}=timed(()=>peer.optimizationRules());
  assert.equal(rewrites.count,1);
  const resident=timed(()=>{for(let i=0;i<100;i++)assert.equal(peer.optimizationRules(),rewrites);});
  const compile={ordinary:[],learned:[]};
  for(let i=0;i<repeats;i++){
    // Different argument names force fresh expression identities; parsing
    // is outside the measurement. Alternate measurement order.
    const a="a"+i,b="b"+i,c="c"+i,program=graph("fn delta("+a+":int,"+b+":int,"+c+":int)->int=("+
      a+"+"+c+")*("+c+"+"+a+")-("+b+"-"+c+")*("+b+"-"+c+");");
    for(const mode of i%2?["learned","ordinary"]:["ordinary","learned"]){
      const result=timed(()=>compileNativeModule(program,mode==="learned"?{rewrites}:undefined));
      if(mode==="learned")assert.ok(result.value.optimization.changes.some(r=>r.researchRules?.length));
      compile[mode].push(result.ms);
    }
  }
  const program=graph("fn delta(a:int,b:int)->int=a*a-b*b;"),ordinary=compileNativeModule(program),learned=compileNativeModule(program,{rewrites});
  const a=(await import("data:text/javascript,"+encodeURIComponent(ordinary.source))).nativeFunctions.delta;
  const b=(await import("data:text/javascript,"+encodeURIComponent(learned.source))).nativeFunctions.delta;
  let state=0xc2b2ae3d27d4eb4fn;
  function randomWord(){
    state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;
    state=BigInt.asUintN(64,state^(state<<17n));return state;
  }
  function value(bits){
    let n=0n;for(let i=0;i<bits;i+=64)n=(n<<64n)|randomWord();
    return BigInt.asUintN(bits,n)|(1n<<BigInt(bits-1));
  }
  function execute(fn,inputs){
    let total=0n;
    for(const [x,y] of inputs)total^=fn(x,y);
    return total;
  }
  const runtime=[];
  for(const bits of [128,1024,8192]){
    const inputs=Array.from({length:samples},(_,i)=>[value(bits),i%2?value(bits):-value(bits)]);
    for(const [x,y] of inputs)assert.equal(a(x,y),b(x,y));
    const expected=execute(a,inputs),rows={ordinary:[],learned:[]};
    // Warm both generated functions before measured alternating batches.
    for(let i=0;i<5;i++){assert.equal(execute(a,inputs),expected);assert.equal(execute(b,inputs),expected);}
    for(let i=0;i<repeats;i++)for(const mode of i%2?["learned","ordinary"]:["ordinary","learned"]){
      const r=timed(()=>execute(mode==="ordinary"?a:b,inputs));assert.equal(r.value,expected);rows[mode].push(r.ms);
    }
    const ordinaryMs=median(rows.ordinary),learnedMs=median(rows.learned);
    runtime.push({bits,ordinaryMs,learnedMs,speedup:ordinaryMs/learnedMs});
  }
  const machine=graph("fn delta(a:int,b:int)->int requires a>=0 && a<=100 && b>=0 && b<=100=a*a-b*b;");
  const targets=["x86_64-sysv","armv7m-thumb","riscv32-ilp32"].map(target=>{
    const reports=[compileNativeMachine(machine,"delta",{target}),compileNativeMachine(machine,"delta",{target,rewrites})];
    const summary=r=>({bytes:r.hex.length/2,cost:r.selection.estimatedCost,method:r.selection.method,
      status:r.evidence.status});
    assert.ok(reports.every(r=>r.evidence.status==="verified"));
    assert.ok(reports[1].selection.estimatedCost<=reports[0].selection.estimatedCost);
    return {target,ordinary:summary(reports[0]),learned:summary(reports[1])};
  });
  console.log(JSON.stringify({schema:"gs-code/evolution-rewrite-benchmark-v1",repeats,samples,experiment:receipt.experiment,
    rule:rewrites.rules[0].rule,deriveMs,meanResidentLookupMs:resident.ms/100,
    compilationMedianMs:{ordinary:median(compile.ordinary),learned:median(compile.learned)},
    javascript:{ordinaryBytes:Buffer.byteLength(ordinary.source),learnedBytes:Buffer.byteLength(learned.source),
      changes:learned.optimization.changes,runtime},targets,
    scope:"Independently imported source law, canonical native DAGs, exact output equality. JS runtime includes a shared XOR checksum. Machine cost is target-specific static selection cost, not measured runtime. Compilation timing excludes parsing. Results are workload-specific."},null,2));
}finally{rmSync(startDir,{recursive:true,force:true});}
