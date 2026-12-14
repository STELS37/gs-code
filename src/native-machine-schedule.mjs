// Target-neutral scheduling of an already selected word-operation DAG.
// Nodes are private to the target candidate; inputs describe the actual
// instruction operands after folding immediates and addressing forms.
// ABI input registers are live from entry. Constants are materialized
// only when scheduled. The model permits reusing any last-use operand;
// the actual target allocator and byte checker remain authoritative.
function usesOf(order,result){
  const uses=new Map(order.map(n=>[n,0]));
  for(const n of order)for(const input of n.inputs)uses.set(input,uses.get(input)+1);
  uses.set(result,uses.get(result)+1);
  return uses;
}
function consumedBy(node){
  const counts=new Map();
  for(const input of node.inputs)counts.set(input,(counts.get(input)??0)+1);
  return counts;
}
export function machineSchedulePressure(order,result){
  const uses=usesOf(order,result);
  let live=order.filter(n=>n.op==="var").length,peak=live,area=0;
  for(const n of order){
    if(n.op==="var")continue;
    let dead=0;
    for(const [input,count] of consumedBy(n)){
      const remaining=uses.get(input)-count;uses.set(input,remaining);
      if(!remaining)dead++;
    }
    peak=Math.max(peak,live+(dead?0:1));
    live+=1-dead;area+=live;
  }
  return {peak,area};
}
function rankOrder(order,result,reverse){
  const weights=new Map();
  for(const n of order){
    const children=[...new Set(n.inputs)].map(a=>weights.get(a)).sort((a,b)=>b-a);
    weights.set(n,n.op==="var"?0:Math.max(1,...children.map((n,i)=>n+i)));
  }
  const seen=new Set(),out=[];
  function visit(n){
    if(seen.has(n))return;seen.add(n);
    const args=[...new Set(n.inputs)].sort((a,b)=>weights.get(b)-weights.get(a)||(reverse?b.id-a.id:a.id-b.id));
    for(const a of args)visit(a);
    out.push(n);
  }
  visit(result);return out;
}
function readyOrder(order,result){
  // Ready-list scheduling favors nodes which release input values, then
  // the remaining critical path. No source association or operand order
  // changes: this only chooses a linear extension of the dependency DAG.
  const uses=usesOf(order,result),parents=new Map(order.map(n=>[n,[]])),distance=new Map(),remaining=new Map(),ready=[];
  for(let i=order.length-1;i>=0;i--){
    const n=order[i],d=distance.get(n)??0;
    for(const a of new Set(n.inputs)){
      distance.set(a,Math.max(distance.get(a)??0,d+1));
      parents.get(a).push(n);
    }
    const count=new Set(n.inputs.filter(a=>a.op!=="var")).size;
    remaining.set(n,count);
    if(n.op!=="var"&&!count)ready.push(n);
  }
  const out=order.filter(n=>n.op==="var");
  let work=0;
  while(ready.length){
    // A bounded search on wide graphs; the linear-time DFS candidates
    // are retained even if this more expensive heuristic is abandoned.
    if((work+=ready.length)>200000)return undefined;
    let best=-1,score;
    for(let i=0;i<ready.length;i++){
      const n=ready[i],dead=[...consumedBy(n)].filter(([a,c])=>uses.get(a)===c).length;
      const candidate=[dead,n.op==="literal"?0:1,distance.get(n)??0,-n.id];
      if(!score||candidate.some((v,j)=>candidate.slice(0,j).every((x,k)=>x===score[k])&&v>score[j])){
        best=i;score=candidate;
      }
    }
    const [n]=ready.splice(best,1);out.push(n);
    for(const [a,c] of consumedBy(n))uses.set(a,uses.get(a)-c);
    for(const p of parents.get(n)){
      const count=remaining.get(p)-1;remaining.set(p,count);
      if(!count)ready.push(p);
    }
  }
  return out.length===order.length?out:undefined;
}
function exactOrder(order,result,maxStates){
  // For a small DAG, a set of scheduled vertices uniquely determines
  // liveness. Dynamic programming proves minimum peak in this abstract
  // register model. It does not claim optimal target instruction selection.
  const nodes=order.filter(n=>n.op!=="var"),vars=order.filter(n=>n.op==="var");
  if(nodes.length>18||!nodes.length)return undefined;
  const bits=new Map(nodes.map((n,i)=>[n,1<<i])),all=(1<<nodes.length)-1;
  const deps=nodes.map(n=>n.inputs.reduce((m,a)=>m|(bits.get(a)??0),0)),users=new Map(order.map(n=>[n,0]));
  for(const n of nodes)for(const a of n.inputs)users.set(a,users.get(a)|bits.get(n));
  const active=(n,state)=>n===result||Boolean(users.get(n)&(all^state));
  const memo=new Map();
  let exhausted=false;
  function solve(state){
    if(state===all)return {peak:1};
    if(memo.has(state))return memo.get(state);
    if(memo.size>=maxStates){exhausted=true;return undefined;}
    let live=0;
    for(const n of vars)if(active(n,state))live++;
    for(const n of nodes)if((bits.get(n)&state)&&active(n,state))live++;
    let best;
    for(let i=0;i<nodes.length;i++){
      const bit=1<<i;
      if(state&bit||(deps[i]&state)!==deps[i])continue;
      const n=nodes[i],next=state|bit,dead=n.inputs.some(a=>!active(a,next));
      const rest=solve(next);if(exhausted)return undefined;
      const peak=Math.max(live+(dead?0:1),rest.peak);
      if(!best||peak<best.peak)best={peak,index:i};
      // Every schedule must retain the current live set.
      if(peak===live)break;
    }
    memo.set(state,best);return best;
  }
  const best=solve(0);if(!best||exhausted)return undefined;
  const out=vars.slice();let state=0;
  while(state!==all){
    const {index}=memo.get(state);out.push(nodes[index]);state|=1<<index;
  }
  return out;
}
// Reinstantiate one learned linear extension without ranking all the
// other scheduling heuristics. The allocator still checks its liveness.
export function machineScheduleNamed(order,result,name,{maxStates=32768}={}){
  const nodes=name==="source"?order:name==="heavy-first"?rankOrder(order,result,false):
    name==="heavy-reverse"?rankOrder(order,result,true):name==="last-use"?readyOrder(order,result):
    name==="minimum-peak"?exactOrder(order,result,maxStates):undefined;
  return nodes?{name,order:nodes,...machineSchedulePressure(nodes,result)}:undefined;
}
export function machineScheduleCandidates(order,result,{registers,maxStates=32768}={}){
  const variants=[],keys=new Set();
  const add=(name,nodes)=>{
    if(!nodes)return;
    // Input registers are initialized at entry regardless of traversal
    // order. Compare only the real execution order to remove duplicates.
    const key=nodes.filter(n=>n.op!=="var").map(n=>n.id).join(",");
    if(keys.has(key))return;
    keys.add(key);variants.push({name,order:nodes,...machineSchedulePressure(nodes,result)});
  };
  add("source",order);
  add("heavy-first",rankOrder(order,result,false));
  add("heavy-reverse",rankOrder(order,result,true));
  add("last-use",readyOrder(order,result));
  const bestPeak=Math.min(...variants.map(v=>v.peak));
  if(registers!==undefined&&bestPeak>=registers)
    add("minimum-peak",exactOrder(order,result,maxStates));
  const source=variants[0],best=variants.slice(1).sort((a,b)=>a.peak-b.peak||a.area-b.area)[0];
  return best?[source,best]:[source];
}
