// Local measured selection of independently verified native machine
// implementations. The evolution journal and proof memo own persistence;
// only a winning artifact (not every candidate) is retained.
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {hostname,cpus,tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {z} from "./zero-dep-schema.mjs";
import {hashObject,digest} from "./snapshot.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,evaluateNativeGraph} from "./native-expression-graph.mjs";
import {machineFunction,machineDomain,machinePolynomial,polynomialIdentity,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {machineControlPlan} from "./native-machine-control.mjs";
import {machineAssembly} from "./native-machine-control-codegen.mjs";
import {nativeRewriteIdentity} from "./native-arithmetic-opt.mjs";
import {verifyNativeMachine} from "./native-machine-verify.mjs";
import {compileNativeMachine} from "./native-machine.mjs";
import {selectMeasuredArithmetic} from "./native-arithmetic-feedback.mjs";
import {createTimingFamilyIndex} from "./native-arithmetic-economy.mjs";

const schema="gs-code/machine-timing-v1",sampleCount=256,repeatCount=9,minGainBps=500;
const corpusCount=2;
const id=z.string().regex(/^[a-f0-9]{64}$/),natural=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  positive=natural.min(1),ps=positive;
const kernelRecipe=z.tuple([natural.max(31),z.string().min(1).max(128),z.boolean(),z.boolean(),
  z.enum(["source","heavy-first","heavy-reverse","last-use","minimum-peak"])]),
  recipeHeader={width:z.union([z.literal(32),z.literal(64)]),interpretation:z.enum(["signed","unsigned"]),stack:z.boolean()},
  recipeShape=z.union([
    z.strictObject({...recipeHeader,kernel:kernelRecipe}),
    z.strictObject({...recipeHeader,layout:z.tuple([z.number().int().min(-1).max(63),z.boolean()]),
      leaves:z.array(z.tuple([kernelRecipe,z.boolean()])).min(1).max(512),
      observations:z.array(kernelRecipe).max(6),guards:z.array(z.tuple([kernelRecipe,z.boolean()])).max(512)})
  ]).refine(r=>JSON.stringify(r).length<=4096&&
    (r.width===32||r.interpretation==="signed"),"Machine construction recipe representation");
export function checkedMachineConstructionRecipe(value){
  const result=recipeShape.safeParse(value);
  return result.success?result.data:undefined;
}
// Fragment policies are stored once in a discovering receipt. Exact
// scheduling inputs identify the fragment; no parent-function identity
// or previous executable bytes are required for reconstruction.
const fragmentFields=[id,id,kernelRecipe,positive],
  fragmentShape=z.union([z.tuple(fragmentFields),z.tuple([...fragmentFields,natural])]),
  fragmentGraphShape=z.strictObject({schema:z.literal("gs-code/native-expression-dag-v1"),
    nodes:z.array(z.looseObject({})).min(1).max(2048),roots:z.array(natural).min(1).max(128)});
function decodeFragmentGraph(graph){
  if(JSON.stringify(graph).length>65536)throw new Error("Machine fragment graph capacity");
  const roots=decodeNativeExpressionGraph(graph,new Map(Array.from({length:6},(_,i)=>["$"+i,"int"])));
  if(!roots.every(isNativeArithmeticRegion))throw new Error("Machine fragment arithmetic graph");
  return roots;
}
const artifactShape=z.strictObject({
  hex:z.string().regex(/^(?:[a-f0-9]{2})+$/).max(32768),codeHash:id,
  width:z.union([z.literal(32),z.literal(64)]),interpretation:z.enum(["signed","unsigned"]),
  bytes:positive.max(16384),stackBytes:natural,instructions:positive,
  estimatedCost:positive,estimatedPathCost:positive,estimatedShortPathCost:positive,shape:id.optional(),recipe:recipeShape.optional()
});
export const machineTimingBody=z.strictObject({
  schema:z.literal(schema),key:id,environment:id,computation:id,workload:id,family:id.optional(),target:z.literal("x86_64-sysv"),
  incumbent:id,selected:id,outcome:z.enum(["retained","improved"]),artifact:artifactShape,
  samples:z.literal(sampleCount*corpusCount),repeats:z.literal(repeatCount),distribution:z.literal("admitted-abi-box"),
  measurements:z.array(z.strictObject({plan:id,medianPs:ps,lowerPs:ps,upperPs:ps,
    medianRatioBps:ps,upperRatioBps:ps,confirmationMedianRatioBps:ps,confirmationUpperRatioBps:ps,bytes:positive,estimatedCost:positive,estimatedPathCost:positive,shape:id.optional(),recipe:recipeShape.optional()})).min(2).max(6),
  guidance:z.strictObject({mode:z.enum(["family-guided","recipe-replay"]),nominees:positive.max(6),measured:positive.max(6),
    relatedComputations:positive,receipts:z.array(id).max(12)}).optional(),
  construction:z.strictObject({mode:z.enum(["search","recipe-replay"]),schedules:positive,layouts:natural,
    fragmentHits:natural.optional(),fragmentMisses:natural.optional(),fragmentRejected:natural.optional(),
    avoidedSchedules:natural.optional(),fragmentRootHits:natural.optional()}).optional(),
  fragments:z.array(fragmentShape).max(128).optional(),
  fragmentGraph:fragmentGraphShape.optional(),
  elapsedMs:z.number().finite().nonnegative()
}).superRefine((r,c)=>{
  const ids=new Set(r.measurements.map(m=>m.plan)),selected=r.measurements.find(m=>m.plan===r.selected);
  if(ids.size!==r.measurements.length||!ids.has(r.incumbent)||!selected||
     r.artifact.codeHash!==r.selected||r.artifact.hex.length!==2*r.artifact.bytes||
     digest(Buffer.from(r.artifact.hex,"hex"))!==r.selected||
     selected.bytes!==r.artifact.bytes||selected.estimatedCost!==r.artifact.estimatedCost||
     selected.estimatedPathCost!==r.artifact.estimatedPathCost||
     (r.selected!==r.incumbent)!==(r.outcome==="improved")||
     (r.outcome==="improved"&&(Math.max(selected.upperRatioBps,selected.confirmationUpperRatioBps)>10000-minGainBps||Math.max(selected.medianRatioBps,selected.confirmationMedianRatioBps)>=10000))||
     r.measurements.some(m=>m.lowerPs>m.medianPs||m.medianPs>m.upperPs||!!m.shape!==!!r.family)||
     !!r.artifact.shape!==!!r.family||selected.shape!==r.artifact.shape||
     (selected.recipe?hashObject(selected.recipe):null)!==(r.artifact.recipe?hashObject(r.artifact.recipe):null)||
     r.artifact.recipe&&(r.artifact.width!==r.artifact.recipe.width||r.artifact.interpretation!==r.artifact.recipe.interpretation)||
     r.guidance&&(r.guidance.measured!==r.measurements.length||r.guidance.measured>r.guidance.nominees||!r.family)||
     (r.guidance?.mode==="recipe-replay")!==(r.construction?.mode==="recipe-replay")||
     r.construction?.mode==="recipe-replay"&&r.measurements.some(m=>!m.recipe)||
     r.fragments&&new Set(r.fragments.map(f=>f[0])).size!==r.fragments.length)
    c.addIssue({code:"custom",message:"Inconsistent local machine timing receipt"});
  try{
    const roots=r.fragmentGraph?decodeFragmentGraph(r.fragmentGraph):[];
    const used=new Set();
    for(const f of r.fragments??[])if(f.length===5){
      if(f[4]>=roots.length)throw new Error("Missing machine fragment root");
      used.add(f[4]);
    }
    if(used.size!==roots.length)throw new Error("Unreferenced machine fragment root");
  }catch(error){c.addIssue({code:"custom",message:error.message});}
});
let environment;
function localEnvironment(){
  if(process.platform!=="linux"||process.arch!=="x64")return;
  if(environment!==undefined)return environment||undefined;
  const cc=spawnSync("gcc",["--version"],{encoding:"utf8",timeout:3000});
  if(cc.error||cc.status!==0){environment=null;return;}
  const root=new URL("./",import.meta.url),files=[...readdirSync(root).filter(f=>/^native-(?:machine|arithmetic|recurrence|polynomial|quadratic|expression|rewrite|integer-box|language|semantics|lexer|parser|program-codec|syntax|values|append|linear)/.test(f)&&f.endsWith(".mjs")),
    "../scripts/legacy-archive/generated/native-optimization.mjs","../scripts/legacy-archive/generated/native-graph.mjs"].sort();
  let cpu="";
  try{cpu=readFileSync("/proc/cpuinfo","utf8").split("\n\n")[0].split("\n").filter(l=>/^(vendor_id|cpu family|model\s|model name|stepping|microcode|flags)\s*:/.test(l)).join("\n");}catch{}
  environment=hashObject([schema,hostname(),cpus()[0]?.model??"",cpu,process.platform,process.arch,
    process.versions.node,cc.stdout,files.map(f=>[f,digest(readFileSync(new URL(f,root)))])]);
  return environment;
}
// Exact normalized arithmetic and control identity. The proof checker
// still validates actual bytes against the original source function.
const computationCache=new WeakMap();
function coefficientClass(value){
  const x=value<0n?-value:value,sign=value<0n?-1:1;
  // Encoding-relevant classes: unit, power of two, LEA scale, and
  // signed-immediate width. Constants of distinct magnitude may share
  // a cost footprint but never an exact executable identity.
  const kind=x===0n?"zero":x===1n?"unit":(x&(x-1n))===0n?"pow2:"+x.toString(2).length:
    [3n,5n,9n].includes(x)?"lea:"+x:x<=127n?"small":x<=2147483647n?"i32":x<=9223372036854775807n?"i64":"wide";
  return [sign,kind];
}
function termFootprint(terms){
  return terms.map(t=>[t.powers.join(","),coefficientClass(t.coefficient)]).sort(([a],[b])=>a<b?-1:a>b?1:0);
}
function machineComputation(fn,scale,target){
  let entries=computationCache.get(fn);
  if(!entries){entries=new Map();computationCache.set(fn,entries);}
  const k=target+":"+scale;
  if(entries.has(k))return entries.get(k);
  try{
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i])),
      requirements=mapNativeExpressionGraph(fn.requires,(n,args)=>{
        if(n.op==="var"&&names.has(n.name))return {...n,name:names.get(n.name)};
        return args===undefined?n:{...n,args};
      }),
      contract=encodeNativeExpressionGraph(requirements),domain=machineDomain(fn,target),
      box=fn.parameters.map(p=>domain.box.get(p.name).map(String)),
      plan=isNativeArithmeticRegion(fn.body)?undefined:machineControlPlan(fn,target);
    let exact,shape;
    if(!plan){
      const [terms]=machinePolynomial(fn,[fn.body]);
      exact=polynomialIdentity(terms);shape=termFootprint(terms);
    }else{
      // Hash bottom-up, so construction IDs, traversal order and
      // redundant equivalent arithmetic spellings cannot change a key.
      // Keep actual guards in BOTH identities: their thresholds affect
      // the sampled distribution of taken control paths.
      const exactNodes=new Map(),shapeNodes=new Map();
      for(const n of plan.order.slice().reverse()){
        exactNodes.set(n,n.kind==="leaf"?hashObject(["leaf",polynomialIdentity(n.terms)]):
          hashObject(["branch",n.guard.key,exactNodes.get(n.yes),exactNodes.get(n.no)]));
        shapeNodes.set(n,n.kind==="leaf"?hashObject(["leaf",termFootprint(n.terms)]):
          hashObject(["branch",n.guard.key,shapeNodes.get(n.yes),shapeNodes.get(n.no)]));
      }
      exact=exactNodes.get(plan.root);shape=shapeNodes.get(plan.root);
    }
    const header=[target,fn.parameters.length,String(scale),contract,box,!!plan],
      computation=hashObject(["gs-code/machine-canonical-computation-v1",header,exact]),
      family=hashObject(["gs-code/machine-cost-family-v1",header,shape]);
    const result=Object.freeze({computation,family,box});
    entries.set(k,result);return result;
  }catch(error){
    if(!(error instanceof MachineLoweringUnsupported))throw error;
    entries.set(k,undefined);
  }
}
// Cost-family projection of the common local timing journal. Multiple
// variants with the same footprint are conservatively combined; the
// family identifies an opportunity, not transferable correctness.
function machinePairKey(context,family,from,to){
  return hashObject(["gs-code/machine-cost-pair-v1",context.environment,family,from,to]);
}
function machinePairs(record){
  const r=record.body;if(!r.family)return [];
  const base=r.measurements.find(m=>m.plan===r.incumbent);
  if(!base?.shape)return [];
  const result=new Map();
  for(const m of r.measurements){
    if(m.plan===base.plan||!m.shape||m.shape===base.shape)continue;
    const key=machinePairKey(r,r.family,base.shape,m.shape),upper=Math.max(m.upperRatioBps,m.confirmationUpperRatioBps),old=result.get(key);
    if(old&&old.upperRatioBps>=upper)continue;
    result.set(key,{context:r.key,computation:r.computation,receipt:record.id,lowerPs:base.lowerPs,
      upperRatioBps:upper,elapsedMs:r.elapsedMs,samples:r.samples,repeats:r.repeats,candidates:r.measurements.length});
  }
  return [...result];
}
// A second projection of the SAME receipts indexes compiler recipes by
// family. Only independently explored static incumbents can train the
// construction strategy; replayed searches never amplify their support.
function machineRecipeKey(context,family){
  return hashObject(["gs-code/machine-recipe-family-v1",context.environment,family]);
}
function recipeIdentity(row){return hashObject([row.shape,row.recipe]);}
function machineRecipeCases(record){
  const r=record.body;
  if(!r.family||r.construction?.mode!=="search"||r.construction.fragmentHits)return [];
  const incumbent=r.measurements.find(m=>m.plan===r.incumbent);
  if(!incumbent?.recipe||!incumbent.shape)return [];
  const base={shape:incumbent.shape,recipe:incumbent.recipe},alternatives=[];
  for(const m of r.measurements){
    if(m.plan===r.incumbent||!m.recipe||!m.shape||m.shape===base.shape)continue;
    alternatives.push({shape:m.shape,recipe:m.recipe,upperRatioBps:Math.max(m.upperRatioBps,m.confirmationUpperRatioBps)});
  }
  return [[machineRecipeKey(r,r.family),{context:r.key,computation:r.computation,
    receipt:record.id,receipts:[record.id],base,alternatives,nominees:r.guidance?.nominees??r.measurements.length}]];
}
function mergeMachineRecipeCase(a,b){
  // Rule snapshots of the same computation do not manufacture independent
  // experience. Conflicting incumbents prevent reuse; only common
  // alternatives survive and their less favorable measurements prevail.
  const receipts=[...new Set([...a.receipts,...b.receipts])].sort();
  if(a.conflict||b.conflict||recipeIdentity(a.base)!==recipeIdentity(b.base))return {...a,conflict:true,receipts};
  const rows=new Map(b.alternatives.map(r=>[recipeIdentity(r),r]));
  return {...a,receipts,nominees:Math.max(a.nominees,b.nominees),alternatives:a.alternatives.flatMap(r=>{
    const q=rows.get(recipeIdentity(r));return q?[{...r,upperRatioBps:Math.max(r.upperRatioBps,q.upperRatioBps)}]:[];
  })};
}
export function guideMachineRecipes(cases){
  if(!cases||cases.length<2||cases.some(r=>r.conflict))return;
  const base=cases[0].base,identity=recipeIdentity(base);
  if(cases.some(r=>recipeIdentity(r.base)!==identity))return;
  const groups=new Map();
  for(const c of cases){
    const unique=new Map();
    for(const r of c.alternatives){
      const key=recipeIdentity(r),old=unique.get(key);
      if(!old||r.upperRatioBps>old.upperRatioBps)unique.set(key,r);
    }
    for(const [key,r] of unique){
      const group=groups.get(key)??{row:{shape:r.shape,recipe:r.recipe},support:0,upper:0};
      group.support++;group.upper=Math.max(group.upper,r.upperRatioBps);groups.set(key,group);
    }
  }
  const rows=[...groups.values()].sort((a,b)=>a.upper-b.upper||b.support-a.support||
    recipeIdentity(a.row).localeCompare(recipeIdentity(b.row))),
    corroborated=rows.filter(r=>r.support>=2),lead=corroborated[0];
  // Retain the previous static construction as reference, and compare
  // two distinct alternatives on the new input corpora. One lane may
  // investigate a recipe seen only once rather than overfit the history.
  if(!lead)return;
  const exploration=rows.find(r=>r.support<2&&r.row.shape!==lead.row.shape)??corroborated.find(r=>r.row.shape!==lead.row.shape);
  if(!exploration)return;
  const nominees=Math.max(...cases.map(c=>c.nominees));
  if(nominees<=3)return;
  return {recipes:[base,lead.row,exploration.row],guidance:{mode:"recipe-replay",nominees,
    relatedComputations:cases.length,receipts:[...new Set(cases.flatMap(c=>c.receipts))].sort().slice(0,12)}};
}
// An exact local fragment is an independently selectable arithmetic
// kernel, not a prediction that the entire new function will be fast.
// Keep the cost-model environment in the index namespace. The source
// graph is positional and intentionally excludes the enclosing control
// path and function name; the new domain proof is performed at use.
export function machineFragmentIdentity(body,{target,width,interpretation,stack,scale,outputRegister,reservedRegisters,
    optimize,scheduling,objective,rewrites,semanticCache}){
  try{
    const signature=JSON.stringify(body.parameters.map(p=>[p.name,p.type]));
    let entries=semanticCache?.get(body.body);
    if(!entries&&semanticCache){entries=new Map();semanticCache.set(body.body,entries);}
    let polynomial=entries?.get(signature);
    if(polynomial===undefined){
      polynomial=polynomialIdentity(machinePolynomial(body,[body.body])[0]);
      entries?.set(signature,polynomial);
    }
    return hashObject(["gs-code/machine-fragment-v2",target,width,interpretation,stack,String(scale),
      outputRegister??null,reservedRegisters,body.parameters.map(p=>p.type),optimize,scheduling,objective,
      nativeRewriteIdentity(rewrites)??null,polynomial]);
  }catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;}
}
export function positionalMachineFragmentRoot(body,root){
  const names=new Map(body.parameters.map((p,i)=>[p.name,"$"+i]));
  return mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"){
      if(!names.has(n.name))throw new Error("Unknown machine fragment operand");
      return {op:"var",type:"int",name:names.get(n.name)};
    }
    if(n.op==="literal")return {op:"literal",type:"int",value:String(n.value)};
    return {op:n.op,type:"int",args};
  })[0];
}
export function bindMachineFragmentRoot(body,root){
  if(!isNativeArithmeticRegion(root))throw new Error("Invalid arithmetic fragment root");
  const names=new Map(body.parameters.map((p,i)=>["$"+i,p.name]));
  return mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"){
      if(!names.has(n.name))throw new Error("Invalid machine fragment operand");
      return {...n,name:names.get(n.name)};
    }
    return args===undefined?n:{...n,args};
  })[0];
}
export function packMachineFragments(fragments){
  const entries=[...fragments].sort((a,b)=>b.row[3]-a.row[3]||a.row[0].localeCompare(b.row[0])).slice(0,128),
    roots=[],rows=entries.map(({row,root})=>{
      if(!root)return row;
      const i=roots.length;roots.push(root);return [...row,i];
    });
  if(!roots.length)return {rows};
  const graph=encodeNativeExpressionGraph(roots);
  if(graph.nodes.length>2048||JSON.stringify(graph).length>65536)return {rows:entries.map(e=>e.row)};
  return {rows,graph};
}
// An incremental, replaceable projection, not another persistent store.
// Identical observations share one lookup entry. Disagreement disables
// replay for that exact key until the current receipts agree again.
function createMachineFragmentIndex(){
  const contexts=new Map(),buckets=new Map(),choices=new Map();
  const namespace=(env,key)=>env+":"+key;
  function add(record){
    const r=record.body,touched=new Set();
    for(const key of contexts.get(r.key)??[]){
      const bucket=buckets.get(key);bucket.delete(r.key);
      if(!bucket.size)buckets.delete(key);
      touched.add(key);
    }
    const keys=[],roots=r.fragmentGraph?decodeFragmentGraph(r.fragmentGraph):[];
    for(const [key,shape,kernel,schedules,root] of r.fragments??[]){
      const full=namespace(r.environment,key);
      if(!buckets.has(full))buckets.set(full,new Map());
      buckets.get(full).set(r.key,Object.freeze({key,shape,kernel:Object.freeze(kernel.slice()),schedules,receipt:record.id,
        ...(root===undefined?{}:{root:roots[root]})}));
      touched.add(full);keys.push(full);
    }
    if(keys.length)contexts.set(r.key,keys);else contexts.delete(r.key);
    for(const key of touched){
      choices.delete(key);
      const rows=buckets.get(key);if(!rows)continue;
      const first=rows.values().next().value,identity=hashObject([first.shape,first.kernel]);
      if([...rows.values()].every(row=>hashObject([row.shape,row.kernel])===identity))
        choices.set(key,[...rows.values()].find(row=>row.root)??first);
    }
  }
  return Object.freeze({add,lookup:(env,key)=>choices.get(namespace(env,key)),
    snapshot(){
      const pinned=new Map(choices);
      return (env,key)=>pinned.get(namespace(env,key));
    }});
}
export function createMachineEconomyIndex(){
  const comparisons=createTimingFamilyIndex(machinePairs,machinePairKey),
    constructions=createTimingFamilyIndex(machineRecipeCases,machineRecipeKey,mergeMachineRecipeCase),
    fragments=createMachineFragmentIndex();
  return Object.freeze({add(record){comparisons.add(record);constructions.add(record);fragments.add(record);},
    lookup:comparisons.lookup,replay:context=>guideMachineRecipes(constructions.lookup(context,context.family)),
    fragment:fragments.lookup,fragmentSnapshot:fragments.snapshot});
}
export function machineFragmentLookup(lookup){
  // Static recipes need not invoke GCC repeatedly: the existing local
  // timing environment is memoized for this compiler process.
  if(!lookup)return;
  const env=localEnvironment();
  return env?key=>lookup(env,key):undefined;
}
export function checkedMachineFragment(value,key){
  if(!value||value.key!==key||!id.safeParse(value.shape).success||!positive.safeParse(value.schedules).success)return;
  const kernel=kernelRecipe.safeParse(value.kernel);
  return kernel.success?{...value,kernel:kernel.data}:undefined;
}
export function machineScheduleFootprint(c){
  return hashObject(["gs-code/machine-schedule-footprint-v1",c.width,c.interpretation,c.method,c.immediates??null,c.preferLea??null,
    c.schedule??null,c.bytes.length,c.instructions,c.cost,c.pathCost??c.cost,c.shortPathCost??c.cost,
    c.stackBytes??0,c.peakRegisters??0,c.abstractPeakRegisters??0,c.peakSlots??0,c.rematerializations??0,c.layoutFootprint??null]);
}
// Keep incumbent and fresh evidence in every experiment. Two distinct
// computations are needed to narrow a trial; weak or contradictory
// histories rank opportunities conservatively, not as certain winners.
export function guideMachineNominees(context,base,nominees,lookup){
  if(!context?.family||!lookup)return {nominees};
  const rows=nominees.map(c=>{
    const related=lookup(context,context.family,base.shape,c.shape)??[],
      support=related.length,upper=support?Math.max(...related.map(r=>r.upperRatioBps)):undefined;
    return {c,related,support,upper};
  });
  const known=rows.filter(r=>r.support>=2),positive=known.filter(r=>r.upper<=10000-minGainBps)
    .sort((a,b)=>a.upper-b.upper||b.support-a.support);
  // If no strong lead exists, narrow only when two distinct candidate
  // footprints are covered. Preserve an unmeasured/weak alternative
  // as an exploration lane, rather than treating absence of gain as
  // a universal negative proof.
  if(!positive.length&&new Set(known.map(r=>r.c.shape)).size<2)return {nominees};
  const chosen=[],used=new Set();
  function add(row){
    if(!row||used.has(row.c.shape))return;
    chosen.push(row.c);used.add(row.c.shape);
  }
  add(positive[0]??known.slice().sort((a,b)=>a.upper-b.upper||b.support-a.support)[0]);
  add(rows.find(r=>r.support<2&&!used.has(r.c.shape))??rows.find(r=>!used.has(r.c.shape)));
  if(chosen.length>=nominees.length||!chosen.length)return {nominees};
  const computations=new Set(known.flatMap(r=>r.related.map(x=>x.computation))),
    receipts=[...new Set(known.flatMap(r=>r.related.map(x=>x.receipt)))].sort().slice(0,12);
  return {nominees:chosen,guidance:{mode:"family-guided",nominees:nominees.length+1,
    relatedComputations:computations.size,receipts}};
}
export function machineTimingContext(fn,scale,{target="x86_64-sysv",optimize=true,wordWidth="auto",scheduling="auto",storage="auto",objective="latency",rewrites}={}){
  // This experiment measures the default execution policy, not an
  // explicit size/width/storage choice or a cross-architecture emulator.
  if(target!=="x86_64-sysv"||!optimize||wordWidth!=="auto"||scheduling!=="auto"||storage!=="auto"||objective!=="latency")return;
  const env=localEnvironment();if(!env)return;
  const canonical=machineComputation(fn,scale,target);if(!canonical)return;
  const {computation,family,box}=canonical,
    workload=hashObject(["gs-code/machine-admitted-samples-v1",sampleCount,corpusCount,box,computation]),
    key=hashObject([schema,env,computation,workload,nativeRewriteIdentity(rewrites)??null]);
  return {key,environment:env,computation,family,workload,target};
}
export function machineTimingContextFor(program,name,options={}){
  const {fn,scale}=machineFunction(program,name,options.target);
  return machineTimingContext(fn,scale,options);
}
function checkedReceipt(receipt,context){
  const parsed=machineTimingBody.safeParse(receipt?.body);
  return parsed.success&&Object.entries(context).every(([k,v])=>parsed.data[k]===v)?parsed.data:undefined;
}
// Measurements never establish correctness. Even an altered local
// receipt cannot bypass the existing independent byte verifier.
export function applyMachineTimingFeedback(program,name,{fn,scale},options,lookup){
  const context=machineTimingContext(fn,scale,options);if(!context)return;
  const receipt=lookup(context.key),r=checkedReceipt(receipt,context);if(!r)return;
  const a=r.artifact,bytes=Buffer.from(a.hex,"hex");
  try{
    const evidence=verifyNativeMachine(program,name,bytes,{...options,width:a.width,interpretation:a.interpretation});
    if(evidence.codeHash!==a.codeHash||evidence.bytes!==a.bytes||evidence.stackBytes!==a.stackBytes||
      evidence.instructions!==a.instructions||evidence.control?.unusedArithmeticObservations)return;
    const symbol="gs_machine_"+name;
    return {schema:"gs-code/native-machine-v1",target:context.target,symbol,hex:a.hex,codeHash:a.codeHash,
      assembly:machineAssembly(context.target,symbol,bytes),evidence,
      selection:{objective:"latency",method:"measured-machine-artifact",storage:evidence.stackBytes?"private-stack":"registers",
        stackBytes:evidence.stackBytes,stackReads:evidence.stackReads,stackWrites:evidence.stackWrites,
        estimatedCost:a.estimatedCost,estimatedPathCost:a.estimatedPathCost,estimatedShortPathCost:a.estimatedShortPathCost,
        candidates:r.measurements.length,rejected:[],alternatives:[],
        timing:{receipt:receipt.id,key:context.key,outcome:r.outcome,incumbent:r.incumbent,selected:r.selected,
          measurements:r.measurements,distribution:r.distribution,...(r.construction?{construction:r.construction}:{}),
          ...(r.guidance?{guidance:r.guidance}:{}),reused:true}}};
  }catch{return;}
}

function polynomial(terms,values){
  let sum=0n;
  for(const t of terms){
    let v=t.coefficient;
    for(let i=0;i<t.powers.length;i+=2)v*=values[t.powers[i]]**BigInt(t.powers[i+1]);
    sum+=v;
  }
  return sum;
}
// Evaluate exact lowered GS semantics, independently of the emitted
// schedules. This also avoids executing enormous eliminated loops.
function reference(fn,target,scale){
  const plan=isNativeArithmeticRegion(fn.body)?undefined:machineControlPlan(fn,target),
    terms=plan?undefined:machinePolynomial(fn,[fn.body])[0];
  return values=>{
    let selected=terms;
    if(plan){
      let n=plan.root;
      while(n.kind==="branch"){
        const g=n.guard;let truth;
        if(g.computed){const v=polynomial(g.terms,values);truth=g.op==="lt"?v<0n:v===0n;}
        else if(g.op==="residue"){const p=BigInt(g.right.modulus);truth=(values[g.left]%p+p)%p===BigInt(g.right.value);}
        else{const a=values[g.left],b=g.right.kind==="parameter"?values[g.right.index]:BigInt(g.right.value);truth=g.op==="lt"?a<b:a===b;}
        n=truth?n.yes:n.no;
      }
      selected=n.terms;
    }
    const numerator=polynomial(selected,values);
    if(numerator%scale!==0n)throw new Error("Nonintegral machine timing reference");
    return numerator/scale;
  };
}
function samples(fn,scale,target,seed){
  const domain=machineDomain(fn,target),box=fn.parameters.map(p=>domain.box.get(p.name)),
    evaluate=reference(fn,target,scale),rows=[];
  let state=seed;
  function word(){state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;state=BigInt.asUintN(64,state^(state<<17n));return state;}
  for(let j=0;j<sampleCount*32&&rows.length<sampleCount;j++){
    const values=box.map(([lo,hi],i)=>{
      const edges=[lo,lo<hi?lo+1n:lo,hi,hi>lo?hi-1n:hi,-1n,0n,1n,(lo+hi)/2n],
        edge=edges[(j+i*3)%edges.length];
      return j<32&&edge>=lo&&edge<=hi?edge:lo+word()%(hi-lo+1n);
    });
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]]));
    if(!evaluateNativeGraph(fn.requires,env).every(Boolean))continue;
    const expected=evaluate(values);
    if(expected<-(1n<<63n)||expected>=1n<<63n)throw new Error("Machine reference outside host ABI");
    rows.push({values,expected});
  }
  return rows.length===sampleCount?rows:undefined;
}
const cInt=v=>v===-(1n<<63n)?"(-9223372036854775807LL-1LL)":String(v)+"LL";
function harness(rows,artifacts){
  const names=artifacts.map((_,i)=>"gs_timing_"+i),args=Array.from({length:6},(_,i)=>"values[j]["+i+"]").join(","),
    data=rows.map(r=>"{"+[...r.values,...Array(6-r.values.length).fill(0n),r.expected].map(cInt).join(",")+"}").join(",\n");
  return [
    "#define _POSIX_C_SOURCE 200809L",
    "#include <stdint.h>","#include <stdio.h>","#include <time.h>","#include <stdlib.h>",
    "typedef int64_t (*fn)(int64_t,int64_t,int64_t,int64_t,int64_t,int64_t);",
    ...names.map(n=>"extern int64_t "+n+"(int64_t,int64_t,int64_t,int64_t,int64_t,int64_t);"),
    "static fn funcs[]={"+names.join(",")+"};",
    "static const int64_t corpus["+sampleCount*corpusCount+"][7]={"+data+"};",
    "static const int64_t (*values)[7];",
    "static volatile uint64_t sink;",
    "static uint64_t ns(void){struct timespec t;if(clock_gettime(CLOCK_MONOTONIC,&t))abort();return(uint64_t)t.tv_sec*1000000000ULL+t.tv_nsec;}",
    "static uint64_t batch(fn f,unsigned loops){uint64_t sum=0,t=ns();for(unsigned k=0;k<loops;k++)for(unsigned j=0;j<"+sampleCount+";j++)sum+=(uint64_t)f("+args+");uint64_t elapsed=ns()-t;sink=sum;return elapsed;}",
    "int main(void){",
    "for(unsigned c=0;c<"+corpusCount+";c++){values=corpus+c*"+sampleCount+";",
    "for(unsigned i=0;i<"+names.length+";i++)for(unsigned j=0;j<"+sampleCount+";j++)if(funcs[i]("+args+")!=values[j][6])return 3;",
    "unsigned loops=1;while(loops<65536&&batch(funcs[0],loops)<1500000)loops*=2;",
    "for(unsigned i=0;i<"+names.length+";i++)batch(funcs[i],loops);",
    "for(unsigned r=0;r<"+repeatCount+";r++)for(unsigned j=0;j<"+names.length+";j++){",
    "unsigned i=(r%2?("+names.length+"-1-j):j)+r;i%="+names.length+";",
    'printf("%u %u %u %.0f\\n",c,r,i,(double)batch(funcs[i],loops)*1000.0/(loops*'+sampleCount+'.0));',
    "}}return 0;}"].join("\n");
}
const quantile=(xs,q)=>xs.slice().sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)];
const positiveInteger=n=>Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.round(n)));
export function selectConfirmedMachineTiming(corpora,incumbent){
    const first=selectMeasuredArithmetic(corpora[0],incumbent,minGainBps).ranked,
      second=new Map(selectMeasuredArithmetic(corpora[1],incumbent,minGainBps).ranked.map(r=>[r.entry.id,r])),
      paired=first.map(r=>({...r,confirmation:second.get(r.entry.id)}));
    // Require both deterministic input corpora to clear the shared
    // paired-ratio acceptance threshold. A single lucky batch cannot
    // select an otherwise slower implementation.
    const eligible=paired.filter(r=>r.entry.id!==incumbent&&
      Math.max(r.upper,r.confirmation.upper)<=10000-minGainBps&&Math.max(r.ratio,r.confirmation.ratio)<10000);
    eligible.sort((a,b)=>Math.max(a.ratio,a.confirmation.ratio)-Math.max(b.ratio,b.confirmation.ratio)||
      Math.max(a.upper,a.confirmation.upper)-Math.max(b.upper,b.confirmation.upper)||a.entry.id.localeCompare(b.entry.id));
    const selected=(eligible[0]??paired.find(r=>r.entry.id===incumbent)).entry;
    return {selected,paired};
}
export function benchmarkMachine(program,name,options={}){
  const start=performance.now(),{fn,scale}=machineFunction(program,name,options.target),
    context=machineTimingContext(fn,scale,options);
  if(!context)return {status:"not-applicable",reason:"Native host timing requires Linux x86-64, GCC and the default latency policy"};
  let inputs;
  try{
    const a=samples(fn,scale,context.target,0x4382bd9f7a39e7d5n),b=samples(fn,scale,context.target,0x15ad739e3779b9n);
    if(a&&b)inputs=[...a,...b];
  }catch(error){return {status:"not-applicable",reason:error.message};}
  if(!inputs)return {status:"not-applicable",reason:"Could not produce two complete admitted deterministic sample corpora"};
  let artifacts,guidance,construction,fragments,fragmentGraph;
  const incumbent=compileNativeMachine(program,name,{...options,machineFeedback:undefined,
    kernelFeedback:options.machineFragments?key=>options.machineFragments(context.environment,key):undefined,
    collectFragments:(rows,graph)=>{fragments=rows;fragmentGraph=graph;},
    replayRecipes:options.machineRecipes?.(context),
    guideCandidates:(base,nominees)=>guideMachineNominees(context,base,nominees,options.machineEconomy),
    collectCandidates:(rows,learned,work)=>{artifacts=rows;guidance=learned;construction=work;}});
  if(!artifacts||artifacts.length<2||artifacts[0].bytes>16384)return {status:"not-applicable",reason:"No distinct bounded verified alternatives"};
  const dir=mkdtempSync(join(tmpdir(),"gs-machine-timing-"));
  try{
    const source=join(dir,"measure.c"),binary=join(dir,"measure"),assembly=[];
    writeFileSync(source,harness(inputs,artifacts));
    for(let i=0;i<artifacts.length;i++){
      const file=join(dir,"candidate-"+i+".s");
      writeFileSync(file,machineAssembly(context.target,"gs_timing_"+i,Buffer.from(artifacts[i].hex,"hex")));assembly.push(file);
    }
    const built=spawnSync("gcc",["-O2","-fno-lto",source,...assembly,"-o",binary],{encoding:"utf8",timeout:15000,maxBuffer:1024*1024});
    if(built.error||built.status!==0)return {status:"not-applicable",reason:"Native timing harness compilation failed: "+String(built.stderr??built.error?.message??"").slice(0,1200)};
    const run=spawnSync(binary,[],{encoding:"utf8",timeout:15000,maxBuffer:1024*1024});
    if(run.error||run.status!==0)return {status:"not-applicable",reason:"Native timing execution or independent result check failed"};
    const corpora=Array.from({length:corpusCount},()=>artifacts.map(a=>({id:a.codeHash,artifact:a,penalty:0,times:[]})));
    for(const line of run.stdout.trim().split("\n")){
      const [c,r,i,t]=line.split(" ").map(Number),entry=corpora[c]?.[i];
      if(!Number.isInteger(r)||r<0||r>=repeatCount||!entry||entry.times[r]!==undefined||!Number.isFinite(t)||t<=0)
        return {status:"not-applicable",reason:"Incomplete native timing measurements"};
      entry.times[r]=positiveInteger(t);
    }
    if(corpora.some(entries=>entries.some(e=>Array.from({length:repeatCount},(_,i)=>e.times[i]).some(t=>!t))))
      return {status:"not-applicable",reason:"Incomplete native timing measurements"};
    const {selected,paired}=selectConfirmedMachineTiming(corpora,incumbent.codeHash);
    const body=machineTimingBody.parse({schema,...context,incumbent:incumbent.codeHash,selected:selected.id,
      outcome:selected.id===incumbent.codeHash?"retained":"improved",artifact:selected.artifact,
      samples:sampleCount*corpusCount,repeats:repeatCount,distribution:"admitted-abi-box",elapsedMs:performance.now()-start,
      construction,...(fragments?.length?{fragments}:{}),...(fragmentGraph?{fragmentGraph}:{}),
      ...(guidance?{guidance:{...guidance,measured:artifacts.length}}:{}),
      measurements:paired.map(({entry,ratio,upper,confirmation})=>{
        const times=[...entry.times,...confirmation.entry.times];
        return {plan:entry.id,medianPs:quantile(times,.5),lowerPs:quantile(times,.25),upperPs:quantile(times,.75),
          medianRatioBps:positiveInteger(ratio),upperRatioBps:positiveInteger(upper),
          confirmationMedianRatioBps:positiveInteger(confirmation.ratio),confirmationUpperRatioBps:positiveInteger(confirmation.upper),
          bytes:entry.artifact.bytes,estimatedCost:entry.artifact.estimatedCost,estimatedPathCost:entry.artifact.estimatedPathCost,shape:entry.artifact.shape,
          ...(entry.artifact.recipe?{recipe:entry.artifact.recipe}:{})};
      })});
    return {status:"measured",body};
  }finally{rmSync(dir,{recursive:true,force:true});}
}
