import { isDeepStrictEqual } from "node:util";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assertSnapshot, hashObject } from "./snapshot.mjs";
import { compare } from "./change.mjs";

// Portable finite-domain contract IR. Expressions are interpreted, never eval'd.
// The same contract can be checked against observations from different languages.

const contractAssessmentElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/snapshot-fragment-zero-libc/gs_snapshot_fragment.elf",import.meta.url));

const types=new Set(["int","bool","string"]);
const own=(o,k)=>Object.hasOwn(o,k);
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const identifier=v=>typeof v==="string"&&/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function shape(value,required,optional=[],at="value") {
  if(!record(value)||required.some(k=>!own(value,k))||
    Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))
    throw new Error("Invalid "+at+" fields");
}
function typeOf(v) {
  if(Number.isSafeInteger(v)) return "int";
  if(typeof v==="boolean") return "bool";
  if(typeof v==="string") return "string";
  throw new Error("Expected a safe integer, boolean or string");
}
function requireType(actual,expected,at) {
  if(actual!==expected) throw new Error(at+" expects "+expected+", got "+actual);
}
const typed=(type,run)=>({type,run});
const checkedInt=n=>{
  if(!Number.isSafeInteger(n)) throw new Error("Integer overflow in contract expression");
  return n===0?0:n;
};
function expression(e,env,depth=0) {
  if(depth>128) throw new Error("Contract expression nesting exceeds 128");
  if(!record(e)||typeof e.op!=="string") throw new Error("Expected a contract expression");
  const sub=x=>expression(x,env,depth+1);
  if(e.op==="literal") {
    shape(e,["op","value"],[],"literal");
    return typed(typeOf(e.value),()=>e.value===0?0:e.value);
  }
  if(e.op==="var") {
    shape(e,["op","name"],[],"variable");
    if(!env.has(e.name)) throw new Error("Unknown contract variable: "+e.name);
    return typed(env.get(e.name),args=>args[e.name]);
  }
  if(e.op==="if") {
    shape(e,["op","when","then","else"],[],"conditional expression");
    const w=sub(e.when),a=sub(e.then),b=sub(e.else);
    requireType(w.type,"bool","if");requireType(b.type,a.type,"if branches");
    return typed(a.type,args=>w.run(args)?a.run(args):b.run(args));
  }
  shape(e,["op","args"],[],"operator");
  if(!Array.isArray(e.args)) throw new Error("Operator args must be an array");
  const a=e.args.map(sub);
  const arity=n=>{if(a.length!==n)throw new Error(e.op+" expects "+n+" arguments");};
  const each=t=>a.forEach(x=>requireType(x.type,t,e.op));
  if(e.op==="not"||e.op==="to-string") {
    arity(1);if(e.op==="not")each("bool");
    return typed(e.op==="not"?"bool":"string",args=>e.op==="not"?!a[0].run(args):String(a[0].run(args)));
  }
  arity(2);
  if(e.op==="and"||e.op==="or") {
    each("bool");
    return typed("bool",args=>e.op==="and"?a[0].run(args)&&a[1].run(args):a[0].run(args)||a[1].run(args));
  }
  if(e.op==="eq"||e.op==="ne") {
    requireType(a[1].type,a[0].type,e.op);
    return typed("bool",args=>e.op==="eq"?a[0].run(args)===a[1].run(args):a[0].run(args)!==a[1].run(args));
  }
  const arithmetic={add:(x,y)=>checkedInt(x+y),sub:(x,y)=>checkedInt(x-y),mul:(x,y)=>checkedInt(x*y)};
  const comparison={lt:(x,y)=>x<y,lte:(x,y)=>x<=y,gt:(x,y)=>x>y,gte:(x,y)=>x>=y};
  if(own(arithmetic,e.op)||own(comparison,e.op)) {
    each("int");const numeric=own(arithmetic,e.op);
    const f=numeric?arithmetic[e.op]:comparison[e.op];
    return typed(numeric?"int":"bool",args=>f(a[0].run(args),a[1].run(args)));
  }
  throw new Error("Unknown contract operator: "+e.op);
}
function outcome(o,env,resultType,depth=0) {
  if(depth>128) throw new Error("Contract outcome nesting exceeds 128");
  if(!record(o))throw new Error("Expected a contract outcome");
  if(o.kind==="return") {
    shape(o,["kind","value"],[],"return");
    const value=expression(o.value,env);
    requireType(value.type,resultType,"return");
    return args=>({kind:"return",value:value.run(args)});
  }
  if(o.kind==="throw") {
    shape(o,["kind","name","message"],[],"throw");
    if(typeof o.name!=="string"||!o.name||typeof o.message!=="string")
      throw new Error("Expected a portable error name and message");
    return ()=>({kind:"throw",name:o.name,message:o.message});
  }
  if(o.kind==="if") {
    shape(o,["kind","when","then","else"],[],"conditional outcome");
    const w=expression(o.when,env),a=outcome(o.then,env,resultType,depth+1),b=outcome(o.else,env,resultType,depth+1);
    requireType(w.type,"bool","outcome if");
    return args=>w.run(args)?a(args):b(args);
  }
  throw new Error("Unknown contract outcome: "+o.kind);
}

export function compileContract(contract,{maxCases=100000}={}) {
  shape(contract,["schema","operations"],[],"contract");
  if(contract.schema!=="gs-code/contract-v1"||!Array.isArray(contract.operations)||!contract.operations.length)
    throw new Error("Expected gs-code/contract-v1 with operations");
  if(!Number.isSafeInteger(maxCases)||maxCases<1)throw new Error("Invalid case budget");
  const ids=new Set(),cases=[];
  for(const operation of contract.operations) {
    shape(operation,["id","inputs","resultType","before"],["after"],"operation");
    const {id,inputs,resultType}=operation;
    if(!identifier(id)||ids.has(id)||!Array.isArray(inputs)||!types.has(resultType))
      throw new Error("Invalid or duplicate contract operation: "+id);
    ids.add(id);
    const env=new Map();
    let count=1;
    for(const input of inputs) {
      shape(input,["name","type","values"],[],"input");
      const {name,type,values}=input;
      if(!identifier(name)||env.has(name)||!types.has(type)||!Array.isArray(values)||!values.length)
        throw new Error("Invalid or duplicate contract input: "+name);
      env.set(name,type);
      for(const v of values) requireType(typeOf(v),type,name);
      if(new Set(values).size!==values.length)throw new Error("Duplicate domain value: "+name);
      count*=values.length;
      if(!Number.isSafeInteger(count)||count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    }
    if(count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    const before=outcome(operation.before,env,resultType);
    const after=own(operation,"after")?outcome(operation.after,env,resultType):null;
    // Iterative mixed-radix expansion; no recursion over the number of inputs.
    for(let i=0;i<count;i++) {
      let n=i;
      const pairs=inputs.map(x=>{
        const value=x.values[n%x.values.length];n=Math.floor(n/x.values.length);
        return [x.name,value===0?0:value];
      });
      const args=Object.fromEntries(pairs);
      const caseId=id+":"+hashObject(args);
      cases.push({id:caseId,operation:id,args,before:before(args),...(after?{after:after(args)}:{})});
    }
  }
  cases.sort((a,b)=>cmp(a.id,b.id));
  const body={schema:"gs-code/contract-plan-v1",contractHash:hashObject(contract),cases};
  return {...body,planHash:hashObject(body)};
}
export function verifyContract(before,after,contract,baseline,candidate,options) {
  const plan=compileContract(contract,options);
  for(const receipt of [baseline,candidate])
    if(receipt?.planHash!==plan.planHash)throw new Error("Observations do not match the contract plan");
  const oracle={schema:"gs-code/oracle-v1",scenarios:plan.cases.map(({id,before,after})=>({id,before,...(after?{after}:{})}))};
  const report=verifyBehavior(before,after,oracle,baseline,candidate);
  const byId=new Map(plan.cases.map(c=>[c.id,c]));
  return {...report,schema:"gs-code/contract-verification-v1",planHash:plan.planHash,
    contractHash:plan.contractHash,caseCount:plan.cases.length,
    cases:report.cases.map(c=>({...c,operation:byId.get(c.id).operation,args:byId.get(c.id).args})),
    scope:"Finite declared domains and externally supplied observations; not a proof over arbitrary inputs."};
}

// Runners receive inputs only, not the expected outcomes. The hashes bind
// data to a snapshot and plan; they are not signatures or execution attestation.
export function contractRequest(plan) {
  if(plan?.schema!=="gs-code/contract-plan-v1"||!Array.isArray(plan.cases))
    throw new Error("Expected a compiled contract plan");
  const {planHash,...body}=plan;
  if(hashObject(body)!==planHash)throw new Error("Contract plan fingerprint mismatch");
  return {schema:"gs-code/contract-request-v1",planHash,
    cases:plan.cases.map(({id,operation,args})=>({id,operation,args:structuredClone(args)}))};
}
export function contractReceipt(graph,plan,scenarios) {
  assertSnapshot(graph);
  const request=contractRequest(plan);
  if(!Array.isArray(scenarios))throw new Error("Observations must be an array");
  return {schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,
    planHash:request.planHash,scenarios:structuredClone(scenarios)};
}

export function resolveBindings(graph,contract,bindings) {
  assertSnapshot(graph);
  if(bindings?.schema!=="gs-code/contract-bindings-v1"||!Array.isArray(bindings.operations))
    throw new Error("Expected gs-code/contract-bindings-v1");
  const operations=new Set(contract.operations.map(o=>o.id));
  const byOperation=new Map();
  for(const binding of bindings.operations) {
    if(!operations.has(binding?.id)||byOperation.has(binding.id)||
       !Array.isArray(binding.targets)||!binding.targets.length)
      throw new Error("Invalid or duplicate binding: "+binding?.id);
    const seen=new Set();
    const targets=binding.targets.map(target=>{
      if(!target||typeof target.file!=="string"||typeof target.name!=="string"||
         Object.keys(target).some(k=>!["file","name","category","ordinal"].includes(k))||
         (target.category!==undefined&&typeof target.category!=="string")||
         (target.ordinal!==undefined&&(!Number.isSafeInteger(target.ordinal)||target.ordinal<0)))
        throw new Error("Invalid source binding target");
      const key=hashObject(target);
      if(seen.has(key))throw new Error("Duplicate binding target");
      seen.add(key);
      const matches=graph.nodes.filter(n=>n.file===target.file&&n.name===target.name&&
        (target.category===undefined||n.category===target.category)&&
        (target.ordinal===undefined||n.ordinal===target.ordinal));
      return {target,status:matches.length===1?"resolved":matches.length?"ambiguous":"missing",
        nodes:matches};
    });
    byOperation.set(binding.id,targets);
  }
  return [...operations].sort().map(id=>({id,targets:byOperation.get(id)??[],
    status:byOperation.has(id)&&byOperation.get(id).every(t=>t.status==="resolved")?"resolved":"unresolved"}));
}
function assessChangedSeeds(graph,delta,side) {
  const before=side==="before";
  const changed=[...delta.modifiedNodes.map(n=>n[side]),...(before?delta.removedNodes:delta.addedNodes)];
  const ids=new Set(graph.nodes.map(n=>n.id));
  const detailed=changed.filter(n=>n.category!=="file");
  const detailedFiles=new Set(detailed.map(n=>n.file));
  const seeds=new Set([...detailed,...changed.filter(n=>n.category==="file"&&!detailedFiles.has(n.file))].map(n=>n.id));
  for(const edge of before?delta.removedEdges:delta.addedEdges) if(ids.has(edge.from)) seeds.add(edge.from);
  return [...seeds].filter(id=>ids.has(id));
}
function assessEvidence(graph,delta,bindings,side) {
  const seeds=assessChangedSeeds(graph,delta,side);
  const byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const reached=traverse(graph,seeds,"dependents");
  const calls=traverse({...graph,edges:graph.edges.filter(e=>e.kind==="calls")},seeds,"dependents");
  const affected=affectedNodes(graph,seeds);
  function pathTo(id) {
    const reachable=calls.has(id)?calls:reached;
    if(!reachable.has(id))return null;
    const steps=[];
    let cursor=reachable.get(id);
    while(cursor) {
      steps.push({node:byId.get(cursor.id),...(cursor.edge?{edge:cursor.edge}:{})});
      cursor=cursor.via===undefined?undefined:reachable.get(cursor.via);
    }
    return steps.reverse();
  }
  return new Map(bindings.map(binding=>[binding.id,{
    status:binding.status,
    targets:binding.targets.map(target=>({...target,paths:target.nodes.map(n=>({
      nodeId:n.id,affected:affected.has(n.id),path:pathTo(n.id)
    }))}))
  }]));
}
export function assessContractChange(before,after,contract,baseline,candidate,beforeBindings,afterBindings=beforeBindings) {
  const verification=verifyContract(before,after,contract,baseline,candidate);
  const impact=compare(before,after);
  const a=resolveBindings(before,contract,beforeBindings),b=resolveBindings(after,contract,afterBindings);
  const oldEvidence=assessEvidence(before,impact,a,"before"),newEvidence=assessEvidence(after,impact,b,"after");
  const cases=new Map();
  for(const c of verification.cases) {
    if(!cases.has(c.operation))cases.set(c.operation,[]);
    cases.get(c.operation).push(c);
  }
  const operations=[...cases].map(([id,checks])=>({
    id,caseCount:checks.length,
    failedCases:checks.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed").map(c=>c.id),
    missingCases:checks.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing").map(c=>c.id),
    before:oldEvidence.get(id),after:newEvidence.get(id)
  }));
  const unresolved=operations.filter(o=>o.before.status!=="resolved"||o.after.status!=="resolved").map(o=>o.id);
  const status=execFileSync(contractAssessmentElf,["assessment-status",verification.status,String(unresolved.length)],{encoding:"utf8",env:{PATH:""}}).trim();
  return {schema:"gs-code/contract-assessment-v1",status,verification,impact,operations,unresolved,
    bindingHashes:{before:hashObject(beforeBindings),after:hashObject(afterBindings)},
    scope:"Declared finite cases; dependency paths are source evidence, not a proof of runtime causation or full coverage."};
}

// Consolidated R6: behavior.mjs
// Compare independently specified, finite behavior scenarios against execution
// observations bound to exact source snapshots. This does not execute target code
// or infer expected behavior from an existing implementation.

function index(items,description) {
  if(!Array.isArray(items)) throw new Error(description+" must be an array");
  const map=new Map();
  for(const item of items) {
    if(!item||typeof item.id!=="string"||!item.id.trim()||map.has(item.id))
      throw new Error(description+" contains a missing or duplicate scenario ID");
    map.set(item.id,item);
  }
  return map;
}
function isOutcome(o) {
  return o && typeof o==="object" && (o.kind==="return"&&Object.hasOwn(o,"value")||
    o.kind==="throw"&&typeof o.name==="string"&&typeof o.message==="string");
}
function same(a,b) {return isDeepStrictEqual(canonical(a),canonical(b));}
export function verifyBehavior(before,after,oracle,baseline,candidate) {
  assertSnapshot(before);assertSnapshot(after);
  if(oracle?.schema!=="gs-code/oracle-v1") throw new Error("Expected gs-code/oracle-v1");
  const scenarios=index(oracle.scenarios,"Oracle scenarios");
  if(!scenarios.size) throw new Error("Oracle contains no scenarios");
  for(const s of scenarios.values())
    if(!isOutcome(s.before)||Object.hasOwn(s,"after")&&!isOutcome(s.after))
      throw new Error("Invalid expected outcome: "+s.id);
  const receipts=[[baseline,before,"Baseline"],[candidate,after,"Candidate"]];
  const maps=receipts.map(([receipt,graph,label])=>{
    if(receipt?.schema!=="gs-code/observations-v1"||receipt.snapshotHash!==graph.snapshotHash)
      throw new Error(label+" observations do not match the source snapshot");
    const m=index(receipt.scenarios,label+" observations");
    for(const item of m.values()) {
      if(!scenarios.has(item.id)) throw new Error(label+" contains an undeclared scenario: "+item.id);
      if(!isOutcome(item.outcome)) throw new Error(label+" contains an invalid outcome: "+item.id);
    }
    return m;
  });
  const [old,newer]=maps;
  const cases=[...scenarios.values()].sort((a,b)=>a.id.localeCompare(b.id,"en")).map(s=>{
    const a=old.get(s.id)?.outcome,b=newer.get(s.id)?.outcome;
    const expectedAfter=Object.hasOwn(s,"after")?s.after:s.before;
    const baselineStatus=a===undefined?"missing":same(a,s.before)?"passed":"failed";
    const candidateStatus=b===undefined?"missing":same(b,expectedAfter)?"passed":"failed";
    return {id:s.id,mode:Object.hasOwn(s,"after")?"specified-change":"preserve",
      baselineStatus,candidateStatus,expectedBefore:s.before,expectedAfter,
      ...(a===undefined?{}:{observedBefore:a}),...(b===undefined?{}:{observedAfter:b})};
  });
  const failures=cases.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed");
  const missing=cases.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing");
  const compilerErrors=[...before.diagnostics,...after.diagnostics].filter(d=>d.category==="Error");
  return {schema:"gs-code/behavior-v1",before:before.snapshotHash,after:after.snapshotHash,
    status:failures.length||compilerErrors.length?"failed":missing.length?"incomplete":"passed",
    cases,failures:failures.map(c=>c.id),missing:missing.map(c=>c.id),compilerErrors,
    scope:"only the declared scenarios; observations are supplied by the external runner, not proofs"};
}


// --- merged from src/traversal.mjs (R7) ---
// A shared graph traversal primitive for the single- and dual-snapshot analyzers.
const sorted=xs=>[...new Set(xs)].sort();
function adjacency(edges,reverse=false) {
  const result=new Map();
  for(const edge of edges) {
    const [from,to]=reverse?[edge.to,edge.from]:[edge.from,edge.to];
    if(!result.has(from)) result.set(from,[]);
    result.get(from).push({to,edge});
  }
  return result;
}
// Reusable adjacency indexes let a resident analysis session serve many
// bounded requests without rebuilding graph-wide maps or traversing everything.
export function createTraversalIndex(graph,{select}={}) {
  let forward,reverse;
  function walk(seeds,direction,{maxDepth=Infinity,maxNodes=Infinity,kinds}={}) {
    if(!["dependencies","dependents"].includes(direction))throw new Error("Invalid traversal direction");
    if(!(maxDepth===Infinity||Number.isSafeInteger(maxDepth)&&maxDepth>=0)||
      !(maxNodes===Infinity||Number.isSafeInteger(maxNodes)&&maxNodes>=1))throw new Error("Invalid traversal budget");
    const outgoing=direction==="dependencies";
    const adjacent=select?null:outgoing?(forward??=adjacency(graph.edges)):(reverse??=adjacency(graph.edges,true));
    const neighbors=id=>select?select(outgoing?"from":"to",id).map(edge=>({
      to:outgoing?edge.to:edge.from,edge})):adjacent.get(id)??[];
    const starts=sorted(seeds),initial=starts.slice(0,maxNodes);
    const reached=new Map(initial.map(id=>[id,{id,distance:0}]));
    const queue=[...initial];
    let truncated=initial.length<starts.length;
    const allowed=kinds?new Set(kinds):null;
    for(let i=0;i<queue.length;i++) {
      const id=queue[i],distance=reached.get(id).distance;
      for(const {to,edge} of neighbors(id)) {
        if(allowed&&!allowed.has(edge.kind)||reached.has(to))continue;
        if(distance>=maxDepth||reached.size>=maxNodes){truncated=true;continue;}
        reached.set(to,{id:to,distance:distance+1,via:id,edge});
        queue.push(to);
      }
    }
    return {reached,truncated};
  }
  return {walk};
}
export function traverse(graph,seeds,direction) {
  return createTraversalIndex(graph).walk(seeds,direction).reached;
}
// Shared state-aware impact traversal. A declaration-scoped query stops at
// implicit file ownership, while ordinary file verification remains broad.
export function createImpactIndex(graph,topology) {
  const reverse=topology?topology.reverse:(()=>{
    const rows=adjacency(graph.edges,true);return id=>rows.get(id)??[];
  })();
  const forward=topology?topology.forward:(()=>{
    const rows=adjacency(graph.edges);return id=>rows.get(id)??[];
  })();
  const isFile=topology?topology.isFile:(()=>{
    const files=new Set(graph.nodes.filter(n=>n.category==="file").map(n=>n.id));return id=>files.has(id);
  })();
  const step=topology?topology.step:e=>({from:e.from,to:e.to,kind:e.kind,certainty:e.certainty,
    ...(e.evidence[0]?{evidence:e.evidence[0]}:{})});
  function start({declarationScope=false,evidence=false,onVisit}={}) {
    const initial=new Set(),affected=new Map(),queue=[];
    const inspectedEffects=new Set();
    let cursor=0;
    function add(id,reason) {
      if(affected.has(id))return;
      affected.set(id,evidence?reason:null);queue.push(id);onVisit?.(id);
    }
    function propagateWrites(seed) {
      const pending=[{id:seed,link:null}];
      for(let i=0;i<pending.length;i++) {
        const {id,link}=pending[i];
        if(inspectedEffects.has(id))continue;
        inspectedEffects.add(id);
        for(const {to,edge} of forward(id)) {
          if(edge.kind==="writes") {
            if(affected.has(to))continue;
            let reason;
            if(evidence) {
              const chain=[step(edge)];
              for(let p=link;p;p=p.previous)chain.push(step(p.edge));
              chain.reverse();
              const parent=affected.get(seed);
              reason={id:to,root:parent.root,distance:parent.distance+chain.length,
                reason:"state-write",via:seed,chain};
            }
            add(to,reason);
          } else if(edge.kind==="calls"||edge.kind==="contains") {
            pending.push({id:to,link:evidence?{edge,previous:link}:null});
          }
        }
      }
    }
    function extend(seeds){
      for(const id of seeds){initial.add(id);add(id,{id,root:id,distance:0,reason:"direct"});}
      for(;cursor<queue.length;cursor++){
        const id=queue[cursor],parent=affected.get(id);
        // An import/reference at module scope does not imply every sibling
        // declaration is affected. Explicit file seeds still expand normally.
        if(declarationScope&&isFile(id)&&!initial.has(id))continue;
        for(const {to,edge} of reverse(id)){
          if(affected.has(to)||declarationScope&&edge.kind==="contains"&&isFile(to))continue;
          add(to,evidence?{id:to,root:parent.root,distance:parent.distance+1,
            reason:"dependent",via:id,chain:[step(edge)]}:undefined);
        }
        propagateWrites(id);
      }
      return affected;
    }
    return {extend};
  }
  function walk(seeds,options){return start(options).extend(seeds);}
  // Broad impact is monotone. A file newly discovered in either version
  // extends the existing closure rather than restarting the graph walk.
  // Evidence walks still start from one canonical ordered seed set.
  return {walk,closure:onVisit=>start({onVisit})};
}
export function affectedNodes(graph,seeds) {
  return new Set(createImpactIndex(graph).walk(seeds).keys());
}
