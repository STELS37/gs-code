// Placement of immutable values in physical memory domains. A kernel
// can access several domains (e.g. host and mapped linear memory).
// Distinct domains require an explicit whole-value transfer. This module
// plans existing ordered operations; it never grants device capabilities.
import {hashObject} from "./snapshot.mjs";
import {fitNativePhysicalCost} from "./native-physical-cost.mjs";
const fail=m=>{throw Error("GS device placement: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const cost=n=>Number.isFinite(n)&&n>=0;
const name=s=>typeof s==="string"&&s.length>0;
function transferCost(link,bytes){
  if(link.extents.has(bytes))return link.extents.get(bytes);
  if(!link.estimated.has(bytes))link.estimated.set(bytes,
    link.costModel?.estimate({shape:[bytes],work:0,bytes})?.upperNs??(link.latencyNs+link.nsPerByte*bytes));
  return link.estimated.get(bytes);
}
const key=(...xs)=>JSON.stringify(xs);
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))fail("byte extent overflow");return n;};
function normalize(input){
  if(!input||!name(input.numericPolicy)||!Array.isArray(input.domains)||!Array.isArray(input.engines)||
     !Array.isArray(input.links)||!Array.isArray(input.inputs)||!Array.isArray(input.operations)||!Array.isArray(input.outputs))fail("invalid problem");
  const domains=new Map(),engines=new Map(),links=new Map(),values=new Map(),last=new Map();
  for(const d of input.domains){
    if(!name(d.id)||domains.has(d.id)||!size(d.capacityBytes)||!size(d.pinnedBytes??0)||(d.pinnedBytes??0)>d.capacityBytes)fail("invalid domain");
    domains.set(d.id,{id:d.id,capacityBytes:d.capacityBytes,pinnedBytes:d.pinnedBytes??0});
  }
  for(const e of input.engines){
    if(!name(e.id)||engines.has(e.id)||typeof e.available!=="boolean"||!name(e.numericPolicy)||
       !domains.has(e.outputDomain)||!Array.isArray(e.readDomains)||!e.readDomains.length||
       new Set(e.readDomains).size!==e.readDomains.length||e.readDomains.some(d=>!domains.has(d)))fail("invalid engine");
    engines.set(e.id,{...e,readDomains:[...e.readDomains]});
  }
  for(const l of input.links){
    if(!domains.has(l.from)||!domains.has(l.to)||l.from===l.to||!cost(l.latencyNs)||!cost(l.nsPerByte)||links.has(key(l.from,l.to)))fail("invalid transfer link");
    const extents=new Map();
    if(l.extents!==undefined){
      if(!Array.isArray(l.extents))fail("invalid measured transfer extents");
      for(const e of l.extents){
        if(!size(e.bytes)||!e.bytes||!cost(e.ns)||extents.has(e.bytes))fail("invalid measured transfer extent");
        extents.set(e.bytes,e.ns);
      }
    }
    const costModel=extents.size>=6&&[...extents.values()].every(ns=>ns>0)?
      fitNativePhysicalCost([...extents].map(([bytes,ns])=>({shape:[bytes],work:0,bytes,ns}))):undefined;
    links.set(key(l.from,l.to),{...l,extents,costModel,estimated:new Map()});
  }
  const define=(id,bytes)=>{if(!name(id)||values.has(id)||!size(bytes)||bytes===0)fail("invalid value");values.set(id,bytes);};
  for(const v of input.inputs){define(v.id,v.bytes);if(!domains.has(v.domain))fail("invalid input domain");last.set(v.id,-1);}
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i];
    if(!Array.isArray(op.args)||op.args.some(a=>!values.has(a))||!Array.isArray(op.choices)||!op.choices.length)fail("invalid operation dependencies");
    const ids=new Set();
    for(const c of op.choices){
      if(!engines.has(c.engine)||ids.has(c.engine)||!cost(c.computeNs)||!size(c.scratchBytes??0))fail("invalid kernel cost");
      ids.add(c.engine);
    }
    for(const a of op.args)last.set(a,i);
    define(op.id,op.bytes);last.set(op.id,i);
  }
  for(const o of input.outputs){
    if(!values.has(o.id)||!domains.has(o.domain))fail("invalid export");last.set(o.id,input.operations.length);
  }
  return {input,domains,engines,links,values,last};
}
function empty(p){
  const memory=new Map([...p.domains].map(([d,v])=>[d,v.pinnedBytes]));
  return {resident:new Map(),memory,peak:new Map(memory),ns:0,copyBytes:0,copyNs:0,computeNs:0,tail:null};
}
function clone(s){
  return {...s,resident:new Map([...s.resident].map(([v,ds])=>[v,new Set(ds)])),memory:new Map(s.memory),peak:new Map(s.peak)};
}
function reserve(p,s,d,bytes){
  const n=add(s.memory.get(d),bytes);
  if(n>p.domains.get(d).capacityBytes)return false;
  s.memory.set(d,n);s.peak.set(d,Math.max(s.peak.get(d),n));return true;
}
function release(s,d,bytes){s.memory.set(d,s.memory.get(d)-bytes);}
function put(p,s,id,d){
  if(s.resident.get(id)?.has(d))return false;
  if(!reserve(p,s,d,p.values.get(id)))return false;
  if(!s.resident.has(id))s.resident.set(id,new Set());
  s.resident.get(id).add(d);
  s.trace?.push({kind:"allocate",id,domain:d,bytes:p.values.get(id)});
  return true;
}
function drop(p,s,id,d){
  const ds=s.resident.get(id);if(!ds?.delete(d))fail("release of absent value");
  release(s,d,p.values.get(id));if(!ds.size)s.resident.delete(id);
  s.trace?.push({kind:"release",id,domain:d});
}
function copy(p,s,id,from,to){
  const l=p.links.get(key(from,to)),bytes=p.values.get(id);
  if(!l||!s.resident.get(id)?.has(from)||!put(p,s,id,to))return false;
  const ns=transferCost(l,bytes);
  if(!cost(ns))fail("transfer cost overflow");
  s.copyBytes=add(s.copyBytes,bytes);s.copyNs+=ns;s.ns+=ns;if(!cost(s.ns))fail("total cost overflow");
  s.trace?.push({kind:"copy",id,from,to,bytes});
  return true;
}
function initial(p,trace){
  const s=empty(p);s.trace=trace;
  for(const v of p.input.inputs){
    if(!put(p,s,v.id,v.domain))fail("initial memory capacity");
    trace?.push({kind:"input",id:v.id,domain:v.domain});
  }
  for(const [id,ds] of s.resident)if(p.last.get(id)<0)for(const d of [...ds])drop(p,s,id,d);
  return s;
}
function pruneDead(p,s,i){
  for(const [id,ds] of s.resident)if(p.last.get(id)<=i)for(const d of [...ds])drop(p,s,id,d);
}
function access(p,s,id,domains){
  const current=s.resident.get(id);if(!current)return;
  if(domains.some(d=>current.has(d)))return {id,domain:domains.find(d=>current.has(d))};
  const candidates=[];
  for(const from of current)for(const to of domains){
    const l=p.links.get(key(from,to)),bytes=p.values.get(id);
    if(l&&s.memory.get(to)+bytes<=p.domains.get(to).capacityBytes)candidates.push({from,to,ns:transferCost(l,bytes)});
  }
  candidates.sort((a,b)=>a.ns-b.ns||a.to.localeCompare(b.to)||a.from.localeCompare(b.from));
  const c=candidates[0];if(!c||!copy(p,s,id,c.from,c.to))return;
  return {id,domain:c.to,from:c.from};
}
function step(p,base,i,choice,retain){
  const op=p.input.operations[i],engine=p.engines.get(choice.engine);
  if(!engine.available||engine.numericPolicy!==p.input.numericPolicy)return;
  const s=clone(base),reads=[],copies=[];
  for(const id of op.args){
    const r=access(p,s,id,engine.readDomains);if(!r)return;
    reads.push({id,domain:r.domain});if(r.from!==undefined)copies.push({id,from:r.from,to:r.domain});
  }
  const d=engine.outputDomain,scratch=choice.scratchBytes??0;
  if(!reserve(p,s,d,scratch)||!put(p,s,op.id,d))return;
  release(s,d,scratch);s.computeNs+=choice.computeNs;s.ns+=choice.computeNs;if(!cost(s.ns))fail("total cost overflow");
  pruneDead(p,s,i);
  const releases=[];
  if(!retain)for(const c of copies)if(s.resident.get(c.id)?.size>1){
    drop(p,s,c.id,c.to);releases.push({id:c.id,domain:c.to});
  }
  s.tail={action:{id:op.id,engine:engine.id,reads,copies,releases},previous:s.tail};return s;
}
function stateKey(s,physical=false){
  const resident=[...s.resident].sort(([a],[b])=>a.localeCompare(b)).map(([v,ds])=>[v,[...ds].sort()]);
  // A physical consumer can distinguish otherwise equivalent live
  // frontiers by their accumulated arena demand. Keep those alternatives
  // within the same bounded search, instead of losing a smaller layout
  // simply because a faster route reached the same final values.
  return physical?key(resident,[...s.peak]):key(resident);
}
function finish(p,base){
  const s=clone(base),exports=[];
  for(const o of p.input.outputs){
    const r=access(p,s,o.id,[o.domain]);if(!r)return;
    exports.push({id:o.id,domain:o.domain,...(r.from===undefined?{}:{from:r.from})});
  }
  const actions=[];for(let t=s.tail;t;t=t.previous)actions.push(t.action);actions.reverse();
  return {actions,exports,estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes,peakBytes:Object.fromEntries(s.peak)};
}
// Fixed topological order, direct links, retained or transient new replicas.
// Equivalent resident frontiers are coalesced. A bounded beam keeps planning
// independent of tensor payload size; a failed search is not infeasibility.
export function planNativeDevicePlacement(input,{maxStates=128,evaluate}={}){
  if(!Number.isSafeInteger(maxStates)||maxStates<1||maxStates>4096)fail("invalid search budget");
  if(evaluate!==undefined&&typeof evaluate!=="function")fail("invalid physical evaluation");
  const p=normalize(input);let states=[initial(p)],pruned=0,expanded=0;
  for(let i=0;i<input.operations.length;i++){
    const next=new Map();
    for(const s of states)for(const c of input.operations[i].choices)for(const retain of [true,false]){
      expanded++;const n=step(p,s,i,c,retain);if(!n)continue;
      const k=stateKey(n,evaluate!==undefined),old=next.get(k);
      if(!old||n.ns<old.ns||n.ns===old.ns&&n.copyBytes<old.copyBytes)next.set(k,n);
    }
    states=[...next.values()].sort((a,b)=>a.ns-b.ns||a.copyBytes-b.copyBytes);
    if(states.length>maxStates){pruned+=states.length-maxStates;states.length=maxStates;}
    if(!states.length)break;
  }
  const candidates=states.map(s=>finish(p,s)).filter(Boolean).sort((a,b)=>a.estimatedNs-b.estimatedNs||a.transferBytes-b.transferBytes);
  let selected,objective=Infinity,penaltyNs=0,evaluated=0,rejected=0;
  for(const candidate of candidates){
    // A nonnegative physical penalty cannot make a later, more costly
    // candidate beat an already established objective.
    if(candidate.estimatedNs>objective)break;
    const penalty=evaluate===undefined?0:evaluate(candidate,input);
    evaluated++;
    if(penalty===undefined){rejected++;continue;}
    if(!cost(penalty)||!cost(candidate.estimatedNs+penalty))fail("invalid physical penalty");
    const rank=candidate.estimatedNs+penalty;
    if(!selected||rank<objective||rank===objective&&candidate.transferBytes<selected.transferBytes){
      selected=candidate;objective=rank;penaltyNs=penalty;
    }
  }
  const selection=evaluate===undefined?{}:{physicalSelection:{evaluated,rejected,objectiveNs:selected?objective:null,penaltyNs:selected?penaltyNs:null}};
  if(!selected)return {status:"no-plan-found",expanded,pruned,maxStates,...selection};
  return {status:"planned",...selected,expanded,pruned,maxStates,...selection,evidence:verifyNativeDevicePlacement(input,selected)};
}
// Independent replay of the chosen routes, full-copy extents, live
// replicas, permitted reads and capacity. Costs do not certify a kernel's
// implementation: engine availability and numeric policy are premises.
export function verifyNativeDevicePlacement(input,plan){return replayPlacement(input,plan);}
// A verified event stream is the bridge from symbolic residency to
// physical address allocation. No second last-use algorithm in the runner.
export function traceNativeDevicePlacement(input,plan){
  const events=[],evidence=replayPlacement(input,plan,events);
  return {evidence,events};
}
function replayPlacement(input,plan,trace){
  const p=normalize(input),s=initial(p,trace);
  if(!Array.isArray(plan?.actions)||plan.actions.length!==input.operations.length||!Array.isArray(plan.exports)||plan.exports.length!==input.outputs.length)fail("invalid schedule coverage");
  for(let i=0;i<input.operations.length;i++){
    const op=input.operations[i],a=plan.actions[i],choice=op.choices.find(c=>c.engine===a?.engine),e=p.engines.get(a?.engine);
    if(!choice||!e.available||e.numericPolicy!==input.numericPolicy||a.id!==op.id||!Array.isArray(a.reads)||a.reads.length!==op.args.length||!Array.isArray(a.copies)||!Array.isArray(a.releases))fail("invalid kernel route");
    for(const c of a.copies){
      if(!op.args.includes(c.id)||!e.readDomains.includes(c.to)||!copy(p,s,c.id,c.from,c.to))fail("invalid copy or memory capacity");
    }
    for(let j=0;j<op.args.length;j++){
      const r=a.reads[j];if(r.id!==op.args[j]||!e.readDomains.includes(r.domain)||!s.resident.get(r.id)?.has(r.domain))fail("unavailable operand");
    }
    const scratch=choice.scratchBytes??0;
    if(!reserve(p,s,e.outputDomain,scratch))fail("kernel memory capacity");
    if(scratch)trace?.push({kind:"scratch-begin",id:op.id,domain:e.outputDomain,bytes:scratch});
    if(!put(p,s,op.id,e.outputDomain))fail("kernel memory capacity");
    trace?.push({kind:"kernel",id:op.id,domain:e.outputDomain,engine:e.id,reads:a.reads.map(r=>({...r}))});
    release(s,e.outputDomain,scratch);
    if(scratch)trace?.push({kind:"scratch-end",id:op.id,domain:e.outputDomain});
    s.ns+=choice.computeNs;s.computeNs+=choice.computeNs;if(!cost(s.ns))fail("total cost overflow");
    pruneDead(p,s,i);
    for(const r of a.releases){
      if((s.resident.get(r.id)?.size??0)<2)fail("release of last live copy");
      drop(p,s,r.id,r.domain);
    }
  }
  for(let i=0;i<input.outputs.length;i++){
    const o=input.outputs[i],a=plan.exports[i];
    if(a?.id!==o.id||a.domain!==o.domain)fail("invalid export");
    if(a.from!==undefined&&!copy(p,s,o.id,a.from,o.domain))fail("invalid export transfer");
    if(!s.resident.get(o.id)?.has(o.domain))fail("unavailable export");
    trace?.push({kind:"export",id:o.id,domain:o.domain,index:i});
  }
  const peakBytes=Object.fromEntries(s.peak);
  for(const [k,v] of Object.entries({estimatedNs:s.ns,computeNs:s.computeNs,transferNs:s.copyNs,transferBytes:s.copyBytes}))
    if(plan[k]!==v)fail("cost receipt mismatch "+k);
  if(hashObject(plan.peakBytes)!==hashObject(peakBytes))fail("peak receipt mismatch");
  return {status:"verified",proof:"ordered-immutable-residency-v1",operations:input.operations.length,
    transferBytes:s.copyBytes,peakBytes,placementHash:hashObject({input,actions:plan.actions,exports:plan.exports})};
}
