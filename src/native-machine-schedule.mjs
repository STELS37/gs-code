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
// Guarded demand over a pure, total expression DAG. A condition is
// evaluated before any operation whose demand refers to it. When a
// shared value introduces a guard dependency cycle, its demand can be
// widened to unconditional: exact totality makes that widening safe.
// Guards form their own shared DAG, not an enumeration of branch paths.
export function machineDemandSchedule(nodes,result,{lazy=true}={}){
  const guards=[{kind:"false"},{kind:"true"}],intern=new Map(),forced=new Set();
  function make(kind,a,b){
    if(kind==="ref"&&nodes[a].op==="literal"&&nodes[a].type==="bool")return nodes[a].value?1:0;
    if(kind==="not"){
      if(a<2)return 1-a;
      if(guards[a].kind==="not")return guards[a].a;
    }
    const complementary=(x,y)=>guards[x].kind==="not"&&guards[x].a===y||
      guards[y].kind==="not"&&guards[y].a===x;
    if(kind==="and"){
      if(a===0||b===0)return 0;
      if(a===1)return b;if(b===1||a===b)return a;
      if(complementary(a,b))return 0;
    }
    if(kind==="or"){
      if(a===1||b===1)return 1;
      if(a===0)return b;if(b===0||a===b)return a;
      if(complementary(a,b))return 1;
      const x=guards[a],y=guards[b];
      if(x.kind==="and"&&y.kind==="and"&&x.a===y.a&&complementary(x.b,y.b))return x.a;
      // A demand already present at a dominator absorbs a narrower use.
      if(guards[a].kind==="and"&&(guards[a].a===b||guards[a].b===b))return b;
      if(guards[b].kind==="and"&&(guards[b].a===a||guards[b].b===a))return a;
    }
    const key=kind+":"+a+":"+b;
    if(!intern.has(key)){intern.set(key,guards.length);guards.push({kind,a,...(b===undefined?{}:{b})});}
    return intern.get(key);
  }
  function dependencies(id){
    const seen=new Set(),refs=new Set(),pending=[id];
    while(pending.length){
      const g=pending.pop();if(seen.has(g))continue;seen.add(g);
      const n=guards[g];
      if(n.kind==="ref")refs.add(n.a);
      else if(n.kind==="not")pending.push(n.a);
      else if(n.kind==="and"||n.kind==="or")pending.push(n.a,n.b);
    }
    return [...refs];
  }
  for(;;){
    const demand=nodes.map(()=>lazy?0:1);
    for(const i of Array.isArray(result)?result:[result])demand[i]=1;
    for(const i of forced)demand[i]=1;
    for(let i=nodes.length-1;i>=0;i--){
      const n=nodes[i],g=demand[i];
      for(const [j,child] of n.inputs.entries()){
        let use=g;
        if(n.op==="if"&&j>0||["and","or"].includes(n.op)&&j===1){
          const c=make("ref",n.inputs[0]),positive=n.op==="if"?j===1:n.op==="and";
          use=make("and",g,positive?c:make("not",c));
        }
        demand[child]=make("or",demand[child],use);
      }
    }
    const extra=nodes.map((n,i)=>n.initial?[]:dependencies(demand[i])),
      prerequisites=nodes.map((n,i)=>[...new Set([...n.inputs,...extra[i]])]),
      remaining=prerequisites.map(xs=>xs.length),users=nodes.map(()=>[]);
    for(const [i,xs] of prerequisites.entries())for(const x of xs)users[x].push(i);
    const order=[],ready=[];
    function release(i){
      order.push(i);for(const j of users[i])if(!--remaining[j])ready.push(j);
    }
    // Arguments are admitted together, before any effect.
    for(let i=0;i<nodes.length;i++)if(nodes[i].initial)release(i);
    for(let i=0;i<nodes.length;i++)if(!nodes[i].initial&&!prerequisites[i].length)ready.push(i);
    while(ready.length){
      ready.sort((a,b)=>b-a);
      const i=ready.pop();if(!nodes[i].initial)release(i);
    }
    if(order.length===nodes.length)return {order,guards,demand,extra,promoted:forced.size};
    const done=new Set(order);
    // Widen only the earliest blocked data-ready value. Its ordinary
    // operands are already available, so the next schedule progresses
    // without unnecessarily promoting unrelated lazy alternatives.
    const candidate=nodes.findIndex((n,i)=>!done.has(i)&&!forced.has(i)&&
      n.inputs.every(j=>done.has(j))&&extra[i].some(j=>!done.has(j)));
    if(candidate<0)throw Error("Invalid machine demand dependency graph");
    forced.add(candidate);
  }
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
