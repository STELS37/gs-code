import assert from "node:assert/strict";
import {createNativeRevisionDemand} from "../src/native-computation.mjs";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {encodeNativeValue} from "../src/native-values.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
const count=Number(process.argv[2]??100000),rounds=Number(process.argv[3]??7),repeats=Number(process.argv[4]??5),
  modules=process.argv.includes("--modules"),products=modules||process.argv.includes("--products");
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected count >= 2, positive rounds and repeats");
if(process.argv.includes("--dynamic-fields")||process.argv.includes("--shared-field-facts")){
  const sharing=process.argv.includes("--shared-field-facts"),
    item="record(active:bool,id:int,left:int,right:int)",it="seq("+item+")",
    program=compileNative([
      "fn lookup(rows:"+it+",k:int)->"+item+"=seq_get(rows,find_index(rows,fn(v)=>v.id==k),record(active:false,id:k,left:0,right:0));",
      "fn warm(keys:ints,rows:"+it+")->int=sum(keys,fn(k)=>count(rows,fn(v)=>v.id==k));",
      "fn choice(rows:"+it+",k:int)->int=let v=lookup(rows,k) in v.active?v.left:v.right;",
      "fn report(keys:ints,rows:"+it+")=record(total:sum(keys,fn(k)=>choice(rows,k)),values:map(keys,fn(k)=>choice(rows,k)),enabled:filter(keys,fn(k)=>let v=lookup(rows,k) in v.active&&v.left>0));"
    ].join("\n"),{schema:"gs-code/native-v1"});
  const tableSize=Math.max(128,Math.floor(count/4)),distinct=32,
    keys=Array.from({length:count},(_,i)=>String(i%distinct)),
    rows=Array.from({length:tableSize},(_,i)=>({active:i%2===0,id:String(i),left:String(i+1),right:String(i*3)})),
    initial={keys,rows:{type:it,values:rows.slice()}},sequenceBindings={keys:"keys",rows:"rows"},
    requests=[{function:"report",sequenceBindings,arguments:{}}],warm=[{function:"warm",sequenceBindings,arguments:{}}];
  function oracle(){
    const matched=keys.map(k=>rows[Number(k)]),values=matched.map(v=>BigInt(v.active?v.left:v.right));
    return [{total:String(values.reduce((a,b)=>a+b,0n)),values:values.map(String),
      enabled:keys.filter((_,i)=>matched[i].active&&BigInt(matched[i].left)>0n)}];
  }
  const expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const at=7,prior=rows[at],next=i%3===2?{...prior,active:!prior.active}:
      (i%3===0)===prior.active?{...prior,right:String(1000+i)}:{...prior,left:String(1000+i)};
    rows[at]=next;patches.push({rows:{length:rows.length,edits:[[at,1,[next]]]}});
    expected.push(oracle());
  }
  const budget=32*1024*1024,trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,dynamicFields:sharing||Boolean(i),
      sharedFieldFacts:!sharing||Boolean(i)});
    try{
      const w=d.run(program,warm,{initial});let t=performance.now(),r=d.run(program,requests,{baseSequenceRevision:w.sequenceRevision});
      const coldMs=performance.now()-t,coldWork={hits:r.execution.observedFieldFactHits,evaluated:r.execution.observedFieldFactEvaluations},updates=[],work=[];
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[0]);
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[j+1]);
        const e=r.execution;
        work.push({outerLookups:e.keyedOuterLookups,patchedRows:e.observedPatchedRows,
          dynamicOmissions:e.observedDynamicFieldOmissions,fieldChecks:e.observedFieldChecks,
          factHits:e.observedFieldFactHits,factEvaluations:e.observedFieldFactEvaluations,retainedBytes:e.retainedBytes});
      }
      trials[i].push({coldMs,coldWork,updateMs:median(updates),work});
    }finally{d.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),coldWork:rows[0].coldWork,work:rows[0].work}),
    baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,tableSize,distinct,rounds,edits:repeats,budget,baseline,optimized,
    updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Same GS source, retained index, existing field observations, and resource budget. Only "+(sharing?"shared revision field facts":"dynamic branch field demand")+" differs. Independent oracle verifies all results. Logical retention is not RSS."},null,2));
}else if(process.argv.includes("--field-observations")){
  const meta="record(code:int,label:text)",item="record(active:bool,id:int,meta:"+meta+",price:int)",it="seq("+item+")",
    program=compileNative([
      "fn lookup(rows:"+it+",k:int)->"+item+"=seq_get(rows,find_index(rows,fn(v)=>v.id==k),record(active:false,id:k,meta:record(code:-1,label:\"missing\"),price:0));",
      "fn warm(keys:ints,rows:"+it+")->int=sum(keys,fn(k)=>count(rows,fn(v)=>v.id==k));",
      "fn report(keys:ints,rows:"+it+")=record(amount:sum(keys,fn(k)=>let v=lookup(rows,k) in v.price),codes:map(keys,fn(k)=>let v=lookup(rows,k) in v.meta.code),selected:filter(keys,fn(k)=>let v=lookup(rows,k) in v.active));"
    ].join("\n"),{schema:"gs-code/native-v1"});
  const tableSize=Math.max(128,Math.floor(count/4)),distinct=64,
    labelSize=process.argv.includes("--short-field-payload")?8:512,
    keys=Array.from({length:count},(_,i)=>String(i%distinct)),
    rows=Array.from({length:tableSize},(_,i)=>({active:i%2===0,id:String(i),meta:{code:String(i*7),label:"label-"+i+"-"+("x".repeat(labelSize))},price:String(i*11)})),
    initial={keys,rows:{type:it,values:rows.slice()}},sequenceBindings={keys:"keys",rows:"rows"},
    requests=[{function:"report",sequenceBindings,arguments:{}}],
    warm=[{function:"warm",sequenceBindings,arguments:{}}];
  function oracle(){
    const byId=new Map(rows.map(v=>[v.id,v])),matched=keys.map(k=>byId.get(k));
    return [{amount:String(matched.reduce((s,v)=>s+BigInt(v.price),0n)),
      codes:matched.map(v=>v.meta.code),selected:keys.filter((_,i)=>matched[i].active)}];
  }
  const expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const at=(7+i*13)%distinct,prior=rows[at],next=i%4===0?{...prior,meta:{...prior.meta,label:"new label "+i+"-"+"y".repeat(labelSize)}}:
      i%4===1?{...prior,price:String(10000+i)}:
      i%4===2?{...prior,meta:{...prior.meta,code:String(9000+i)}}:{...prior,active:!prior.active};
    rows[at]=next;patches.push({rows:{length:rows.length,edits:[[at,1,[next]]]}});
    expected.push(oracle());
  }
  const budget=32*1024*1024,trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,fieldObservations:Boolean(i)});
    try{
      const w=d.run(program,warm,{initial});let t=performance.now(),r=d.run(program,requests,{baseSequenceRevision:w.sequenceRevision});
      const coldMs=performance.now()-t,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[0]);
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[j+1]);
        const e=r.execution;
        work.push({outerLookups:e.keyedOuterLookups,patchedRows:e.observedPatchedRows,
          fieldReads:e.observedFieldReads,fieldChecks:e.observedFieldChecks,
          loadedCells:e.keyedFoldLoadedCells,retainedBytes:e.retainedBytes});
      }
      trials[i].push({coldMs,updateMs:median(updates),work});
    }finally{d.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),work:rows[0].work}),
    baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,tableSize,distinct,labelSize,rounds,edits:repeats,budget,
    baseline,optimized,updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Both variants use the same equality index, observed outer repair and retention budget. Only field observation specialization differs. Warm count query admits the shared index. All results checked by independent oracle. Retention is logical accounting, not RSS."},null,2));
}else if(process.argv.includes("--typed-joins")){
  const key="record(id:int,region:text)",item="record(id:int,price:int,region:text,tier:int)",
    rate="record(fee:int,region:text,tier:int)",quote="record(amount:int,item:"+item+",rate:"+rate+")",
    kt="seq("+key+")",it="seq("+item+")",rt="seq("+rate+")",qt="seq("+quote+")";
  const program=compileNative([
    "fn lookup(items:"+it+",k:"+key+")->"+item+"=seq_get(items,find_index(items,fn(v)=>record(id:v.id,region:v.region)==k),record(id:k.id,region:k.region,price:0,tier:-1));",
    "fn tariff(rates:"+rt+",p:"+item+")->"+rate+"=seq_get(rates,find_index(rates,fn(v)=>record(region:v.region,tier:v.tier)==record(region:p.region,tier:p.tier)),record(fee:0,region:p.region,tier:p.tier));",
    "fn quote_for(items:"+it+",rates:"+rt+",k:"+key+")->"+quote+"=let p=lookup(items,k),r=tariff(rates,p) in record(amount:p.price+r.fee,item:p,rate:r);",
    "fn report(keys:"+kt+",items:"+it+",rates:"+rt+")=record(rows:map(keys,fn(k)=>quote_for(items,rates,k)),total:sum(keys,fn(k)=>let q=quote_for(items,rates,k) in q.amount),selected:filter(keys,fn(k)=>let q=quote_for(items,rates,k) in q.amount>=200));",
    "fn warm(keys:"+kt+",items:"+it+",rates:"+rt+")->int=sum(keys,fn(k)=>count(items,fn(v)=>record(id:v.id,region:v.region)==k)+count(rates,fn(v)=>record(region:v.region,tier:v.tier)==record(region:k.region,tier:k.id)));"
  ].join("\n"),{schema:"gs-code/native-v1"});
  const types={keys:kt,items:it,rates:rt},distinct=Math.max(1,Math.floor(count/4)-9),
    bands=Math.max(1,Math.floor(count/16)-1),state={
      keys:Array.from({length:count},(_,i)=>({id:String(i-50),region:i%2?"east":"west"})),
      items:Array.from({length:count},(_,i)=>({id:String(i%distinct),region:i%2?"east":"west",price:String(i),tier:String(i%bands)})),
      rates:Array.from({length:Math.max(1,Math.floor(count/2))},(_,i)=>({fee:String(i%23),region:i%2?"east":"west",tier:String(i%bands)}))
    },initial=Object.fromEntries(Object.entries(state).map(([name,values])=>[name,{type:types[name],values:values.slice()}])),
    sequenceBindings={keys:"keys",items:"items",rates:"rates"},
    requests=[{function:"report",sequenceBindings,arguments:{}}],
    warm=[{function:"warm",sequenceBindings,arguments:{}}],
    id=v=>JSON.stringify([v.id,v.region]),rid=v=>JSON.stringify([v.tier,v.region]);
  function oracle(){
    const byItem=new Map(),byRate=new Map();
    for(const v of state.items)if(!byItem.has(id(v)))byItem.set(id(v),v);
    for(const v of state.rates)if(!byRate.has(rid(v)))byRate.set(rid(v),v);
    const rows=state.keys.map(k=>{
      const item=byItem.get(id(k))??{...k,price:"0",tier:"-1"},
        rate=byRate.get(rid(item))??{fee:"0",tier:item.tier,region:item.region};
      return {item,rate,amount:String(BigInt(item.price)+BigInt(rate.fee))};
    });
    return [{rows,total:String(rows.reduce((a,v)=>a+BigInt(v.amount),0n)),
      selected:state.keys.filter((_,i)=>BigInt(rows[i].amount)>=200n)}];
  }
  const expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const name=i%3===1?"rates":"items",values=state[name],at=(77+i*131)%values.length,
      next={...values[at],...(name==="rates"?{fee:String(9000+i)}:i%3===2?{tier:String(bands+i)}:{price:String(10000+i)})};
    values[at]=next;patches.push({[name]:{length:values.length,edits:[[at,1,[next]]]}});
    expected.push(oracle());
  }
  const budget=32*1024*1024,trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,keyedOuter:Boolean(i)});
    try{
      let t=performance.now(),w=d.run(program,warm,{initial});
      const warmMs=performance.now()-t;
      t=performance.now();let r=d.run(program,requests,{baseSequenceRevision:w.sequenceRevision});
      const coldMs=performance.now()-t,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[0]);
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[j+1]);
        const e=r.execution;
        work.push({indexed:e.keyedFoldDemands,outerLookups:e.keyedOuterLookups,patchedRows:e.observedPatchedRows,
          checks:e.keyedOuterChecks,loadedCells:e.keyedFoldLoadedCells,retainedBytes:e.retainedBytes});
      }
      trials[i].push({warmMs,coldMs,updateMs:median(updates),work});
    }finally{d.close();}
  }
  const summary=rows=>({warmMs:median(rows.map(r=>r.warmMs)),coldMs:median(rows.map(r=>r.coldMs)),
    updateMs:median(rows.map(r=>r.updateMs)),work:rows[0].work}),baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,rateElements:initial.rates.values.length,rounds,edits:repeats,budget,
    baseline,optimized,updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Same GS source, typed inputs, key indexes, retention budget and other optimizations. Warm count query establishes both indexes before the first report. Cold report excludes warm query. All report results checked against independent map oracle. Logical retention is not RSS."},null,2));
}else if(process.argv.includes("--keyed-folds")||process.argv.includes("--keyed-outer")){
  const outer=process.argv.includes("--keyed-outer");
  const program=compileNative(
    "fn locate(xs:ints,k:int)->int=find_index(xs,fn(v)=>v==k); "+
    "fn hits(xs:ints,k:int)->int=count(xs,fn(v)=>v==k); "+
    "fn matched(keys:ints,xs:ints)=record(pos:map(keys,fn(k)=>locate(xs,k)),counts:map(keys,fn(k)=>hits(xs,k)),present:count(keys,fn(k)=>any(xs,fn(v)=>v==k)));",
    {schema:"gs-code/native-v1"});
  const queries=outer?count:Math.max(1,Math.floor(count/2)),keys=Array.from({length:queries},(_,i)=>String(i-50)),
    xs=Array.from({length:count},(_,i)=>String((i*17)%Math.max(1,Math.floor(queries/(outer?4:1))-9))),
    initial={keys,xs},state=xs.map(BigInt),
    requests=[{function:"matched",sequenceBindings:{keys:"keys",xs:"xs"},arguments:{}}],
    oracle=()=>{
      const pos=[],counts=[];let present=0n;
      for(const key of keys.map(BigInt)){
        const first=state.indexOf(key),n=state.filter(v=>v===key).length;
        pos.push(BigInt(first));counts.push(BigInt(n));if(n)present++;
      }
      return [{pos,counts,present}];
    },expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const at=(77+i*131)%state.length,insert=[String(-11-i)],length=state.length,remove=outer&&!process.argv.includes("--keyed-shifts")?1:i%3===2?0:1;
    state.splice(at,remove,...insert.map(BigInt));
    patches.push({xs:{length,edits:[[at,remove,insert]]}});expected.push(oracle());
  }
  const budget=Math.min(64*1024*1024,Math.max(8*1024*1024,count*1024)),
    trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,keyedFolds:outer||Boolean(i),keyedOuter:outer&&Boolean(i)});
    try{
      let t=performance.now(),r=d.run(program,requests,{initial});
      const coldMs=performance.now()-t,coldWork=r.execution,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[0].map(encodeNativeValue));
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values.map(encodeNativeValue),expected[j+1].map(encodeNativeValue));
        const e=r.execution;
        work.push({indexed:e.keyedFoldDemands,indexBuilds:e.keyedFoldIndexBuilds,indexUpdates:e.keyedFoldIndexUpdates,
          loadedCells:e.keyedFoldLoadedCells,firstSteps:e.firstMatchStepEvaluations,ordinarySteps:e.orderedStepEvaluations,
          transitionRows:e.transitionEvaluatedElements,retainedBytes:e.retainedBytes,
          ...(outer?{outerLookups:e.keyedOuterLookups,outerChecked:e.keyedOuterChecks,outerReusedRows:e.keyedOuterReusedRows}: {})});
      }
      trials[i].push({coldMs,updateMs:median(updates),coldWork:{indexed:coldWork.keyedFoldDemands,
        loadedCells:coldWork.keyedFoldLoadedCells,firstSteps:coldWork.firstMatchStepEvaluations,
        ordinarySteps:coldWork.orderedStepEvaluations,transitionRows:coldWork.transitionEvaluatedElements},work});
    }finally{d.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),coldWork:rows[0].coldWork,work:rows[0].work}),
    baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,queries,rounds,edits:repeats,budget,baseline,optimized,
    updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Same GS source, revision scope, retention budget and optimizations except "+(outer?"keyed outer observation repair":"equality key index")+". All outputs independently checked. Loaded cells are index input reads, not total interpreter operations. Retention is logical accounting, not RSS."},null,2));
}else if(process.argv.includes("--observed-filters")){
  const program=compileNative(
    "fn selected(keys:ints,table:ints)->ints=filter(keys,fn(v)=>ints_get(table,v,0)>0); "+
    "fn stats(keys:ints,table:ints)=record(n:ints_len(selected(keys,table)),total:sum(selected(keys,table),fn(v)=>v),first:find_index(selected(keys,table),fn(v)=>v==77));",
    {schema:"gs-code/native-v1"});
  const keys=Array.from({length:count},(_,i)=>String((i*17)%1024)),
    table=Array.from({length:1024},(_,i)=>String(i%7-3)),
    initial={keys,table},state=table.map(BigInt),
    requests=[{function:"stats",sequenceBindings:{keys:"keys",table:"table"},arguments:{}}],
    oracle=()=>{
      const s=keys.map(BigInt).filter(v=>state[Number(v)]>0n);
      return [{n:BigInt(s.length),total:s.reduce((a,v)=>a+v,0n),first:BigInt(s.findIndex(v=>v===77n))}];
    },expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const at=(77+Math.floor(i/2)*19)%table.length,insert=String(i%4<2?9+i:-9-i);
    state[at]=BigInt(insert);patches.push({table:{length:table.length,edits:[[at,1,[insert]]]}});
    expected.push(oracle());
  }
  const budget=Math.min(64*1024*1024,Math.max(8*1024*1024,count*1024)),
    trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,observedFilters:Boolean(i)});
    try{
      let t=performance.now(),r=d.run(program,requests,{initial});
      const coldMs=performance.now()-t,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values,expected[0]);
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values,expected[j+1]);
        const e=r.epochs[0].execution;
        work.push({predicateEvaluations:e.observedStepEvaluations,patchedRows:e.observedPatchedRows,
          observedReads:e.observedPhysicalReads,unchangedBlocks:e.observedFilterUnchangedBlocks,
          orderedElements:e.orderedEvaluatedElements,retainedBytes:r.execution.retainedBytes});
      }
      trials[i].push({coldMs,updateMs:median(updates),work});
    }finally{d.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),work:rows[0].work}),
    baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,lookupElements:table.length,rounds,edits:repeats,budget,baseline,optimized,
    updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Identical revision scope, retention budget and other optimizers; only observed filter repair disabled in baseline. Independent oracles verify all results. Predicate evaluation counters describe the new path, not baseline reads. Logical retention is not RSS."},null,2));
}else if(process.argv.includes("--aligned-streams")){
  const program=compileNative(
    "fn selected(xs:ints,ys:ints)->ints=filter(xs,fn(v,i)=>v>=ints_get(ys,i+3,100)); "+
    "fn stats(xs:ints,ys:ints)=record(n:ints_len(selected(xs,ys)),total:sum(selected(xs,ys),fn(v)=>v),first:find_index(selected(xs,ys),fn(v)=>v==7),weighted:sum(map(selected(xs,ys),fn(v,i)=>v+i),fn(v,i)=>v*v+i));",
    {schema:"gs-code/native-v1"});
  const initial={x:Array.from({length:count},(_,i)=>String(i%19-7)),y:Array.from({length:Math.max(0,count-123)},(_,i)=>String(i%13-6))},
    state=Object.fromEntries(Object.entries(initial).map(([name,values])=>[name,values.map(BigInt)])),
    requests=[{function:"stats",sequenceBindings:{xs:"x",ys:"y"},arguments:{}}],
    oracle=()=>{
      const selected=state.x.filter((v,i)=>v>=(state.y[i+3]??100n));
      return [{n:BigInt(selected.length),total:selected.reduce((a,v)=>a+v,0n),
        first:BigInt(selected.findIndex(v=>v===7n)),
        weighted:selected.reduce((a,v,i)=>a+(v+BigInt(i))**2n+BigInt(i),0n)}];
    },expected=[oracle()],patches=[];
  for(let i=0;i<repeats;i++){
    const patch={},names=i%3===2?["x","y"]:[i%3===0&&state.y.length?"y":"x"];
    for(const name of names){
      const values=state[name],at=i%3===2?Math.min(3,values.length):(997*i+19)%values.length,
        remove=i%3===2?0:1,insert=[String(101+i)],length=values.length;
      values.splice(at,remove,...insert.map(BigInt));
      patch[name]={length,edits:[[at,remove,insert]]};
    }
    patches.push(patch);expected.push(oracle());
  }
  const budget=Math.min(64*1024*1024,Math.max(8*1024*1024,count*1024)),
    trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const d=createNativeRevisionDemand({resources:false,maxMemoBytes:budget,alignedStreams:Boolean(i)});
    try{
      let t=performance.now(),r=d.run(program,requests,{initial});
      const coldMs=performance.now()-t,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values,expected[0]);
      for(const [j,patch] of patches.entries()){
        t=performance.now();r=d.run(program,requests,{baseSequenceRevision:r.sequenceRevision,deltas:[patch]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values,expected[j+1]);
        const e=r.epochs[0].execution;
        work.push({sourceReads:e.residentAlignedSourceReads,secondaryReads:e.residentAlignedSecondaryReads,
          primaryRows:e.residentStreamInputReads,orderedEvaluatedElements:e.orderedEvaluatedElements,
          projectedElements:e.projectionEvaluatedElements,retainedBytes:r.execution.retainedBytes});
      }
      trials[i].push({coldMs,updateMs:median(updates),work});
    }finally{d.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),work:rows[0].work}),
    baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,secondaryElements:initial.y.length,rounds,edits:repeats,budget,baseline,optimized,
    updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Identical admitted inputs, revision scope, budget and other optimizations. Only aligned scalar stream execution is disabled in baseline. All results checked against independent JS oracles. Aligned read counters are actual interpreter reads on the new path, not baseline read counters or physical memory traffic. Retention is logical accounting, not RSS."},null,2));
}else if(process.argv.includes("--revisions")){
  const accumulating=process.argv.includes("--accumulating-shifts"),
    positional=process.argv.includes("--positional-guards"),ordinal=positional||process.argv.includes("--ordinal-streams"),
    streams=ordinal||process.argv.includes("--resident-streams");
  const program=compileNative(ordinal?
    (positional?"fn selected(xs:ints)->ints=filter(xs,fn(v,i)=>v+2*i>="+String(count)+"&&i<"+String(Math.floor(3*count/4))+"); ":
      "fn selected(xs:ints)->ints=filter(xs,fn(v)=>v>=0); ")+
    "fn mapped(xs:ints,k:int)->ints=map(selected(xs),fn(v,i)=>v*k+i); "+
    "fn total(xs:ints,k:int)->int=sum(mapped(xs,k),fn(v,i)=>v*v+i*v); "+
    "fn weighted(xs:ints,k:int)->int=sum(selected(xs),fn(v,i)=>v*i*k); "+
    "fn pure(xs:ints)->int=sum(map(selected(xs),fn(v,i)=>i*i),fn(v)=>v);":
    "fn mapped(xs:ints,k:int)->ints=map(xs,fn(v)=>v*k); "+
    "fn selected(xs:ints,k:int)->ints=filter(mapped(xs,k),fn(v)=>v>=0); "+
    "fn total(xs:ints,k:int)->int=sum(selected(xs,k),fn(v)=>v); "+
    "fn first(xs:ints,k:int)->int=find_index(selected(xs,k),fn(v)=>v==14);",{schema:"gs-code/native-v1"});
  let length=count;
  const requests=(ordinal?["total","weighted","pure"]:["total","first"]).map(name=>({
      function:name,sequenceParameter:"xs",arguments:name==="pure"?{}:{k:2}})),
    initial=Array.from({length:count},(_,i)=>String(i%19-7)),values=initial.map(BigInt),
    patches=Array.from({length:repeats},(_,i)=>{
      if(ordinal){
        const at=accumulating?3:(3+Math.floor(i/2)*7)%count,remove=accumulating?0:i%2,
          insert=remove?[]:[String(101+i)];
        const patch={length,edits:[[at,remove,insert]]};
        length+=insert.length-remove;return patch;
      }
      const at=(3+i*997)%count,insert=String(101+i);
      return {length:count,edits:[[at,1,[insert]]]};
    }),
    oracle=()=>{
      if(ordinal){
        const selected=positional?values.filter((v,i)=>v+2n*BigInt(i)>=BigInt(count)&&i<Math.floor(3*count/4)):values.filter(v=>v>=0n);
        return [selected.reduce((a,v,i)=>{const j=BigInt(i),x=v*2n+j;return a+x*x+j*x;},0n),
          selected.reduce((a,v,i)=>a+v*BigInt(i)*2n,0n),selected.reduce((a,_v,i)=>a+BigInt(i)**2n,0n)];
      }
      const selected=values.map(v=>v*2n).filter(v=>v>=0n);
      return [selected.reduce((a,b)=>a+b,0n),BigInt(selected.findIndex(v=>v===14n))];
    },expected=[oracle()];
  for(const patch of patches){const [at,remove,insert]=patch.edits[0];values.splice(at,remove,...insert.map(BigInt));expected.push(oracle());}
  const budget=Math.min(64*1024*1024,Math.max(8*1024*1024,count*1024)),
    trials=[[],[]],median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  for(let round=0;round<rounds;round++)for(const i of round%2?[1,0]:[0,1]){
    const demand=createNativeRevisionDemand({resources:false,maxMemoBytes:i||streams?budget:0,residentStreams:positional||streams&&Boolean(i),positionalGuards:!positional||Boolean(i)});
    try{
      let t=performance.now(),r=demand.run(program,requests,{initial});
      const coldMs=performance.now()-t,updates=[],work=[];
      assert.deepEqual(r.epochs[0].values,expected[0]);
      for(let j=0;j<patches.length;j++){
        t=performance.now();r=demand.run(program,requests,{baseSequenceRevision:j,deltas:[patches[j]]});
        updates.push(performance.now()-t);
        assert.deepEqual(r.epochs[0].values,expected[j+1]);
        const e=r.epochs[0].execution;
        work.push({projectionEvaluatedElements:e.projectionEvaluatedElements,projectionReusedElements:e.projectionReusedElements,
          orderedEvaluatedElements:e.orderedEvaluatedElements,orderedReusedElements:e.orderedReusedElements,
          firstMatchStepEvaluations:e.firstMatchStepEvaluations,retainedBytes:r.execution.retainedBytes,
          ...(streams?{residentStreamInputReads:e.residentStreamInputReads,residentStreamStageEvaluations:e.residentStreamStageEvaluations,
            residentStreamSinkEvaluations:e.residentStreamSinkEvaluations,residentStreamReusedRows:e.residentStreamReusedRows,
            ...(positional?{positionalGuardChecks:e.positionalGuardChecks,positionalGuardReusedRows:e.positionalGuardReusedRows,positionalGuardInvalidatedBlocks:e.positionalGuardInvalidatedBlocks}: {}),
            ...(ordinal?{residentOrdinalDemands:e.residentOrdinalDemands,residentOrdinalMomentUpdates:e.residentOrdinalMomentUpdates,
              residentOrdinalTranslations:e.residentOrdinalTranslations,residentOrdinalEliminatedStages:e.residentOrdinalEliminatedStages}: {})}: {})});
      }
      trials[i].push({coldMs,updateMs:median(updates),work});
    }finally{demand.close();}
  }
  const summary=rows=>({coldMs:median(rows.map(r=>r.coldMs)),updateMs:median(rows.map(r=>r.updateMs)),
    work:rows[0].work});
  const baseline=summary(trials[0]),optimized=summary(trials[1]);
  console.log(JSON.stringify({elements:count,rounds,edits:repeats,budget,...(ordinal?{scenario:positional?"positional-guard-intervals":"filtered-ordinal-translation",accumulating}:{}),baseline,optimized,
    updateSpeedup:baseline.updateMs/optimized.updateMs,
    scope:"Independent revision-demand calls, same interpreter and exact input edits. "+(positional?"Both variants use the same retention budget and other optimizations; only positional guard intervals are disabled in the baseline. ":streams?"Both variants use the same retention budget; only the scalar resident stream algebra is disabled in the baseline. ":"Baseline has zero retained bytes; optimized reuses the ordinary bounded revision scope without scalar stream fusion. ")+"Timing includes revision admission and evaluation, excludes oracle construction and checking. Work counts refer to logical block/row evaluations and actual interpreter element reads, not physical memory traffic."},null,2));
}else{
const source=`
fn map_step(v:int,i:int,k:int)->int=v*k+i;
fn sum_step(a:int,v:int,i:int)->int=a+v+i;
fn progression(a:int,v:int,i:int,k:int)->int=a+k*k+i*k;
fn stream(x:ints,y:ints,k:int)->int=fold(sum_step,map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),0);
fn length(x:ints,y:ints,k:int)->int=ints_len(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k));
fn element(x:ints,y:ints,i:int,k:int)->int=ints_get(map_ints(map_step,ints_concat(map_ints(map_step,x,2),map_ints(map_step,y,3)),k),i,-1);
fn recurrence(x:ints,y:ints,k:int)->int=fold(progression,map_ints(map_step,ints_concat(x,y),3),0,k);
fn branch(x:ints,y:ints,k:int)=let mapped=map(x,fn(v,i)=>v*k+i+ints_get(y,i,0)), selected=filter(mapped,fn(v,i)=>v>=i) in record(total:sum(selected,fn(v,i)=>v+i),n:ints_len(selected),first:ints_get(selected,0,-1),other:sum(filter(mapped,fn(v)=>v<0),fn(v,i)=>v-i),found:find_index(mapped,fn(v)=>v>=0));
fn first(x:ints,y:ints,k:int)->int=find_index(x,fn(v)=>v== -116);
fn pair(x:ints,y:ints,k:int)->ints=let selected=filter(x,fn(v)=>v>= -116) in ints(ints_get(selected,0,-1),ints_get(selected,2,-2));
fn module_map(x:ints,y:ints,k:int)->ints=map(x,fn(v,i)=>v*k+i+ints_get(y,i,0));
fn module_filter(x:ints,y:ints,k:int)->ints=filter(module_map(x,y,k),fn(v,i)=>v>=i);
fn module_total(x:ints,y:ints,k:int)->int=sum(module_filter(x,y,k),fn(v,i)=>v+i);
fn module_count(x:ints,y:ints,k:int)->int=ints_len(module_filter(x,y,k));
fn module_first(x:ints,y:ints,k:int)->int=ints_get(module_filter(x,y,k),0,-1);
fn module_other(x:ints,y:ints,k:int)->int=sum(filter(module_map(x,y,k),fn(v)=>v<0),fn(v,i)=>v-i);
fn module_found(x:ints,y:ints,k:int)->int=find_index(module_map(x,y,k),fn(v)=>v>=0);
fn modular(x:ints,y:ints,k:int)=record(total:module_total(x,y,k),n:module_count(x,y,k),first:module_first(x,y,k),other:module_other(x,y,k),found:module_found(x,y,k));
`;
const program=compileNative(source);
let t=performance.now();const baseline=compileNativeModule(program,modules?{collectionComposition:false}:{collections:false}),baselineCompileMs=performance.now()-t;
t=performance.now();const optimized=compileNativeModule(program),optimizedCompileMs=performance.now()-t;
const load=async c=>(await import("data:text/javascript,"+encodeURIComponent(c.source))).nativeFunctions;
const a=await load(baseline),b=await load(optimized);
const x=Object.freeze(Array.from({length:Math.floor(count/2)},(_,i)=>BigInt(i%233-116)));
const y=Object.freeze(Array.from({length:count-x.length},(_,i)=>BigInt(i%373-186)));
const index=Array.from({length:128},(_,i)=>BigInt(Math.floor(i*(count-1)/127)));
const samples=[];
function run(fn,name,n){
  let checksum=0n;
  for(let i=0;i<n;i++){
    const k=BigInt(i%11-5);
    const value=name==="element"?fn(x,y,index[i%index.length],k):fn(x,y,k);
    checksum+=["branch","modular"].includes(name)?Object.values(value).reduce((a,b)=>a+b,0n):
      name==="pair"?value[0]+value[1]:value;
  }
  return checksum;
}
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function observed(values){
  let reads=0;
  const array=new Proxy(values,{get(t,k,r){if(typeof k==="string"&&/^[0-9]+$/.test(k))reads++;return Reflect.get(t,k,r);}});
  return {array,reads:()=>reads};
}
for(const name of modules?["modular"]:products?["branch","first","pair"]:["stream","length","element","recurrence"]){
  assert.equal(run(a[name],name,3),run(b[name],name,3));
  if(products)assert.deepEqual(a[name](x,y,3n),b[name](x,y,3n));
  const times=[[],[]],iterations=[repeats,["stream","branch","modular"].includes(name)?repeats:Math.max(repeats,10000)];
  let checksum=[];
  for(let round=0;round<rounds;round++){
    for(const i of round%2?[1,0]:[0,1]){
      t=performance.now();
      const value=run([a[name],b[name]][i],name,iterations[i]);
      times[i].push((performance.now()-t)/iterations[i]);
      if(checksum[i]!==undefined)assert.equal(checksum[i],value);else checksum[i]=value;
    }
  }
  const [baselineMs,optimizedMs]=times.map(median);
  const report=optimized.optimization.changes.find(r=>r.function===name&&(r.method==="collection-demand"||r.method==="collection-recurrence"));
  samples.push({name,baselineMsPerCall:baselineMs,optimizedMsPerCall:optimizedMs,speedup:baselineMs/optimizedMs,
    baselineCallsPerSample:iterations[0],optimizedCallsPerSample:iterations[1],
    eliminatedIntermediateArrays:report.removedMaterializations,eliminatedFullPasses:report.removedFullPasses,
    ...(!products?{eliminatedIntermediateSlots:name==="recurrence"?2*count:3*count}:{
      sourceReads:[a,b].map(m=>{
        const source=observed(x),capture=observed(y);
        m[name](source.array,capture.array,3n);
        return {input:source.reads(),capture:capture.reads()};
      }),uniqueProducerStages:report.producerStages,sharedProducerStages:report.sharedProducerStages,
      finiteDemands:report.finiteDemands,absorbingState:report.absorbingState,callComposition:report.callComposition})});
}
console.log(JSON.stringify({elements:count,rounds,baselineCompileMs,optimizedCompileMs,samples,
 scope:(modules?"Generated JS: identical other optimizers and local collection plans, interprocedural collection composition disabled in the baseline. ":"Generated JS modules in one process, identical other optimizers. ")+"Inputs are allocated before timing. Medians per call, different batch sizes for constant-time cases to limit timing noise. Logical intermediate array slots refer to the baseline execution, not measured heap bytes. Compilation and module loading excluded from execution timings."},null,2));
}
