// Compare complete mathematical execution and automatic physical regions,
// including argument admission, compilation, packing and final materialization.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,runNativeProgram,nativeArguments} from "../src/native-language.mjs";
import {tryNativeOwnedRegion} from "../src/native-owned-sequence.mjs";
import {runNativeBatch,createNativeRevisionDemand} from "../src/native-computation.mjs";
import {runNativeSequenceDemand} from "../src/native-sequence-demand.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

const pair=[
  "fn pair(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k);",
  "fn step(s:ints,i:int,k:int)->ints=i<0?s:pair(s,i,k);",
  "fn run(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);"
].join("\n");
const single="fn step(s:ints,i:int,k:int)->ints=ints_set(s,0,ints_get(s,0,0)+k); fn run(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);";
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function time(fn){
  const start=performance.now(),value=fn();
  return {ms:performance.now()-start,value};
}
if(!process.argv.includes("--demand")&&!process.argv.includes("--versions")&&!process.argv.includes("--graph")&&!process.argv.includes("--dag")&&!process.argv.includes("--pointwise")&&!process.argv.includes("--dense")&&!process.argv.includes("--fanout")&&!process.argv.includes("--mixed-stream")&&!process.argv.includes("--algebraic")&&!process.argv.includes("--joint-moments")&&!process.argv.includes("--resident-joint")&&!process.argv.includes("--affine-windows")&&!process.argv.includes("--observed-graph"))for(const [name,source,n,length,base] of [
  ["dependent",pair,512,513,0n],["dependent",pair,2048,2049,0n],
  ["wide-dependent",pair,2048,2049,2n**45n],
  ["single",single,2048,4,0n],["single",single,20000,4,0n]
]){
  const args={s:Array.from({length},(_,i)=>base+BigInt(i%17-8)),n,k:-3},
    expected=runNativeProgram(compileNative(source),"run",args,{physicalRegions:false}),cold=[];
  for(let i=0;i<5;i++){
    const p=compileNative(source),r=time(()=>runNativeProgram(p,"run",args));
    assert.deepEqual(r.value,expected);cold.push(r.ms);
  }
  const p=compileNative(source),functions=new Map(p.functions.map(f=>[f.name,f])),fn=functions.get("run");
  const prepared=tryNativeOwnedRegion(p,fn,nativeArguments(fn,args),functions);
  if(prepared)assert.deepEqual(prepared.value,expected);
  const routes=[["reference",{physicalRegions:false}],["auto",undefined]],times={reference:[],auto:[]};
  for(let i=-1;i<5;i++)for(const [route,options] of i%2?routes.slice().reverse():routes){
    const r=time(()=>runNativeProgram(p,"run",args,options));assert.deepEqual(r.value,expected);
    if(i>=0)times[route].push(r.ms);
  }
  const referenceMs=median(times.reference),warmMs=median(times.auto),coldMs=median(cold);
  console.log(JSON.stringify({workload:name,iterations:n,length,format:prepared?.execution.format??"mathematical",
    referenceMs,coldMs,warmMs,coldSpeedup:referenceMs/coldMs,warmSpeedup:referenceMs/warmMs,
    regionBytes:prepared?.execution.bytes,compiledBytes:prepared?.execution.compiledBytes,checked:true}));
}

// Include a second baseline which already uses the physical producer,
// but materializes its result before calling separately defined consumers.
if(process.argv.includes("--demand")){
  const source=pair+"\n"+[
    "fn metric(s:ints,j:int)->int=ints_get(s,0,0)+ints_get(s,1,0)+ints_get(s,j,0);",
    "fn read_value(s:ints,j:int)->int=ints_get(s,j,-77);",
    "fn positive_value(s:ints,j:int)->bool=ints_get(s,j,0)>0;",
    "fn report(s:ints,n:int,k:int,j:int)->int=metric(run(s,n,k),j);",
    "fn read(a:ints,count:int,delta:int,j:int)->int=read_value(run(a,count,delta),j);",
    "fn positive(a:ints,count:int,delta:int,j:int)->bool=positive_value(run(a,count,delta),j);"
  ].join("\n");
  for(const [n,length] of [[512,513],[2048,2049],[128,65536]]){
    const p=compileNative(source),s=Array.from({length},(_,i)=>BigInt(i%17-8)),k=-3;
    const requests=[
      {function:"report",arguments:{s,n,k,j:n}},
      {function:"read",arguments:{a:s,count:n,delta:k,j:0}},
      {function:"positive",arguments:{a:s,count:n,delta:k,j:n}},
      {function:"read",arguments:{a:s,count:n,delta:k,j:-1}}
    ];
    const reference=()=>runNativeBatch(p,requests,{physicalRegions:false}).values;
    const materialized=()=>{
      const value=runNativeProgram(p,"run",{s,n,k});
      return [["metric",n],["read_value",0],["positive_value",n],["read_value",-1]]
        .map(([name,j])=>runNativeProgram(p,name,{s:value,j}));
    };
    const expected=materialized(),prepared=runNativeBatch(p,requests);
    assert.deepEqual(prepared.values,expected);
    assert.ok(prepared.execution.ownedRegion);
    // The largest input isolates materialization costs against the
    // already compiled producer; avoid a long quadratic reference run.
    const routes=[["materialized",materialized],["region",()=>runNativeBatch(p,requests).values]];
    if(length<=2049){assert.deepEqual(reference(),expected);routes.unshift(["reference",reference]);}
    const times=Object.fromEntries(routes.map(([name])=>[name,[]]));
    for(let i=-1;i<5;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
      const r=time(fn);assert.deepEqual(r.value,expected);
      if(i>=0)times[name].push(r.ms);
    }
    const cold=[];
    for(let i=0;i<5;i++){
      const next=compileNative(source),r=time(()=>runNativeBatch(next,requests));
      assert.deepEqual(r.value.values,expected);cold.push(r.ms);
    }
    console.log(JSON.stringify({workload:"scalar-demand",iterations:n,length,consumers:requests.length,
      ...Object.fromEntries(Object.entries(times).map(([k,v])=>[k+"Ms",median(v)])),coldMs:median(cold),
      regionBytes:prepared.execution.ownedRegion.bytes,compiledBytes:prepared.execution.ownedRegion.compiledBytes,
      materializedElements:prepared.execution.ownedRegion.materializedElements,producerExecutions:prepared.execution.ownedRegion.producerExecutions,
      hostCalls:prepared.execution.ownedRegion.hostCalls,checked:true}));
  }
}

// Mixed versions previously lost the whole physical route. Also compare
// with an explicit partition into compatible groups using the same compiler.
if(process.argv.includes("--versions")){
  const source=pair+"\n"+[
    "fn read(s:ints,n:int,k:int,j:int)->int=ints_get(run(s,n,k),j,-77);",
    "fn flag(a:ints,count:int,delta:int,j:int)->bool=ints_get(run(a,count,delta),j,0)>0;"
  ].join("\n");
  for(const [length,n,versionCount] of [[513,512,6],[17000,128,12]]){
    const p=compileNative(source),
      inputs=[Array.from({length},(_,i)=>BigInt(i%17-8)),Array.from({length},(_,i)=>BigInt(i%19-9))];
    const groups=Array.from({length:versionCount},(_,v)=>{
      const s=inputs[v%2],k=v-5;
      return [{function:"read",arguments:{s,n,k,j:0}},
        {function:"flag",arguments:{a:s,count:n,delta:k,j:n}},
        {function:"read",arguments:{s,n,k,j:n}}];
    });
    const requests=[0,1,2].flatMap(j=>groups.map(g=>g[j]));
    const expected=[0,1,2].flatMap(j=>groups.map(g=>{
      const {s,k}=g[0].arguments,a=s.slice(),delta=BigInt(k);
      for(let i=0;i<n;i++){const old=a[i];a[i]=old+delta;a[i+1]=old-delta;}
      return j===0?a[0]:j===1?a[n]>0n:a[n];
    }));
    const scheduled=()=>runNativeBatch(p,requests),
      separate=()=>{
        const results=groups.map(g=>runNativeBatch(p,g).values);
        return [0,1,2].flatMap(j=>results.map(r=>r[j]));
      };
    const first=scheduled();assert.deepEqual(first.values,expected);
    const e=first.execution.ownedRegion;assert.equal(e.producerExecutions,versionCount);
    const routes=[["separate",separate],["schedule",()=>scheduled().values]];
    if(length===513)routes.unshift(["reference",()=>runNativeBatch(p,requests,{physicalRegions:false}).values]);
    const times=Object.fromEntries(routes.map(([name])=>[name,[]]));
    for(let i=-1;i<5;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
      const r=time(fn);assert.deepEqual(r.value,expected);
      if(i>=0)times[name].push(r.ms);
    }
    console.log(JSON.stringify({workload:"interleaved-versions",length,iterations:n,versions:versionCount,requests:requests.length,
      ...Object.fromEntries(Object.entries(times).map(([k,v])=>[k+"Ms",median(v)])),
      snapshots:e.snapshots,producerExecutions:e.producerExecutions,workspace:e.workspace,peakSnapshotBytes:e.peakSnapshotBytes,
      separateWorkspaceAllocations:versionCount,materializedElements:e.materializedElements,checked:true}));
  }
}

// A stronger baseline already shares identical results within each
// version. Only common-prefix execution and region lifetimes differ.
if(process.argv.includes("--graph")){
  const source=pair+"\n"+[
    "fn branch(s:ints,n:int,k:int,m:int,d:int)->ints=run(run(s,n,k),m,d);",
    "fn report(s:ints,n:int,k:int,m:int,d:int,j:int)->int=ints_get(branch(s,n,k,m,d),j,0);",
    "fn flag(a:ints,count:int,delta:int,m:int,d:int,j:int)->bool=ints_get(branch(a,count,delta,m,d),j,0)>0;"
  ].join("\n");
  for(const [length,n,m,versions] of [[2049,2048,128,8],[16385,16384,256,12]]){
    const p=compileNative(source),s=Array.from({length},(_,i)=>BigInt(i%17-8)),k=3;
    const groups=Array.from({length:versions},(_,v)=>[
      {function:"report",arguments:{s,n,k,m,d:v-4,j:m}},
      {function:"flag",arguments:{a:s,count:n,delta:k,m,d:v-4,j:0}}
    ]);
    const requests=[0,1].flatMap(i=>groups.map(g=>g[i]));
    function transform(input,count,delta){
      const a=input.slice();
      for(let i=0;i<count;i++){const old=a[i];a[i]=old+delta;if(i+1<a.length)a[i+1]=old-delta;}
      return a;
    }
    const base=transform(s,n,BigInt(k)),leaves=groups.map(g=>transform(base,m,BigInt(g[0].arguments.d))),
      expected=[...leaves.map(a=>a[m]),...leaves.map(a=>a[0]>0n)];
    const scheduled=()=>runNativeBatch(p,requests),
      separate=()=>{
        const outputs=groups.map(g=>runNativeBatch(p,g).values);
        return [0,1].flatMap(j=>outputs.map(x=>x[j]));
      };
    const first=scheduled();
    assert.deepEqual(first.values,expected);
    const graph=first.execution.ownedRegion.versionGraph;
    assert.equal(graph.stages,versions+1);
    assert.equal(graph.avoidedStages,versions-1);
    const routes=[["separate",separate],["graph",()=>scheduled().values]],times={separate:[],graph:[]};
    for(let i=-2;i<7;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
      const r=time(fn);assert.deepEqual(r.value,expected);
      if(i>=0)times[name].push(r.ms);
    }
    console.log(JSON.stringify({workload:"shared-prefix-graph",length,prefixIterations:n,suffixIterations:m,versions,
      separateMs:median(times.separate),graphMs:median(times.graph),
      speedup:median(times.separate)/median(times.graph),separateStages:2*versions,
      graph,workspace:first.execution.ownedRegion.workspace,checked:true}));
  }
}


// Compare independent multi-input physical groups with a single shared
// graph. Both routes use the same machine compiler and exact semantics.
if(process.argv.includes("--dag")){
  const source=[
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn mix(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(mix,n,s,t,k);",
    "fn branch(a:ints,b:ints,n:int,k:int)->ints=join(prep(a,n,3),prep(b,n,5),n,k);",
    "fn read(a:ints,b:ints,n:int,k:int,j:int)->int=ints_get(branch(a,b,n,k),j,0)+ints_get(prep(a,n,3),j,0);",
    "fn flag(a:ints,b:ints,n:int,k:int,j:int)->bool=ints_get(branch(a,b,n,k),j,0)>0;"
  ].join("\n");
  for(const [n,versions] of [[2048,8],[16384,12]]){
    const p=compileNative(source),a=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
      b=Array.from({length:n},(_,i)=>BigInt(i%23-11)),j=n-1;
    const groups=Array.from({length:versions},(_,k)=>[
      {function:"read",arguments:{a,b,n,k:k-4,j}},
      {function:"flag",arguments:{a,b,n,k:k-4,j}}
    ]);
    const requests=[0,1].flatMap(i=>groups.map(g=>g[i]));
    const expected=[...groups.map((_,k)=>2n*a[j]+b[j]+11n+BigInt(k-4)),
      ...groups.map((_,k)=>a[j]+b[j]+8n+BigInt(k-4)>0n)];
    const scheduled=()=>runNativeBatch(p,requests,{pointwiseDemand:false,denseFusion:false}),
      separate=()=>{
        const outputs=groups.map(g=>runNativeBatch(p,g,{pointwiseDemand:false,denseFusion:false}).values);
        return [0,1].flatMap(j=>outputs.map(x=>x[j]));
      };
    const first=scheduled(),e=first.execution.ownedRegion;
    assert.deepEqual(first.values,expected);assert.equal(e.schema,"gs-code/native-owned-dag-v1");
    assert.equal(e.versionGraph.stages,versions+2);
    assert.equal(e.intermediateMaterializedElements,0);
    const routes=[["separate",separate],["dag",()=>scheduled().values]],times={separate:[],dag:[]};
    for(let i=-2;i<7;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
      const r=time(fn);assert.deepEqual(r.value,expected);
      if(i>=0)times[name].push(r.ms);
    }
    console.log(JSON.stringify({workload:"multi-input-graph",length:n,versions,
      separateMs:median(times.separate),dagMs:median(times.dag),speedup:median(times.separate)/median(times.dag),
      separateStages:3*versions,graph:e.versionGraph,workspace:e.workspace,checked:true}));
  }
}


// Independent cell demand against the already optimized physical DAG.
// Both routes include argument admission, graph planning and all results.
if(process.argv.includes("--pointwise")){
  const source=[
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn mix(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn join(s:ints,t:ints,n:int,k:int)->ints=iterate(mix,n,s,t,k);",
    "fn branch(a:ints,b:ints,n:int,k:int)->ints=join(prep(a,n,3),prep(b,n,5),n,k);",
    "fn read(a:ints,b:ints,n:int,k:int,j:int)->int=ints_get(branch(a,b,n,k),j,0)+ints_get(prep(a,n,3),j,0);",
    "fn flag(a:ints,b:ints,n:int,k:int,j:int)->bool=ints_get(branch(a,b,n,k),j,0)>0;"
  ].join("\n");
  for(const [n,versions] of [[2048,8],[16384,12],[65536,12]]){
    const p=compileNative(source),rawA=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
      rawB=Array.from({length:n},(_,i)=>BigInt(i%23-11)),j=n-1;
    const admitted=nativeArguments(p.functions.find(f=>f.name==="read"),{a:rawA,b:rawB,n,k:0,j});
    for(const [mode,a,b] of [["raw",rawA,rawB],["admitted",admitted.get("a"),admitted.get("b")]]){
      const requests=["read","flag"].flatMap(name=>Array.from({length:versions},(_,k)=>({
        function:name,arguments:{a,b,n,k:k-4,j}
      })));
      const expected=[...Array.from({length:versions},(_,k)=>2n*a[j]+b[j]+11n+BigInt(k-4)),
        ...Array.from({length:versions},(_,k)=>a[j]+b[j]+8n+BigInt(k-4)>0n)];
      const dense=()=>runNativeBatch(p,requests,{pointwiseDemand:false,denseFusion:false}),sparse=()=>runNativeBatch(p,requests);
      const first=sparse(),d=dense(),e=first.execution.ownedRegion;
      assert.deepEqual(first.values,expected);assert.deepEqual(d.values,expected);
      assert.equal(e.schema,"gs-code/native-pointwise-demand-v1");
      assert.equal(d.execution.ownedRegion.schema,"gs-code/native-owned-dag-v1");
      const routes=[["dense",dense],["sparse",sparse]],times={dense:[],sparse:[]};
      for(let i=-2;i<7;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
        const r=time(fn);assert.deepEqual(r.value.values,expected);
        if(i>=0)times[name].push(r.ms);
      }
      console.log(JSON.stringify({workload:"pointwise-demand",mode,length:n,versions,
        denseMs:median(times.dense),sparseMs:median(times.sparse),
        speedup:median(times.dense)/median(times.sparse),denseGraph:d.execution.ownedRegion.versionGraph,
        pointwise:e.pointwise,estimatedCellCacheBytes:e.estimatedCellCacheBytes,workspace:e.workspace,checked:true}));
    }
  }
}


// Compare the original owned DAG against synthesized dense GS kernels.
// Use already admitted inputs to separate kernel costs from raw ABI
// admission, while retaining planning and final output materialization.
if(process.argv.includes("--dense")||process.argv.includes("--fanout")){
  const fanout=process.argv.includes("--fanout"),steps=8;
  let expression="s";
  for(let i=0;i<steps;i++)expression="stage("+expression+",t,n,k+"+i+")";
  const source=[
    "fn cell(s:ints,i:int,t:ints,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+ints_get(t,i,0)+k);",
    "fn stage(s:ints,t:ints,n:int,k:int)->ints=iterate(cell,n,s,t,k);",
    "fn pipeline(s:ints,t:ints,n:int,k:int)->ints="+expression+";",
    "fn branch(s:ints,t:ints,n:int,k:int)->ints=stage(pipeline(s,t,n,2),t,n,k);"
  ].join("\n");
  for(const [n,branches] of fanout?[[4096,6],[16384,6],[65536,6],[65536,12]]:[[16384,1],[65536,1],[16384,6],[65536,6]]){
    const p=compileNative(source),fn=p.functions.find(f=>f.name==="pipeline"),
      env=nativeArguments(fn,{s:Array.from({length:n},(_,i)=>BigInt(i%17-8)),
        t:Array.from({length:n},(_,i)=>BigInt(i%23-11)),n,k:2}),
      s=env.get("s"),t=env.get("t"),args={s,t,n,k:2},
      requests=branches===1?[{function:"pipeline",arguments:args}]:
        Array.from({length:branches},(_,k)=>({function:"branch",arguments:{...args,k}}));
    const base=s.map((v,i)=>v+BigInt(steps)*t[i]+BigInt(2*steps+steps*(steps-1)/2)),
      expected=branches===1?[base]:Array.from({length:branches},(_,k)=>base.map((v,i)=>v+t[i]+BigInt(k)));
    const staged=()=>runNativeBatch(p,requests,{pointwiseDemand:false,denseFusion:fanout,fanoutFusion:false}),
      fused=()=>runNativeBatch(p,requests,{pointwiseDemand:false,fanoutFusion:fanout}),
      old=staged(),next=fused(),e=next.execution.ownedRegion;
    assert.deepEqual(old.values,expected);assert.deepEqual(next.values,expected);
    assert.equal(old.execution.ownedRegion.backend,"wasm");
    assert.equal(e.backend,"wasm");
    if(fanout){if(n>=8192)assert.equal(e.fanoutFusion.outputs,branches);else assert.equal(e.fanoutFusion,undefined);}
    else assert.ok(e.denseFusion.fusedStages>0);
    const routes=[["staged",staged],["fused",fused]],times={staged:[],fused:[]};
    for(let i=-2;i<7;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
      const r=time(fn);assert.deepEqual(r.value.values,expected);
      if(i>=0)times[name].push(r.ms);
    }
    console.log(JSON.stringify({workload:fanout?"fanout-fusion":"dense-fusion",length:n,branches,stagedMs:median(times.staged),
      fusedMs:median(times.fused),speedup:median(times.staged)/median(times.fused),
      before:old.execution.ownedRegion.versionGraph,after:e.versionGraph,
      selected:fanout&&e.fanoutFusion?"fanout":"dense",fusion:e.fanoutFusion??e.denseFusion,
      materializedElements:e.materializedElements,checked:true}));
  }
}


// Compare the ordinary previous mixed-demand evaluator with a single
// streamed kernel. Keep reduction order, admission and output creation.
if(process.argv.includes("--mixed-stream")){
  const p=compileNative([
    "fn inc(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(inc,s,k);",
    "fn base(s:ints)->ints=stage(stage(stage(s,1),2),3);",
    "fn branch(s:ints,k:int)->ints=stage(base(s),k);",
    "fn add(a:int,v:int,i:int)->int=a+v;",
    "fn alternate(a:int,v:int,i:int)->int=v-a;",
    "fn weighted(a:int,v:int,i:int,w:ints)->int=a+v*ints_get(w,i,0);",
    "fn total(s:ints,k:int)->int=fold(add,branch(s,k),7);",
    "fn ordered(s:ints,k:int)->int=fold(alternate,branch(s,k),19);",
    "fn dot(s:ints,w:ints,k:int)->int=fold(weighted,branch(s,k),5,stage(w,2));"
  ].join("\n")),entry=p.functions.find(f=>f.name==="dot");
  for(const n of [8193,32769,65536]){
    const env=nativeArguments(entry,{s:Array.from({length:n},(_,i)=>BigInt(i%17-8)),
      w:Array.from({length:n},(_,i)=>BigInt(i%13-6)),k:4}),
      s=env.get("s"),w=env.get("w"),k=4,args={s,k},
      a=s.map(v=>v+10n),
      scalar=[a.reduce((x,v)=>x+v,7n),a.reduce((x,v)=>v-x,19n),
        a.reduce((x,v,i)=>x+v*(w[i]+2n),5n)],
      reductions=[{function:"total",arguments:args},{function:"ordered",arguments:args},
        {function:"dot",arguments:{...args,w}}];
    for(const output of [false,true]){
      const requests=output?[{function:"branch",arguments:args},...reductions]:reductions,
        expected=output?[a,...scalar]:scalar,
        previous=()=>runNativeBatch(p,requests,{fanoutFusion:false}),
        streamed=()=>runNativeBatch(p,requests);
      const before=previous(),after=streamed(),e=after.execution.ownedRegion;
      assert.deepEqual(before.values,expected);assert.deepEqual(after.values,expected);
      assert.equal(e.fanoutFusion.outputs,Number(output));assert.equal(e.fanoutFusion.reductionSlots,3);
      const routes=[["previous",previous],["streamed",streamed]],times={previous:[],streamed:[]};
      for(let i=-2;i<7;i++)for(const [name,fn] of i%2?routes.slice().reverse():routes){
        const r=time(fn);assert.deepEqual(r.value.values,expected);
        if(i>=0)times[name].push(r.ms);
      }
      console.log(JSON.stringify({workload:"mixed-stream",length:n,collectionOutput:output,
        previousMs:median(times.previous),streamedMs:median(times.streamed),
        speedup:median(times.previous)/median(times.streamed),before:before.execution.ownedRegion,
        after:e,checked:true}));
    }
  }
}

// Compare against the immediately preceding machine stream, not the
// unfused interpreter. Admission and all scalar results are included.
if(process.argv.includes("--algebraic")){
  const p=compileNative([
    "fn index_cell(x:int,i:int,k:int)->int=i*i+k;",
    "fn indexed(s:ints,k:int)->ints=map_ints(index_cell,s,k);",
    "fn edit(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k*i);",
    "fn prep(s:ints,n:int,k:int)->ints=iterate(edit,n,s,k);",
    "fn sumstep(a:int,v:int,i:int)->int=a+v;",
    "fn closed(s:ints,n:int,k:int)->int=fold(sumstep,prep(indexed(s,3),n,k),7);",
    "fn data_cell(x:int,i:int,k:int)->int=k*x*x+i*x+3;",
    "fn data(s:ints,k:int)->ints=map_ints(data_cell,s,k);",
    "fn moment(s:ints,k:int)->int=fold(sumstep,data(s,k),17);",
    "fn linear_cell(x:int,i:int,k:int)->int=k*x+i+3;",
    "fn linear_data(s:ints,k:int)->ints=map_ints(linear_cell,s,k);",
    "fn linear(s:ints,k:int)->int=fold(sumstep,linear_data(s,k),17);"
  ].join("\n")),fn=p.functions.find(f=>f.name==="closed");
  for(const n of [8193,65536]){
    const raw=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
      s=nativeArguments(fn,{s:raw,n,k:0}).get("s"),length=BigInt(n),prefix=Math.floor(3*n/4),
      square=length*(length-1n)*(2n*length-1n)/6n,triangle=BigInt(prefix)*BigInt(prefix-1)/2n,
      sum=s.reduce((a,x)=>a+x,0n),sum2=s.reduce((a,x)=>a+x*x,0n),weighted=s.reduce((a,x,i)=>a+x*BigInt(i),0n);
    for(const name of ["closed","linear","moment"]){
      const resources=createNativeResourcePool({maxBytes:32*1024*1024}),count=6,
        requests=Array.from({length:count},(_,k)=>({function:name,arguments:name==="closed"?{s,n:prefix,k:k+1}:{s,k:k+1}})),
        expected=Array.from({length:count},(_,k)=>name==="closed"?
          7n+square+3n*length+BigInt(k+1)*triangle:name==="linear"?
          17n+BigInt(k+1)*sum+length*(length-1n)/2n+3n*length:17n+BigInt(k+1)*sum2+weighted+3n*length),
        previous=()=>runNativeBatch(p,requests,{resources,algebraicDemand:false}),
        algebraic=()=>runNativeBatch(p,requests,{resources});
      const cold=time(algebraic),before=previous(),after=algebraic(),e=after.execution.ownedRegion;
      assert.deepEqual(cold.value.values,expected);assert.deepEqual(before.values,expected);assert.deepEqual(after.values,expected);
      assert.equal(e.schema,"gs-code/native-algebraic-demand-v1");
      const routes=[["previous",previous],["algebraic",algebraic]],times={previous:[],algebraic:[]};
      for(let i=-2;i<7;i++)for(const [key,run] of i%2?routes.slice().reverse():routes){
        const r=time(run);assert.deepEqual(r.value.values,expected);
        if(i>=0)times[key].push(r.ms);
      }
      console.log(JSON.stringify({workload:"algebraic-"+name,length:n,requests:count,
        previousMs:median(times.previous),algebraicMs:median(times.algebraic),coldMs:cold.ms,
        speedup:median(times.previous)/median(times.algebraic),
        previousBackend:before.execution.ownedRegion?.backend??"reference",
        previousStream:before.execution.ownedRegion?.fanoutFusion,
        cold:cold.value.execution.ownedRegion.algebraicDemand,warm:e.algebraicDemand,
        workspace:e.workspace,checked:true}));
      resources.withBudget(0,()=>{});
    }
  }
}

// Shared mixed moments compared with the immediately preceding
// streaming route. Input admission, planning and scalar output remain
// in every timed invocation; retained moments are measured separately.
if(process.argv.includes("--joint-moments")){
  const p=compileNative([
    "fn shift(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn dot(a:int,v:int,i:int,t:ints)->int=a+v*ints_get(t,i,0);",
    "fn total(s:ints,t:ints,k:int)->int=fold(dot,stage(s,k),7,stage(t,2));",
    "fn weighted(a:int,v:int,i:int,t:ints)->int=a+i*v*ints_get(t,i,0);",
    "fn weighted_total(s:ints,t:ints,k:int)->int=fold(weighted,stage(s,k),11,stage(t,2));"
  ].join("\n")),fn=p.functions.find(f=>f.name==="total");
  for(const n of [8193,65536]){
    const rawS=Array.from({length:n},(_,i)=>BigInt(i%17-8)),
      rawT=Array.from({length:n},(_,i)=>BigInt(i%23-11)),
      {s,t}=Object.fromEntries(nativeArguments(fn,{s:rawS,t:rawT,k:0}));
    for(const name of ["total","weighted_total"]){
      const requests=Array.from({length:6},(_,k)=>({function:name,arguments:{s,t,k}})),
        expected=requests.map(({arguments:{k}})=>s.reduce((a,x,i)=>a+(x+BigInt(k))*(t[i]+2n)*(name==="total"?1n:BigInt(i)),name==="total"?7n:11n)),
        resources=createNativeResourcePool({maxBytes:32*1024*1024}),
        previous=()=>runNativeBatch(p,requests,{resources,algebraicDemand:false}),
        joint=()=>runNativeBatch(p,requests,{resources});
      const cold=time(joint),before=previous(),after=joint(),e=after.execution.ownedRegion;
      assert.deepEqual(cold.value.values,expected);assert.deepEqual(before.values,expected);assert.deepEqual(after.values,expected);
      assert.equal(e.backend,"exact-recurrence-graph");assert.equal(e.algebraicDemand.sourceReads,0);
      const routes=[["previous",previous],["joint",joint]],times={previous:[],joint:[]};
      for(let i=-2;i<7;i++)for(const [key,run] of i%2?routes.slice().reverse():routes){
        const r=time(run);assert.deepEqual(r.value.values,expected);
        if(i>=0)times[key].push(r.ms);
      }
      console.log(JSON.stringify({workload:"joint-"+name,length:n,requests:requests.length,
        previousBackend:before.execution.ownedRegion?.backend??"reference",previousMs:median(times.previous),
        jointMs:median(times.joint),coldMs:cold.ms,speedup:median(times.previous)/median(times.joint),
        cold:cold.value.execution.ownedRegion.algebraicDemand,warm:e.algebraicDemand,checked:true}));
      resources.withBudget(0,()=>{});
    }
  }
}

// Compare complete revision demands with and without joint block summaries.
// Every point edit is independently checked against the direct integer sum.
if(process.argv.includes("--resident-joint")){
  const p=compileNative([
    "fn shift(x:int,i:int,k:int)->int=x+k;",
    "fn stage(s:ints,k:int)->ints=map_ints(shift,s,k);",
    "fn dot(a:int,v:int,i:int,t:ints,k:int)->int=a+k*v*ints_get(t,i,0);",
    "fn weighted(a:int,v:int,i:int,t:ints,k:int)->int=a+v*ints_get(t,i,0)+k*i*v;",
    "fn total(s:ints,t:ints,k:int)->int=fold(dot,s,7,t,k);",
    "fn report(s:ints,t:ints,k:int)->int=fold(weighted,stage(s,3),11,stage(t,2),k);"
  ].join("\n"));
  const requests=k=>[
    {function:"total",sequenceBindings:{s:"a",t:"b"},arguments:{k}},
    {function:"total",sequenceBindings:{s:"b",t:"a"},arguments:{k:k+1}},
    {function:"report",sequenceBindings:{s:"a",t:"b"},arguments:{k}}
  ];
  for(const n of [8192,65536]){
    const a=Array.from({length:n},(_,i)=>String(i%17-8)),b=Array.from({length:n},(_,i)=>String(i%23-11)),
      edits=[["a",17,"99"],["b",Math.floor(n/2)+3,"-71"],["a",n-1,"77"],["b",16,"57"]];
    function trial(jointMoments){
      const resources=createNativeResourcePool({maxBytes:24*1024*1024}),
        demand=createNativeRevisionDemand({resources,maxMemoBytes:16*1024*1024,jointMoments}),
        state={a:a.slice(),b:b.slice()},samples=[],reads=[];
      const expected=k=>{
        let dot=0n,weighted=11n;
        for(let i=0;i<n;i++){
          const x=BigInt(state.a[i]),y=BigInt(state.b[i]),v=x+3n;
          dot+=x*y;weighted+=v*(y+2n)+BigInt(k)*BigInt(i)*v;
        }
        return [7n+BigInt(k)*dot,7n+BigInt(k+1)*dot,weighted];
      };
      try{
        let cold=time(()=>demand.run(p,requests(2),{initial:state})),r=cold.value;
        assert.deepEqual(r.epochs[0].values,expected(2));
        const coldReads=r.epochs[0].execution.residentMomentSourceReads;
        for(const [name,i,v] of edits){
          state[name][i]=v;
          const measured=time(()=>demand.run(p,requests(2),{baseSequenceRevision:r.sequenceRevision,
            deltas:[{[name]:{length:n,edits:[[i,1,[v]]]}}]}));
          r=measured.value;assert.deepEqual(r.epochs[0].values,expected(2));samples.push(measured.ms);
          reads.push(r.epochs[0].execution.residentMomentSourceReads);
        }
        const coefficients=time(()=>demand.run(p,requests(19),{baseSequenceRevision:r.sequenceRevision}));
        assert.deepEqual(coefficients.value.epochs[0].values,expected(19));
        return {coldMs:cold.ms,editMs:median(samples),coefficientMs:coefficients.ms,coldReads,editReads:reads,
          coefficientReads:coefficients.value.epochs[0].execution.residentMomentSourceReads,
          retainedBytes:coefficients.value.execution.retainedBytes};
      }finally{demand.close();}
    }
    const samples={previous:[],joint:[]};
    for(let round=0;round<3;round++)
      for(const joint of round%2?[true,false]:[false,true])samples[joint?"joint":"previous"].push(trial(joint));
    const summarize=xs=>({coldMs:median(xs.map(x=>x.coldMs)),editMs:median(xs.map(x=>x.editMs)),
      coefficientMs:median(xs.map(x=>x.coefficientMs)),retainedBytes:median(xs.map(x=>x.retainedBytes)),
      coldReads:xs[0].coldReads,editReads:xs[0].editReads,coefficientReads:xs[0].coefficientReads});
    const previous=summarize(samples.previous),joint=summarize(samples.joint);
    console.log(JSON.stringify({workload:"resident-joint",length:n,requests:3,revisions:4,
      previous,joint,editSpeedup:previous.editMs/joint.editMs,
      coefficientSpeedup:previous.coefficientMs/joint.coefficientMs,checked:true}));
  }
}

// Exact affine windows of the same source and a separately editable
// fixed coefficient. Compare complete revisions, not just leaf kernels.
if(process.argv.includes("--affine-windows")){
  const p=compileNative([
    "fn corr(a:int,v:int,i:int,t:ints,m:int,b:int,k:int)->int=a+k*v*ints_get(t,m*i+b,0)+i*v;",
    "fn self(s:ints,m:int,b:int,k:int)->int=fold(corr,s,7,s,m,b,k);",
    "fn fixed(a:int,v:int,i:int,t:ints,j:int,k:int)->int=a+k*v*ints_get(t,j,0)+i*i*ints_get(t,j,0);",
    "fn scale(s:ints,t:ints,j:int,k:int)->int=fold(fixed,s,11,t,j,k);"
  ].join("\n"));
  for(const n of [8192,65536]){
    const initial=Array.from({length:n},(_,i)=>String(i%23-11)),
      requests=k=>[
        ...[[1,3],[-1,n-1],[2,1]].map(([m,b])=>({function:"self",sequenceBindings:{s:"s"},arguments:{m,b,k}})),
        {function:"scale",sequenceBindings:{s:"s",t:"t"},arguments:{j:17,k}}
      ];
    function trial(jointMoments){
      const resources=createNativeResourcePool({maxBytes:32*1024*1024}),
        demand=createNativeRevisionDemand({resources,maxMemoBytes:24*1024*1024,jointMoments}),
        s=initial.slice(),t=Array(n).fill("3"),edits=[],fixed=[],coeff=[];
      function expected(k){
        const values=[7n,7n,7n,11n],factor=BigInt(t[17]),K=BigInt(k);
        for(let i=0;i<n;i++){
          const v=BigInt(s[i]),I=BigInt(i),iv=I*v;
          values[0]+=K*v*BigInt(s[i+3]??0)+iv;
          values[1]+=K*v*BigInt(s[n-1-i])+iv;
          values[2]+=K*v*BigInt(s[2*i+1]??0)+iv;
          values[3]+=factor*(K*v+I*I);
        }
        return values;
      }
      try{
        let measured=time(()=>demand.run(p,requests(2),{initial:{s,t}})),r=measured.value;
        assert.deepEqual(r.epochs[0].values,expected(2));
        const cold={ms:measured.ms,reads:r.epochs[0].execution.residentMomentSourceReads};
        for(const [i,v] of [[17,"99"],[n-1,"-71"],[Math.floor(n/2)+3,"77"]]){
          s[i]=v;
          measured=time(()=>demand.run(p,requests(2),{baseSequenceRevision:r.sequenceRevision,
            deltas:[{s:{length:n,edits:[[i,1,[v]]]}}]}));r=measured.value;
          assert.deepEqual(r.epochs[0].values,expected(2));
          edits.push({ms:measured.ms,reads:r.epochs[0].execution.residentMomentSourceReads});
        }
        for(const v of ["99","-13","17"]){
          t[17]=v;
          measured=time(()=>demand.run(p,requests(2),{baseSequenceRevision:r.sequenceRevision,
            deltas:[{t:{length:n,edits:[[17,1,[v]]]}}]}));r=measured.value;
          assert.deepEqual(r.epochs[0].values,expected(2));
          fixed.push({ms:measured.ms,reads:r.epochs[0].execution.residentMomentSourceReads});
        }
        for(const k of [5,11,19]){
          measured=time(()=>demand.run(p,requests(k),{baseSequenceRevision:r.sequenceRevision}));r=measured.value;
          assert.deepEqual(r.epochs[0].values,expected(k));
          coeff.push({ms:measured.ms,reads:r.epochs[0].execution.residentMomentSourceReads});
        }
        return {cold,edits,fixed,coeff,bytes:r.execution.retainedBytes};
      }finally{demand.close();}
    }
    const samples={previous:[],affine:[]};
    for(let round=0;round<3;round++)for(const affine of round%2?[true,false]:[false,true])
      samples[affine?"affine":"previous"].push(trial(affine));
    const summarize=xs=>({coldMs:median(xs.map(x=>x.cold.ms)),coldReads:xs[0].cold.reads,
      pointEditMs:median(xs.flatMap(x=>x.edits.map(e=>e.ms))),pointEditReads:xs[0].edits.map(e=>e.reads),
      fixedEditMs:median(xs.flatMap(x=>x.fixed.map(e=>e.ms))),fixedEditReads:xs[0].fixed.map(e=>e.reads),
      coefficientMs:median(xs.flatMap(x=>x.coeff.map(e=>e.ms))),coefficientReads:xs[0].coeff.map(e=>e.reads),
      retainedBytes:median(xs.map(x=>x.bytes))});
    const previous=summarize(samples.previous),affine=summarize(samples.affine);
    console.log(JSON.stringify({workload:"affine-windows",length:n,requests:4,previous,affine,
      pointEditSpeedup:previous.pointEditMs/affine.pointEditMs,fixedEditSpeedup:previous.fixedEditMs/affine.fixedEditMs,
      coefficientSpeedup:previous.coefficientMs/affine.coefficientMs,checked:true}));
  }
}

// Complete revision sessions for data-dependent reads. The prior route
// has the same algebraic planner and retention budget; only observed
// block/row refinement is disabled. Every result is checked independently.
if(process.argv.includes("--observed-graph")&&!process.argv.includes("--observed-pull-multi-compare")){
  const p=compileNative([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn direct(s:ints,t:ints)->int=fold(step,s,7,t);",
    "fn chain(s:ints,t:ints,u:ints)->int=fold(step,s,11,lookup(t,u));"
  ].join("\n"));
  const option=name=>process.argv.find(a=>a.startsWith(name+"="))?.slice(name.length+1);
  const budgetMiB=Number(option("--observed-budget-mib")??48),length=option("--observed-length"),
    only=process.argv.includes("--observed-only"),measureHeap=process.argv.includes("--observed-heap"),
    comparePlans=process.argv.includes("--observed-scalar-compare"),
    comparePull=process.argv.includes("--observed-pull-compare");
  if(comparePlans&&comparePull)throw new Error("Choose one observed comparison");
  if(!Number.isFinite(budgetMiB)||budgetMiB<=0||length&&(!Number.isSafeInteger(Number(length))||Number(length)<4096)||
    measureHeap&&!global.gc)throw new Error("Invalid observed benchmark options; heap measurement requires --expose-gc");
  const memory=()=>{global.gc();global.gc();const m=process.memoryUsage();return m.heapUsed+m.arrayBuffers;};
  for(const n of length?[Number(length)]:[8192,65536])for(const workload of comparePull?["chain","dense-chain"]:["direct","chain"]){
    const s=Array.from({length:n},(_,i)=>String(workload==="dense-chain"?i:i%1024)),
      initial=Array.from({length:n},(_,i)=>String(i%2048)),
      data=Array.from({length:n},(_,i)=>String(i%19-9)),
      requests=[workload==="direct"?{function:"direct",sequenceBindings:{s:"s",t:"u"},arguments:{}}:
        {function:"chain",sequenceBindings:{s:"s",t:"t",u:"u"},arguments:{}}];
    function trial(observedBlocks){
      const resources=createNativeResourcePool({maxBytes:Math.max(64,budgetMiB)*1024*1024}),
        demand=createNativeRevisionDemand({resources,maxMemoBytes:Math.floor(budgetMiB*1024*1024),
          observedBlocks:comparePlans||comparePull||observedBlocks,observedScalarPlans:comparePlans?observedBlocks:true,
          observedPull:comparePull?observedBlocks:!comparePlans}),
        state={s:s.slice(),t:initial.slice(),u:data.slice()},unused=[],used=[];
      const expected=()=>state.s.reduce((a,x,i)=>{
        const j=Number(x),v=workload==="direct"?state.u[j]:state.u[Number(state.t[j])];
        return a+BigInt(v??0)*BigInt(i);
      },workload==="direct"?7n:11n);
      const validate=r=>assert.equal(r.epochs[0].values[0],expected());
      function measure(r){
        const e=r.value.epochs[0].execution;
        return {ms:r.ms,steps:e.observedStepEvaluations,points:e.observedPointChecks,
          repaired:e.observedPatchedRows,reused:e.observedReusedRows+e.observedProjectionReusedRows,
          compiled:e.observedScalarPlanRows??0,physicalReads:e.observedPhysicalReads??0,
          projectedRows:e.observedPullProjectedRows??0,cacheHits:e.observedPullCacheHits??0,
          memoBytes:e.observedPullMemoBytes??0};
      }
      try{
        const before=measureHeap?memory():undefined;
        let measured=time(()=>demand.run(p,requests,{initial:state})),r=measured.value;
        validate(r);const cold=measure(measured);
        for(const [i,value,affected] of [[n-1,"97",false],[17,"99",true],[n-2,"-83",false],[17,"-71",true],[33,"57",true]]){
          state.u[i]=value;
          measured=time(()=>demand.run(p,requests,{baseSequenceRevision:r.sequenceRevision,
            deltas:[{u:{length:n,edits:[[i,1,[value]]]}}]}));
          r=measured.value;validate(r);(affected?used:unused).push(measure(measured));
        }
        return {cold,used,unused,bytes:r.execution.retainedBytes,evidenceBytes:r.execution.sharedEvidenceBytes??0,
          evidenceNodes:r.execution.sharedEvidenceNodes??0,evidenceHits:r.execution.sharedEvidenceHits??0,
          heapDelta:measureHeap?memory()-before:undefined};
      }finally{demand.close();}
    }
    const samples={previous:[],observed:[]};
    for(let round=0;round<3;round++)for(const enabled of only?[true]:round%2?[true,false]:[false,true])
      samples[enabled?"observed":"previous"].push(trial(enabled));
    const summarize=xs=>({coldMs:median(xs.map(x=>x.cold.ms)),coldSteps:xs[0].cold.steps,
      unusedMs:median(xs.flatMap(x=>x.unused.map(e=>e.ms))),unusedSteps:xs[0].unused.map(e=>e.steps),
      usedMs:median(xs.flatMap(x=>x.used.map(e=>e.ms))),usedSteps:xs[0].used.map(e=>e.steps),
      usedPointChecks:xs[0].used.map(e=>e.points),usedRepairs:xs[0].used.map(e=>e.repaired),
      compiledRows:xs[0].cold.compiled,physicalReads:xs[0].cold.physicalReads,
      pullProjectedRows:xs[0].cold.projectedRows,pullCacheHits:xs[0].cold.cacheHits,pullMemoBytes:xs[0].cold.memoBytes,
      retainedBytes:median(xs.map(x=>x.bytes)),evidenceBytes:median(xs.map(x=>x.evidenceBytes)),
      evidenceNodes:median(xs.map(x=>x.evidenceNodes)),evidenceHits:median(xs.map(x=>x.evidenceHits)),
      ...(measureHeap?{heapAndBuffersDelta:median(xs.map(x=>x.heapDelta))}:{})});
    const observed=summarize(samples.observed),previous=only?undefined:summarize(samples.previous);
    let snapshot;
    if((comparePlans||comparePull)&&!only){
      const measurements={previous:[],direct:[]};
      const expected=s.reduce((a,x,i)=>{
        const j=Number(x),v=workload==="direct"?data[j]:data[Number(initial[j])];
        return a+BigInt(v??0)*BigInt(i);
      },workload==="direct"?7n:11n);
      for(let round=0;round<5;round++)for(const enabled of round%2?[true,false]:[false,true]){
        const measured=time(()=>runNativeSequenceDemand(p,requests,{initial:{s,t:initial,u:data}},
          {resources:false,maxMemoBytes:Math.floor(budgetMiB*1024*1024),observedScalarPlans:comparePlans?enabled:true,
            observedPull:comparePull?enabled:false}));
        const e=measured.value.epochs[0];
        assert.equal(e.values[0],expected);
        measurements[enabled?"direct":"previous"].push({ms:measured.ms,steps:e.execution.observedDirectRows,
          projected:e.execution.observedPullProjectedRows,retained:measured.value.execution.retainedBytes,
          bytes:measured.value.execution.sharedEvidenceBytes??0});
      }
      const stats=xs=>({ms:median(xs.map(x=>x.ms)),directRows:xs[0].steps,pullProjectedRows:xs[0].projected,
        retainedBytes:median(xs.map(x=>x.retained)),evidenceBytes:median(xs.map(x=>x.bytes))});
      snapshot={previous:stats(measurements.previous),direct:stats(measurements.direct)};
      snapshot.speedup=snapshot.previous.ms/snapshot.direct.ms;
    }
    console.log(JSON.stringify({workload:"observed-"+workload,length:n,requests:1,budgetMiB,comparePlans,comparePull,observed,
      ...(previous?{previous,unusedSpeedup:previous.unusedMs/observed.unusedMs,usedSpeedup:previous.usedMs/observed.usedMs}:{}),
      ...(snapshot?{snapshot}:{}),checked:true}));
  }
}

// Cross-root virtual projection demand and adaptive memo admission.
// All variants compute the same GS program and are independently checked.
if(process.argv.includes("--observed-graph")&&process.argv.includes("--observed-pull-multi-compare")){
  const option=name=>process.argv.find(a=>a.startsWith(name+"="))?.slice(name.length+1),
    n=Number(option("--observed-length")??65536),budgetMiB=Number(option("--observed-budget-mib")??48),
    lawCompare=process.argv.includes("--observed-pull-law-compare"),
    economyCompare=process.argv.includes("--observed-pull-economy-compare"),
    feedbackCompare=process.argv.includes("--observed-pull-feedback-compare"),
    proofCompare=process.argv.includes("--observed-pull-proof-compare"),
    repairCompare=proofCompare||process.argv.includes("--observed-pull-repair-compare"),
    spanCompare=economyCompare||feedbackCompare||repairCompare||process.argv.includes("--observed-pull-span-compare"),
    factoredCompare=process.argv.includes("--observed-pull-factored-compare"),
    basisCompare=process.argv.includes("--observed-pull-basis-compare")||spanCompare||factoredCompare,
    rounds=Number(option("--observed-rounds")??3);
  if([lawCompare,spanCompare,factoredCompare,process.argv.includes("--observed-pull-basis-compare")].filter(Boolean).length>1)
    throw new Error("Choose one observed multi-root comparison");
  if(!Number.isSafeInteger(n)||n<4096||!Number.isFinite(budgetMiB)||budgetMiB<=0||!Number.isSafeInteger(rounds)||rounds<1)
    throw new Error("Invalid observed multi-root benchmark options");
  const weights=spanCompare?[[2,3],[-1,5],[7,-2],[1,1],[3,4],[5,1]]:
      factoredCompare?[[2],[-3],[5],[7],[-11],[13]]:
      [[2,3,1,5],[-2,7,2,-7],[1,1,-1,9],[7,-4,3,11],[-5,11,4,-3],[13,-9,-2,1]],
    changedWeights=weights.map(([a,b,c,d],i)=>spanCompare?[a+2*b+i,b-a-3]:
      factoredCompare?[a+31+i]:[a+19+i,b-13-i,c+7,d-5]),
    factor="(ints_get(t,v,0)+j+1)",
    offset=(a,b,c,d)=>spanCompare?
      "("+2*a+")*ints_get(t,v,0)+("+3*a+")*ints_get(t,v,0)*ints_get(t,v,0)+("+5*b+")*j*ints_get(t,v,0)+("+7*b+")*j*j*ints_get(t,v,0)":
      factoredCompare?"("+a+")*("+Array(6).fill(factor).join("*")+")":
      "("+a+")*ints_get(t,v,0)*j+("+b+")*ints_get(t,v,0)+("+c+")*j*j+("+d+")",
    basisProgram=coefficients=>compileNative([
      "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
      "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
      ...coefficients.flatMap(([a,b,c,d],i)=>[
        "fn basis_step_"+i+"(acc:int,v:int,j:int,t:ints)->int=acc+"+offset(a,b,c,d)+";",
        "fn basis_root_"+i+"(s:ints,t:ints,u:ints)->int=fold(basis_step_"+i+",s,"+(i+7)+",lookup(t,u));"
      ])
    ].join("\n")),
    p=basisCompare?basisProgram(weights):compileNative([
    "fn gather(x:int,i:int,t:ints)->int=ints_get(t,x,-1);",
    "fn lookup(s:ints,t:ints)->ints=map_ints(gather,s,t);",
    "fn step(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*i;",
    "fn step2(a:int,v:int,i:int,t:ints)->int=a+ints_get(t,v,0)*(i+1);",
    "fn first(s:ints,t:ints,u:ints)->int=fold(step,s,7,lookup(t,u));",
    "fn second(s:ints,t:ints,u:ints)->int=fold(step2,s,11,lookup(t,u));",
    "fn peek(t:ints,u:ints,j:int)->int=ints_get(lookup(t,u),j,-7);",
    "fn compound(s:ints,t:ints,u:ints)->int=first(s,t,u)+ints_len(lookup(t,u));"
  ].join("\n")),opts={resources:false,maxMemoBytes:Math.floor(budgetMiB*1024*1024)};
  const revised=basisCompare?basisProgram(changedWeights):undefined;
  for(const workload of lawCompare||basisCompare?["sparse-multi","dense-multi"]:["sparse-multi","dense-multi","dense-single"]){
    const dense=workload!=="sparse-multi",multi=workload!=="dense-single",
      s=Array.from({length:n},(_,i)=>String(dense?i:i%512)),
      q=Array.from({length:n},(_,i)=>String(dense?i:i%512+256)),
      t=Array.from({length:n},(_,i)=>String(repairCompare?i:i%2048)),
      u=Array.from({length:n},(_,i)=>String(i%19-9)),
      req=(name,bindings,args={})=>({function:name,sequenceBindings:bindings,arguments:args}),
      first=req("first",{s:"s",t:"t",u:"u"}),
      requests=basisCompare?weights.map((_,i)=>req("basis_root_"+i,{s:"s",t:"t",u:"u"})):
        multi?[req("peek",{t:"t",u:"u"},{j:17}),first,
        req("second",{s:"q",t:"t",u:"u"}),req("compound",{s:"s",t:"t",u:"u"})]:[first],
      routes=proofCompare?[["repeated",{observedProofReuse:false}],["shared-proof",{}]]:
        repairCompare?[["full-leaf",{observedSparseRepair:false}],["sparse-mask",{}]]:
        feedbackCompare?[["structural",{observedPullFeedback:false}],["passive",{}]]:
        economyCompare?[["previous",{observedPullEconomy:false}],["economy",{}]]:spanCompare?[["monomial",{observedPullSpan:false}],["span",{}]]:
        factoredCompare?[["read-law",{observedPullMoments:false}],["factored",{}]]:
        basisCompare?[["read-law",{observedPullMoments:false}],["basis",{}]]:multi?(lawCompare?
        [["aligned",{observedPullReadLaws:false}],["read-law",{}]]:
        [["eager",{observedPull:false}],["shared",{observedPullAligned:false}],["aligned",{}]]):
        [["first-hit",{observedPullAdaptive:false}],["adaptive",{}]],
      samples=Object.fromEntries(routes.map(([name])=>[name,[]]));
    function expected(state,coefficients=weights){
      const get=i=>BigInt(state.u[Number(state.t[i])]??-1);
      if(basisCompare)return coefficients.map(([a,b,c,d],i)=>state.s.reduce((sum,x,j)=>{
        const v=get(Number(x)),at=BigInt(j);
        return sum+(spanCompare?BigInt(a)*(2n*v+3n*v*v)+BigInt(b)*(5n*at*v+7n*at*at*v):
          factoredCompare?BigInt(a)*(v+at+1n)**6n:
          BigInt(a)*v*at+BigInt(b)*v+BigInt(c)*at*at+BigInt(d));
      },BigInt(i+7)));
      const a=state.s.reduce((a,v,i)=>a+get(Number(v))*BigInt(i),7n);
      if(!multi)return [a];
      const b=state.q.reduce((a,v,i)=>a+get(Number(v))*BigInt(i+1),11n);
      return [get(17),a,b,a+BigInt(state.t.length)];
    }
    function trial(config){
      const state={s:s.slice(),q:q.slice(),t:t.slice(),u:u.slice()},
        d=createNativeRevisionDemand({...opts,...config});
      const stats=(r,coefficients)=>{
        assert.deepEqual(r.value.epochs[0].values,expected(state,coefficients));
        const e=r.value.epochs[0].execution;
        return {ms:r.ms,rows:e.observedPullProjectedRows,folds:e.observedPullFolds,foldHits:e.observedPullFoldHits,
          sourceReads:e.observedPhysicalReads,sharedHits:e.observedPullSharedHits,steps:e.observedStepEvaluations,
          alignedGroups:e.observedPullAlignedGroups,alignedSinks:e.observedPullAlignedSinks,
          alignedRows:e.observedPullAlignedRows,driverReads:e.observedPullAlignedDriverReads,
          rowHits:e.observedPullRowHits,rowWorkspaceBytes:e.observedPullRowWorkspaceBytes,
          evidenceShares:e.observedPullEvidenceShares,transferShares:e.observedPullTransferShares,
          lawLeaves:e.observedPullLawSharedLeaves,lawRows:e.observedPullLawSharedRows,
          lawComparedRows:e.observedPullLawComparedRows,validationHits:e.observedPullEvidenceValidationHits,
          observedReads:e.observedReads,evidenceReplays:e.observedPullEvidenceReplays,
          directRows:e.observedDirectRows,basisRows:e.observedPullBasisRows,basisTerms:e.observedPullBasisTerms,
          basisConsumers:e.observedPullBasisConsumers,basisPrefixes:e.observedPullBasisPrefixes,
          basisCombinations:e.observedPullBasisCombinations,
          spanRank:e.observedPullSpanRank,spanWidth:e.observedPullSpanWidth,
          factoredConsumers:e.observedPullFactoredConsumers,
          quotedRows:e.observedPullEconomyQuotedRows,quoteProbes:e.observedPullEconomyProbes,
          proofBuilds:e.observedPullSpanProofBuilds,proofReuses:e.observedPullSpanProofReuses,
          repairRows:e.observedPatchedRows,repairBlocks:e.observedRepairBlocks,
          repairVisited:e.observedRepairVisitedRows,repairAvoided:e.observedRepairAvoidedRows,
          repairCostSamples:e.observedPullRepairCostSamples,repairCostForecasts:e.observedPullRepairCostForecasts,
          pointChecks:e.observedPointChecks,impactChecks:e.observedImpactChecks,
          proofValidationHits:e.observedProofValidationHits,proofValidationWorkspaceBytes:e.observedProofValidationWorkspaceBytes,
          proofCoverageReuses:e.observedProofCoverageReuses,proofCoverageBuilds:e.observedProofCoverageBuilds,
          costSamples:e.observedPullCostSamples,costForecasts:e.observedPullCostForecasts,
          costSelections:e.observedPullCostSelections,costCpuNs:e.observedPullCostCpuNs,
          costProfileBytes:e.observedPullCostProfileBytes,costDeclines:e.observedPullCostDeclines,
          memoBytes:e.observedPullMemoBytes,probationBytes:e.observedPullProbationBytes,
          workspaceBytes:e.observedPullWorkspaceBytes,skippedAdmissions:e.observedPullMemoSkips,
          retainedBytes:r.value.execution.retainedBytes};
      };
      try{
        let r=time(()=>d.run(p,requests,{initial:state}));
        const cold=stats(r);
        let trained;
        if(feedbackCompare){
          const samples=[cold];
          for(let round=1;round<=5;round++){
            const size=dense?n:512,inserted=state.s.map((_,i)=>String((i+round*7919)%size));
            state.s=inserted;
            r=time(()=>d.run(p,requests,{baseSequenceRevision:r.value.sequenceRevision,deltas:[{s:{length:n,edits:[[0,n,inserted]]}}]}));
            samples.push(stats(r));
          }
          trained={...samples.at(-1),ms:median(samples.slice(1).map(s=>s.ms)),
            costSamples:samples.reduce((n,s)=>n+s.costSamples,0),
            costForecasts:samples.reduce((n,s)=>n+s.costForecasts,0),
            costSelections:samples.reduce((n,s)=>n+s.costSelections,0),
            costCpuNs:samples.reduce((n,s)=>n+s.costCpuNs,0),
            costProfileBytes:Math.max(...samples.map(s=>s.costProfileBytes)),
            costDeclines:samples.reduce((n,s)=>n+s.costDeclines,0),
            executedRevisions:samples.length};
        }
        const sequence=r.value.sequenceRevision;
        state.u[n-1]="97";
        r=time(()=>d.run(p,requests,{baseSequenceRevision:sequence,deltas:[{u:{length:n,edits:[[n-1,1,["97"]]]}}]}));
        const unused=stats(r),next=r.value.sequenceRevision;
        state.u[17]="99";
        r=time(()=>d.run(p,requests,{baseSequenceRevision:next,deltas:[{u:{length:n,edits:[[17,1,["99"]]]}}]}));
        const used=stats(r);
        let repairs;
        if(repairCompare){
          const samples=[used];
          for(let round=1;round<=8;round++){
            const at=dense?17+Math.floor(n/16)*round:17+round*7;
            state.u[at]=String(111+round);
            r=time(()=>d.run(p,requests,{baseSequenceRevision:r.value.sequenceRevision,deltas:[{u:{length:n,edits:[[at,1,[state.u[at]]]]}}]}));
            samples.push(stats(r));
          }
          repairs={...samples.at(-1),ms:median(samples.map(s=>s.ms)),
            ...Object.fromEntries(["repairRows","repairBlocks","repairVisited","repairAvoided","repairCostSamples","repairCostForecasts","sourceReads","pointChecks","impactChecks",
              "proofValidationHits","proofCoverageReuses","proofCoverageBuilds"].map(k=>[k,samples.reduce((n,s)=>n+s[k],0)])),
            revisions:samples.length};
        }
        const coefficients=basisCompare?stats(time(()=>d.run(revised,requests,{baseSequenceRevision:r.value.sequenceRevision})),changedWeights):undefined;
        const once=stats(time(()=>runNativeSequenceDemand(p,requests,{initial:state},{...opts,...config})));
        let regroup;
        if(economyCompare){
          const separate=createNativeRevisionDemand({...opts,...config});
          try{
            let single;
            for(let i=0;i<requests.length;i++){
              single=separate.run(p,[requests[i]],i?{baseSequenceRevision:single.sequenceRevision}:{initial:state});
              assert.deepEqual(single.epochs[0].values,[expected(state)[i]]);
            }
            regroup=stats(time(()=>separate.run(p,requests,{baseSequenceRevision:single.sequenceRevision})));
          }finally{separate.close();}
        }
        return {cold,unused,used,once,...(coefficients?{coefficients}:{}),...(regroup?{regroup}:{}),...(trained?{trained}:{}),...(repairs?{repairs}:{})};
      }finally{d.close();}
    }
    for(let round=0;round<rounds;round++)
      for(const [name,config] of round%2?routes.slice().reverse():routes)samples[name].push(trial(config));
    const results=Object.fromEntries(Object.entries(samples).map(([name,rows])=>[name,
      Object.fromEntries((repairCompare?["cold","unused","used","repairs","coefficients","once"]:feedbackCompare?["cold","trained","unused","used","coefficients","once"]:economyCompare?["cold","unused","used","coefficients","once","regroup"]:basisCompare?["cold","unused","used","coefficients","once"]:["cold","unused","used","once"])
        .map(k=>[k,{...rows[0][k],ms:median(rows.map(r=>r[k].ms))}]))]));
    console.log(JSON.stringify({workload:"observed-"+(proofCompare?"proof-":repairCompare?"repair-":feedbackCompare?"feedback-":economyCompare?"economy-":spanCompare?"span-":factoredCompare?"factored-":basisCompare?"basis-":"")+workload,length:n,requests:requests.length,budgetMiB,rounds,results,checked:true}));
  }
}
