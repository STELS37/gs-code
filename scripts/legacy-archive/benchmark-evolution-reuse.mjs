// Compare the actual native repair engine, not a synthetic lookup loop.
// Every measured repair starts from a fresh verifier without a proof space.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {nativeExpressionGraphStats,encodeNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";

const n=Number(process.argv[2]??60),mode=process.argv[3]??"exact",
  count=Number(process.argv[4]??3),topology=Number(process.argv[5]??200);
if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(count)||count<1||
   !Number.isSafeInteger(topology)||topology<1||!["exact","generalized","composed","structural-chain","affine-chain","parametric","learned","algorithm"].includes(mode)||
   mode==="composed"&&count<2)throw new Error("Expected repeats, reuse mode, role count and topology budget");
const chained=mode.endsWith("-chain"),learnedMode=mode==="learned",algorithm=mode==="algorithm",parametric=mode==="parametric"||learnedMode;
const trainingCases=Number(process.argv[6]??32);
if(!Number.isSafeInteger(trainingCases)||trainingCases<1)throw new Error("Expected positive training case count");
const increments=[3,5,7],indices=Array.from({length:count},(_,i)=>i);
const graph=s=>compileNative(s,{schema:nativeGraphSchema}),wire=s=>exportNativeProgramGraph(graph(s));
const delta=i=>increments[i%increments.length],name=i=>mode==="exact"?"f"+i:"target"+i;
const targetBody=i=>mode==="exact"?"q+0":["q*q+1","q+20","q*3+1"][i%3];
const chainBody=b=>mode==="structural-chain"?"(("+b+")+1)*(("+b+")+1)+3":
  "(("+b+")+3)+(("+b+")+3)";
const coefficient=i=>["p+1","p*2+1",String(i+11)][i%3];
const transform=(body,i)=>"(("+body+")+("+coefficient(i)+"))*("+coefficient(i)+")";
const algorithmSpec=(value,cap)=>"(("+value+")<0?-("+value+"):("+value+"))>"+cap+"?"+cap+":(("+value+")<0?-("+value+"):("+value+"))";
const algorithmBody=(value,cap)=>cap+"<(("+value+")>=0?("+value+"):-("+value+"))?"+cap+":(("+value+")>=0?("+value+"):-("+value+"))";
const target=(i,changed)=>algorithm?"fn "+name(i)+"(q:int,p:int)->int = "+
  (changed?algorithmBody(i%2?"q":targetBody(i),"p"):targetBody(i))+";":parametric?"fn "+name(i)+"(q:int,p:int)->int = "+
  (changed?transform(targetBody(i),i):targetBody(i))+";":
  "fn "+name(i)+"(q:int)->int "+(mode==="exact"?"":"requires q>=0 ")+
  "ensures result>="+(chained?"0":"q")+" = "+(changed?chained?chainBody(targetBody(i)):"("+targetBody(i)+")+"+delta(i):targetBody(i))+";";
const baseline=indices.map(i=>target(i,false)).join("\n");
const program=graph(baseline),goals=indices.map(i=>name(i)+" = "+(
  mode==="structural-chain"?"(before.result*before.result+2*before.result+1)+3":
  mode==="affine-chain"?"2*before.result+6":algorithm?algorithmSpec(i%2?"q":"before.result","p"):parametric?transform("before.result",i):"before.result+"+delta(i)));
const expected=indices.map(i=>mode==="exact"?"fn "+name(i)+"(q:int)->int ensures result>=q = q+"+delta(i)+";":target(i,true)).join("\n");
const candidate=graph(expected),root=mkdtempSync(path.join(tmpdir(),"gs-reuse-bench-"));
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const search={maxSites:count,maxCandidates:128,maxTopologySteps:topology,maxIterations:12};
try{
  const author=openEvolutionStore(path.join(root,"author")),peer=openEvolutionStore(path.join(root,"peer")),
    catalog=path.join(root,"catalog"),contributions=[];
  async function train(before,after,goals){
    const c=await author.contribute({proposal:{area:"agent",problem:"Research reuse benchmark",
      hypothesis:"Reuse typed body transformations in an independently verified task"},
      baseline:wire(before),candidate:wire(after),goals});
    assert.equal(c.status,"positive");contributions.push(c.experiment);
    writeEvolutionCatalog(catalog,author.exportBundle(c.proposal));
  }
  let learning;
  if(algorithm){
    const start=performance.now(),records=[];
    for(const absolute of [false,true]){
      const helpers="fn magnitude(v:int)->int=v>=0?v:-v; fn cap(v:int,m:int)->int=m<v?m:v; ",
        prefix=helpers+"fn entry(x:int,k:int)->int=",source=prefix+"x+1;",
        after=graph(prefix+"cap(magnitude("+(absolute?"x":"x+1")+"),k);");
      const session=await createNativeEditSession({program:graph(source),research:author,solver:"native",proofSpace:false});
      try{
        const target={function:"entry",section:"body",path:[]},node=await session.inspect({expectedRevision:0,target});
        const preview=await session.preview({expectedRevision:0,intendedChanges:["entry"],
          goals:["entry="+algorithmSpec(absolute?"x":"before.result","k")],
          operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,
            expression:after.functions.find(f=>f.name==="entry").body}]});
        assert.equal(preview.taskGoals.status,"proven");
        const accepted=await session.accept({expectedRevision:0,id:preview.id});
        assert.equal(accepted.learnedKnowledge.inserted,1);records.push(accepted.learnedKnowledge.records[0]);
      }finally{await session.close();}
    }
    const published=author.publishKnowledge({directory:catalog});
    assert.equal(published.inserted,2);
    const received=await peer.sync({peer:catalog,scope:"knowledge"});
    assert.equal(received.knowledgeChecked,2);assert.equal(received.inserted,2);
    const counts=Object.fromEntries(["program","experiment","evidence"].map(kind=>[kind,peer.find({kind,limit:0}).total]));
    assert.deepEqual(counts,{program:0,experiment:0,evidence:0});
    learning={acceptedCases:2,checks:2,inserted:2,receivedChecks:received.knowledgeChecked,...counts,
      recordBytes:records.reduce((sum,id)=>sum+Buffer.byteLength(JSON.stringify(peer.get(id))),0),trainingMs:performance.now()-start};
  }else if(learnedMode){
    const start=performance.now();let checks=0,inserted=0,reused=0;
    for(let i=0;i<trainingCases;i++){
      const name="training"+i,k=i+3,prefix="fn "+name+"(x:int,k:int)->int = ",
        source=prefix+"x+1;",after=graph(prefix+"((x+1)+"+k+")*"+k+";");
      const session=await createNativeEditSession({program:graph(source),research:peer,solver:"native",proofSpace:false});
      try{
        const target={function:name,section:"body",path:[]},node=await session.inspect({expectedRevision:0,target});
        const preview=await session.preview({expectedRevision:0,intendedChanges:[name],
          goals:[name+"=(before.result+"+k+")*"+k],operations:[{kind:"replace-expression",
            target,expectedNode:node.nodeHash,expression:after.functions[0].body}]});
        assert.equal(preview.taskGoals.status,"proven");
        const accepted=await session.accept({expectedRevision:0,id:preview.id});
        assert.ok(["recorded","reused"].includes(accepted.learnedKnowledge.status));
        checks+=accepted.learnedKnowledge.checks;inserted+=accepted.learnedKnowledge.inserted;reused+=accepted.learnedKnowledge.reused;
      }finally{await session.close();}
    }
    const records=peer.find({kind:"learned",limit:100}).items;
    assert.equal(records.length,1);assert.equal(inserted,1);assert.equal(checks,1);assert.equal(reused,trainingCases-1);
    const counts=Object.fromEntries(["program","experiment","evidence"].map(kind=>[kind,peer.find({kind,limit:0}).total]));
    assert.deepEqual(counts,{program:0,experiment:0,evidence:0});
    learning={acceptedCases:trainingCases,checks,inserted,reused,...counts,
      recordBytes:Buffer.byteLength(JSON.stringify(peer.get(records[0].id))),
      trainingMs:performance.now()-start};
  }else if(mode==="exact")await train(baseline,expected,goals);
  else if(parametric)await train("fn f(x:int,k:int)->int = x+1;",
    "fn f(x:int,k:int)->int = ((x+1)+3)*3;",["f=(before.result+3)*3"]);
  else if(chained){
    const source="fn f(x:int)->int requires x>=0 ensures result>=0 = x+1;";
    const changed=body=>source.replace("x+1;",body+";");
    await train(source,changed("(x+1)+3"),["f = before.result+3"]);
    if(mode==="structural-chain")await train(source,changed("((x+1)+1)*((x+1)+1)"),["f = before.result*before.result+2*before.result+1"]);
    else await train(source,changed("(x+1)+(x+1)"),["f = 2*before.result"]);
  }else{
    const trainFn=(i,changed)=>"fn f"+i+"(x:int)->int ensures result>=x = "+
      (changed?"(x+"+(i+1)+")+"+delta(i):"x+"+(i+1))+";";
    const trainGoals=rows=>rows.map(i=>"f"+i+" = before.result+"+delta(i));
    if(mode==="generalized")await train(indices.map(i=>trainFn(i,false)).join("\n"),
      indices.map(i=>trainFn(i,true)).join("\n"),trainGoals(indices));
    else for(const i of indices.slice(0,Math.min(count,increments.length)))
      await train(trainFn(i,false),trainFn(i,true),trainGoals([i]));
  }
  if(!learnedMode&&!algorithm){
    const receipt=await peer.sync({peer:catalog});
    assert.equal(receipt.divergentReceipts,0);assert.equal(receipt.receiptsCompared,contributions.length);
  }
  const phases={cold:[],reuse:[]},expectedMatch=chained?"chained":{exact:"exact-task",generalized:"generalized",composed:"composed",parametric:"parametric",learned:"parametric",algorithm:"algorithm"}[mode];
  for(let i=0;i<n;i++)for(const phase of i%2?["reuse","cold"]:["cold","reuse"]){
    const session=await createNativeEditSession({program,research:peer,solver:"native",proofSpace:false});
    try{
      const start=performance.now(),r=await session.repair({expectedRevision:0,goals,...search,
        reuseResearch:phase==="reuse",limit:0});
      const elapsedMs=performance.now()-start,solved=r.status==="solution";
      if(solved){
        assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.status,parametric||algorithm?"unchecked":"proven");
        assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
        if(phase==="reuse"||mode==="exact")assert.equal(r.preview.semanticHash,candidate.semanticHash);
      }
      if(phase==="reuse"){
        assert.equal(solved,true);assert.equal(r.knowledgeReuse.selected.match,expectedMatch);
      }
      let bodyGraphNodes=0;
      if(solved){
        const preview=await session.export({expectedRevision:0,id:r.preview.id,format:"ir"});
        const p=importNativeProgramGraph(preview.program);
        bodyGraphNodes=nativeExpressionGraphStats(encodeNativeExpressionGraph(p.functions.map(f=>f.body))).nodes;
      }
      if(algorithm&&phase==="reuse"){
        assert.equal(r.knowledgeReuse.selected.algorithms.length,count);
        assert.equal(new Set(r.knowledgeReuse.selected.algorithms.map(a=>a.identity)).size,Math.min(count,2));
      }
      if(parametric&&phase==="reuse"){
        assert.equal(r.knowledgeReuse.selected.parametric.length,count);
        assert.equal(new Set(r.knowledgeReuse.selected.parametric.map(p=>p.identity)).size,1);
      }
      if(chained&&phase==="reuse")assert.ok(r.knowledgeReuse.selected.chains.every(c=>
        c.method===(mode==="structural-chain"?"structural":"integer-affine")));
      phases[phase].push({status:r.status,elapsedMs,candidates:r.candidatesTried,topologySteps:r.joint?.topologySteps??0,
        chainSearchSteps:r.knowledgeReuse?.selected?.chainSearchSteps??0,
        chainRecipesDerived:r.knowledgeReuse?.selected?.chainRecipesDerived??0,
        ...(solved?{bodyGraphNodes}:{}),verified:r.verified,nativeChecked:r.nativeChecked,externalChecked:r.externalChecked});
    }finally{await session.close();}
  }
  const metrics=Object.keys(phases.cold[0]).filter(k=>k!=="status"&&k!=="bodyGraphNodes"),summary=rows=>{
    const solved=rows.filter(r=>r.status==="solution"),statusCounts={};
    for(const r of rows)statusCounts[r.status]=(statusCounts[r.status]??0)+1;
    return {solved:solved.length,statusCounts,firstMs:rows[0].elapsedMs,
      median:Object.fromEntries(metrics.map(key=>[key,median(rows.map(r=>r[key]))])),
      ...(solved.length?{solvedMedianMs:median(solved.map(r=>r.elapsedMs)),bodyGraphNodes:median(solved.map(r=>r.bodyGraphNodes))}:{})};
  };
  const results=Object.fromEntries(Object.entries(phases).map(([phase,rows])=>[phase,summary(rows)]));
  console.log(JSON.stringify({schema:"gs-code/evolution-reuse-benchmark-v2",mode,runsPerMode:n,roles:count,search,
    experiments:contributions,...(learning?{learning}:{}),baseline:program.semanticHash,expected:candidate.semanticHash,results,
    ...(results.cold.solved===n&&results.reuse.solved===n?{elapsedSpeedup:results.cold.solvedMedianMs/results.reuse.solvedMedianMs}:{}),
    scope:"Actual graph-native repair, imported independently verified evidence or automatically learned abstract identities, fresh native-only verifiers, no persistent proof cache. Both phases have identical search budgets. All successes are checked. Failed searches are counted separately and never used to claim speedup. The parametric and algorithm workloads have exact nonlinear or conditional result goals but no declared function postconditions (unchecked contract report); their relational goals and unaffected behavior are checked. Timings exclude session creation and initial catalog import."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
