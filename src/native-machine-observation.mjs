// Exact polynomial value residency across terminal arithmetic regions.
// Discovery is bounded and optional; acceptance is by substitution in
// the independent machine decoder, never by the heuristic score.
import {machinePolynomial,polynomialIdentity,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {termExpression} from "./native-recurrence.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
const abs=x=>x<0n?-x:x;
const gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;};
const key=t=>t.powers.join(",");
const degree=t=>t.powers.reduce((d,x,i)=>i%2?d+x:d,0);
function primitive(ts){
  const d=ts.reduce((g,t)=>gcd(g,t.coefficient),0n)*(ts[0].coefficient<0n?-1n:1n);
  return ts.map(t=>({...t,coefficient:t.coefficient/d}));
}
function powers(a,b,subtract=false){
  const m=new Map();
  for(let i=0;i<a.length;i+=2)m.set(a[i],a[i+1]);
  for(let i=0;i<b.length;i+=2){
    const k=b[i],n=(m.get(k)??0)+(subtract?-b[i+1]:b[i+1]);
    if(n<0)return;if(n)m.set(k,n);else m.delete(k);
  }
  return [...m].sort(([a],[b])=>a-b).flat();
}
function commonPowers(a,b){
  const out=[],m=new Map();for(let i=0;i<a.length;i+=2)m.set(a[i],a[i+1]);
  for(let i=0;i<b.length;i+=2)if(m.has(b[i]))out.push(b[i],Math.min(m.get(b[i]),b[i+1]));
  return out;
}
function weight(ts){
  let work=Math.max(0,ts.length-1),bits=0;
  for(const t of ts){
    const d=degree(t);
    work+=Math.max(0,d-1)+(abs(t.coefficient)>1n&&d?1:0)+(t.coefficient===-1n&&d?1:0);
    bits+=abs(t.coefficient).toString(2).length;
  }
  return [work,bits];
}
const better=(a,b)=>a[0]<b[0]||a[0]===b[0]&&a[1]<b[1];
function useful(ts){
  return ts.length>1||ts.length===1&&degree(ts[0])>0&&(degree(ts[0])>1||abs(ts[0].coefficient)>1n);
}
// Mine canonical proportional intersections, common monomial factors
// and common scaled terms, not merely identical source syntax.
export function mineMachineLeafObservations(plan){
  const leaves=plan.leaves.filter(n=>n.terms.some(t=>t.powers.length)).slice(0,48),
    proposals=new Map();
  let work=0;
  function add(ts){
    if(!useful(ts)||ts.length>24||ts.some(t=>degree(t)>32))return;
    const identity=polynomialIdentity(ts);
    if(!proposals.has(identity))proposals.set(identity,{terms:ts,uses:0,identity});
    proposals.get(identity).uses++;
  }
  function offer(ts){
    if(!ts.length)return;
    add(ts);const p=primitive(ts);
    if(polynomialIdentity(p)!==polynomialIdentity(ts))add(p);
  }
  const terms=leaves.map(n=>n.terms.filter(t=>t.powers.length).slice(0,48));
  for(const ts of terms){offer(ts);for(const t of ts)offer([t]);}
  for(let i=0;i<terms.length&&work<12000;i++)for(let j=i+1;j<terms.length&&work<12000;j++){
    const a=terms[i],b=terms[j],lookup=new Map(b.map(t=>[key(t),t])),ratios=new Map(),factors=new Map();
    for(const t of a){
      const u=lookup.get(key(t));
      if(u){
        const g=gcd(t.coefficient,u.coefficient)*(u.coefficient<0n?-1n:1n),
          ratio=t.coefficient/g+":"+u.coefficient/g;
        if(!ratios.has(ratio))ratios.set(ratio,[]);
        ratios.get(ratio).push({...t,coefficient:gcd(t.coefficient,u.coefficient)*(t.coefficient<0n?-1n:1n)});
      }
      for(const u of b){
        if(++work>12000)break;
        const p=commonPowers(t.powers,u.powers);
        if(degree({powers:p})>=2)factors.set(p.join(","),{powers:p,coefficient:1n});
      }
      if(work>12000)break;
    }
    for(const ts of ratios.values())offer(ts);
    for(const t of factors.values())add([t]);
  }
  // Pair occurrences only nominate candidates. Count actual reductions
  // of distinct leaves below; a large collection of identical pairs
  // must not masquerade as distinct useful sites.
  return [...proposals.values()].filter(p=>p.uses>=2)
    .sort((a,b)=>Math.min(12,b.uses)*weight(b.terms)[0]-Math.min(12,a.uses)*weight(a.terms)[0]||
      (a.identity<b.identity?-1:1)).slice(0,18);
}
// Divide by P-z under graded lexicographic order on original variables.
// z and any earlier synthetic observations have degree zero in this
// order. Integer coefficient remainders are retained, never rounded
// out of the polynomial. Every reduction is an exact identity.
export function reduceMachineLeafObservation(input,observation,index,arity){
  if(!input.length||!observation.length)return input;
  const candidates=[Array.from({length:arity},(_,i)=>arity-1-i)];
  for(let i=0;i<Math.min(arity,4);i++)if(i!==arity-1)candidates.push([i,...candidates[0].filter(j=>j!==i)]);
  let best=input,bestScore=weight(input),bestUses=false;
  const variables=observation.map(t=>t.powers.length?degree(t):0);
  if(!variables.some(Boolean))return input;
  for(const order of candidates){
    function compare(a,b){
      const av=new Map(),bv=new Map();let ad=0,bd=0;
      for(let i=0;i<a.powers.length;i+=2)if(a.powers[i]<arity){av.set(a.powers[i],a.powers[i+1]);ad+=a.powers[i+1];}
      for(let i=0;i<b.powers.length;i+=2)if(b.powers[i]<arity){bv.set(b.powers[i],b.powers[i+1]);bd+=b.powers[i+1];}
      if(ad!==bd)return ad-bd;
      for(const i of order){const d=(av.get(i)??0)-(bv.get(i)??0);if(d)return d;}
      return key(a)<key(b)?-1:key(a)>key(b)?1:0;
    }
    const lead=observation.reduce((a,b)=>compare(a,b)<0?b:a),terms=new Map();let work=0,changed=false,exhausted=false;
    function add(p,c){
      if(!c)return;
      const k=p.join(","),coefficient=(terms.get(k)?.coefficient??0n)+c;
      if(coefficient)terms.set(k,{powers:p,coefficient});else terms.delete(k);
    }
    for(const t of input)add(t.powers,t.coefficient);
    for(;;){
      if((work+=terms.size+observation.length)>4096||terms.size>128){exhausted=true;break;}
      let choice,q,coefficient;
      for(const t of terms.values()){
        if(abs(t.coefficient)<abs(lead.coefficient))continue;
        const p=powers(t.powers,lead.powers,true);
        if(p&&(!choice||compare(choice,t)<0)){choice=t;q=p;coefficient=t.coefficient/lead.coefficient;}
      }
      if(!choice)break;
      for(const t of observation)add(powers(q,t.powers),-coefficient*t.coefficient);
      add(powers(q,[index,1]),coefficient);changed=true;
    }
    if(exhausted||!changed)continue;
    const result=[...terms.values()].sort((a,b)=>key(a)<key(b)?-1:1),score=weight(result),
      uses=result.some(t=>t.powers.some((v,i)=>i%2===0&&v===index));
    if(uses&&(better(score,bestScore)||!bestUses&&score[0]===bestScore[0])){
      best=result;bestScore=score;bestUses=true;
    }
  }
  return best;
}
// The leaf roots remain original semantic identities. This table is only
// an alternative register-aware arithmetic representation of each leaf.
export function machineObservationLeaves(fn,plan){
  const observations=plan.observations??[],parameters=plan.controlParameters??fn.parameters,
    leaves=new Map(),arity=fn.parameters.length;
  if(!observations.length)return leaves;
  for(const leaf of plan.leaves){
    let terms=leaf.terms;
    for(let i=0;i<observations.length;i++){
      const o=observations[i];
      if(o.modular&&!o.leafOnly)continue; // residue permutations are not useful integer factors
      terms=reduceMachineLeafObservation(terms,o.terms,arity+i,arity);
    }
    if(terms===leaf.terms||polynomialIdentity(terms)===polynomialIdentity(leaf.terms))continue;
    const root=termExpression(terms,parameters.map(p=>p.name));
    // Verify the symbolic substitution before proposing any schedule.
    // The byte checker repeats this proof on the actual decoded result.
    const bindings=new Map(observations.map(o=>[o.name,o.root]));
    const expanded=expandMachineObservations(root,bindings);
    let check;
    try{[check]=machinePolynomial(fn,[expanded.root]);}
    catch(error){if(error instanceof MachineLoweringUnsupported)continue;throw error;}
    if(polynomialIdentity(check)!==polynomialIdentity(leaf.terms))continue;
    leaves.set(leaf,{root,terms,uses:expanded.uses.size});
  }
  return leaves;
}
export function expandMachineObservations(root,bindings){
  const uses=new Set(),expanded=mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"&&bindings.has(n.name)){uses.add(n.name);return bindings.get(n.name);}
    return args===undefined?n:{...n,args};
  })[0];
  return {root:expanded,uses};
}

// Immediate dominators of a forward decision DAG. Joining predecessor
// dominators in their tree avoids storing quadratic sets of dominators.
// Each immutable observation is published once at the deepest node
// that dominates every use in its selected arithmetic/control layout.
export function placeMachineObservations(plan,arity){
  const observations=plan.observations??[];
  if(!observations.length)return;
  const parents=new Map(),depth=new Map([[plan.root,0]]),idom=new Map([[plan.root,plan.root]]);
  function join(a,b){
    while(a!==b){
      if(depth.get(a)>=depth.get(b))a=idom.get(a);
      else b=idom.get(b);
    }
    return a;
  }
  for(const n of plan.order){
    if(n!==plan.root){
      const preds=parents.get(n);
      if(!preds?.length)return;
      const p=preds.reduce(join);idom.set(n,p);depth.set(n,depth.get(p)+1);
    }
    if(n.kind==="branch")for(const child of [n.yes,n.no]){
      if(!parents.has(child))parents.set(child,[]);
      parents.get(child).push(n);
    }
  }
  const uses=observations.map(()=>[]);
  for(const n of plan.decisions){
    const g=n.guard;
    if(g.computed)continue;
    for(const index of [g.left,g.right.kind==="parameter"?g.right.index:-1])
      if(index>=arity&&index<arity+observations.length)uses[index-arity].push(n);
  }
  for(const [leaf,body] of plan.leafBodies??[]){
    const indexes=new Set(body.terms.flatMap(t=>t.powers.filter((_,i)=>i%2===0)));
    for(const index of indexes)if(index>=arity&&index<arity+observations.length)uses[index-arity].push(leaf);
  }
  if(uses.some(v=>!v.length))return;
  const sites=uses.map(v=>v.reduce(join));
  if(sites.every(n=>n===plan.root))return;
  const observationAt=new Map(),liveObservations=new Map();
  for(let i=0;i<sites.length;i++){
    const node=sites[i];
    if(!observationAt.has(node))observationAt.set(node,[]);
    observationAt.get(node).push(observations[i]);
  }
  for(const n of plan.order){
    const live=new Set();
    if(n!==plan.root)for(const name of liveObservations.get(idom.get(n)))live.add(name);
    for(const o of observationAt.get(n)??[])live.add(o.name);
    liveObservations.set(n,live);
  }
  return {...plan,observationAt,liveObservations};
}
export function machineObservationScope(plan,node,checkedLive){
  const all=plan.observations??[],live=checkedLive??plan.liveObservations?.get(node);
  return {observationBindings:new Map(all.filter(o=>!live||live.has(o.name)).map(o=>[o.name,o.root])),
    uninitializedRegisters:live?all.filter(o=>!live.has(o.name)).map(o=>o.register):[]};
}
