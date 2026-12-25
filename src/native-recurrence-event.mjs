import { isNativeArithmeticRegion, createNativeIntegerBasis } from './native-polynomial.mjs';
import { mapNativeExpressionGraph, shareNativeExpressionRoots } from './native-expression-graph.mjs';
import { sameTerms, termExpression } from './native-recurrence-scaled.mjs';
import { hashObject } from './snapshot.mjs';

// Event-directed execution of pure conditional state transitions.
// All atoms and transition leaves are derived from the typed expression
// graph. A leaf can skip k steps only when each selected path predicate
// is proved to evolve affinely under repeated application of that leaf.

const phaseCertificates=new WeakMap();
export const eventPhaseCertificate=plan=>phaseCertificates.get(plan);

const literal=(value,type="int")=>({op:"literal",type,value:type==="int"?String(value):value});
const op=(name,...args)=>({op:name,type:"int",args});
const bool=n=>n.op==="literal"&&n.type==="bool"?n.value:undefined;
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const pack=terms=>Object.freeze(terms.map(t=>Object.freeze([String(t.coefficient),Object.freeze(t.powers.slice())])));
const isLeaf=n=>Object.hasOwn(n,"kernel");
const comparisons=new Set(["lt","lte","gt","gte","eq","ne"]);

// Earliest strictly positive integer k at which the predicate changes.
// v+k*d is an exact integer, not a numerical approximation.
export function eventAffineFlip(kind,v,d){
  if(d===0n)return undefined;
  if(kind==="lt"){
    if(v<0n&&d>0n)return (-v+d-1n)/d;
    if(v>=0n&&d<0n)return v/(-d)+1n;
    return undefined;
  }
  if(v===0n)return 1n;
  const k=-v/d;
  return k>0n&&v+k*d===0n?k:undefined;
}

export function extractEventRecurrence(roots,context,operatorFor){
  const {vector,width,captures,names,tick,terms}=context;
  const guards=[],guardIds=new Map(),atoms=new WeakMap(),nodeIds=new WeakMap(),memo=new Map(),nodes=[];
  let serial=0;
  function atom(e){
    if(atoms.has(e))return atoms.get(e);
    let result;
    if(comparisons.has(e.op)&&e.args[0].type==="int"&&e.args.every(isNativeArithmeticRegion)){
      const kind=e.op==="eq"||e.op==="ne"?"eq":"lt",reverse=e.op==="gt"||e.op==="lte",
        complement=e.op==="ne"||e.op==="gte"||e.op==="lte";
      let ts=terms(op("sub",e.args[reverse?1:0],e.args[reverse?0:1]));
      if(!ts.length||ts.length===1&&!ts[0].powers.length){
        const v=ts[0]?.coefficient??0n;
        result={constant:(kind==="lt"?v<0n:v===0n)!==complement};
      }else{
        const divisor=ts.reduce((v,t)=>gcd(v,t.coefficient),0n),sign=kind==="eq"&&ts[0].coefficient<0n?-1n:1n;
        ts=ts.map(t=>({...t,coefficient:t.coefficient/divisor*sign}));
        const data=pack(ts),key=kind+":"+JSON.stringify(data);
        if(!guardIds.has(key)){
          guardIds.set(key,guards.length);
          guards.push(Object.freeze({kind,terms:data}));
        }
        result={guard:guardIds.get(key),complement};
      }
    }
    atoms.set(e,result);return result;
  }
  function simplify(input,guard,truth){
    return shareNativeExpressionRoots(mapNativeExpressionGraph(input,(e,args)=>{
      tick();
      if(!args)return e;
      let n=args.every((a,i)=>a===e.args[i])?e:{...e,args};
      if(n.op==="if"){
        const c=bool(args[0]);
        if(c!==undefined)return args[c?1:2];
        if(args[1]===args[2])return args[1];
      }
      if(n.op==="not"){
        const a=bool(args[0]);if(a!==undefined)return literal(!a,"bool");
        if(args[0].op==="not")return args[0].args[0];
      }
      if(n.op==="and"||n.op==="or"){
        const a=bool(args[0]),b=bool(args[1]),isAnd=n.op==="and";
        if(a!==undefined)return a===isAnd?args[1]:args[0];
        if(b!==undefined)return b===isAnd?args[0]:args[1];
        if(args[0]===args[1])return args[0];
      }
      if((n.op==="eq"||n.op==="ne")&&args[0].type==="bool"){
        const a=bool(args[0]),b=bool(args[1]),eq=n.op==="eq";
        if(args[0]===args[1])return literal(eq,"bool");
        if(a!==undefined&&b!==undefined)return literal((a===b)===eq,"bool");
        if(a!==undefined||b!==undefined){
          const v=a??b,other=a!==undefined?args[1]:args[0];
          return v===eq?other:{op:"not",type:"bool",args:[other]};
        }
      }
      const g=atom(n);
      if(g?.constant!==undefined)return literal(g.constant,"bool");
      if(g&&g.guard===guard)return literal(truth!==g.complement,"bool");
      return n;
    }));
  }
  const keyOf=rs=>rs.map(r=>{
    if(!nodeIds.has(r))nodeIds.set(r,++serial);
    return nodeIds.get(r);
  }).join(",");
  const leafRoots=new Map(),branches=new Map(),leaves=new Map();
  function build(input,depth=0){
    const rs=simplify(input),key=keyOf(rs);
    if(memo.has(key))return memo.get(key);
    tick();
    if(nodes.length>=256||depth>=128)return undefined;
    if(rs.every(isNativeArithmeticRegion)){
      // Equal polynomial leaves share the same transition even when
      // syntactically different branch expressions produced them.
      const k=JSON.stringify(rs.map(r=>pack(terms(r))));
      if(leaves.has(k)){const id=leaves.get(k);memo.set(key,id);return id;}
      const kernel=operatorFor(rs)??null;
      const id=nodes.length;nodes.push({kernel});leafRoots.set(id,rs);leaves.set(k,id);memo.set(key,id);return id;
    }
    const seen=new Set(),pending=rs.slice().reverse();let selected;
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      const g=atom(e);
      if(g?.guard!==undefined){selected=g.guard;break;}
      for(let j=(e.args?.length??0)-1;j>=0;j--)pending.push(e.args[j]);
    }
    if(selected===undefined)return;
    const yes=build(simplify(rs,selected,true),depth+1);if(yes===undefined)return;
    const no=build(simplify(rs,selected,false),depth+1);if(no===undefined)return;
    if(yes===no){memo.set(key,yes);return yes;}
    const k=selected+":"+yes+":"+no;
    if(branches.has(k)){const id=branches.get(k);memo.set(key,id);return id;}
    const id=nodes.length;nodes.push({guard:selected,yes,no});branches.set(k,id);memo.set(key,id);return id;
  }
  const root=build(roots);if(root===undefined)return;
  if(isLeaf(nodes[root]))return nodes[root].kernel??undefined;
  // Retain only the reduced, reachable decision graph.
  const reachable=new Set(),used=new Set(),pending=[root];
  while(pending.length){
    const id=pending.pop();if(reachable.has(id))continue;reachable.add(id);
    const n=nodes[id];if(!isLeaf(n)){used.add(n.guard);pending.push(n.yes,n.no);}
  }
  const active=[...used].sort((a,b)=>a-b),guardMap=new Map(active.map((id,i)=>[id,i])),
    nodeOrder=[...reachable].sort((a,b)=>a-b),nodeMap=new Map(nodeOrder.map((id,i)=>[id,i])),
    actualGuards=Object.freeze(active.map(id=>guards[id]));
  const clock=names[width],stateTerms=actualGuards.map(g=>g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers}))),
    guardRoots=stateTerms.map(t=>termExpression(t,names));
  let clockIndependent=stateTerms.every(ts=>ts.every(t=>!t.powers.some((v,j)=>j%2===0&&v===width))),
    certified=0;
  const actualNodes=nodeOrder.map(id=>{
    const n=nodes[id];
    if(!isLeaf(n))return Object.freeze({guard:guardMap.get(n.guard),yes:nodeMap.get(n.yes),no:nodeMap.get(n.no)});
    const rs=leafRoots.get(id);
    clockIndependent&&=rs.every(r=>terms(r).every(t=>!t.powers.some((v,j)=>j%2===0&&v===width)));
    if(!n.kernel)return Object.freeze({kernel:null,drifts:Object.freeze(actualGuards.map(()=>null))});
    const next=[...rs,op("add",{op:"var",type:"int",name:clock},literal(1))],
      bindings=new Map(names.slice(0,width+1).map((name,i)=>[name,next[i]]));
    const pullback=e=>mapNativeExpressionGraph([e],(v,args)=>v.op==="var"?bindings.get(v.name)??v:args===undefined?v:{...v,args})[0];
    const drifts=Object.freeze(guardRoots.map(g=>{
      const delta=terms(op("sub",pullback(g),g)),normal=termExpression(delta,names);
      // g(F^k(s)) = g(s)+k*d(s) follows by induction from d(F(s))=d(s).
      if(!sameTerms(terms(pullback(normal)),delta))return null;
      certified++;return pack(delta);
    }));
    return Object.freeze({kernel:n.kernel,drifts});
  });
  // When every atom is affine in the clock alone, the complete schedule
  // is independent of runtime values. Retain it for symbolic projection.
  function clockSchedule(){
    const coefficients=[];
    for(const g of actualGuards){
      let a=0n,b=0n;
      for(const [c,p] of g.terms){
        if(!p.length)b+=BigInt(c);
        else if(p.length===2&&p[0]===width&&p[1]===1)a+=BigInt(c);
        else return;
      }
      coefficients.push([a,b]);
    }
    const phases=[];let start=0n;
    for(let k=0;k<=2*actualGuards.length;k++){
      const values=coefficients.map(([a,b])=>a*start+b);
      let id=nodeMap.get(root),end;
      while(!isLeaf(actualNodes[id])){
        const n=actualNodes[id],g=actualGuards[n.guard],v=values[n.guard];
        id=(g.kind==="lt"?v<0n:v===0n)?n.yes:n.no;
      }
      for(let i=0;i<actualGuards.length;i++){
        const flip=eventAffineFlip(actualGuards[i].kind,values[i],coefficients[i][0]);
        if(flip!==undefined&&(end===undefined||start+flip<end))end=start+flip;
      }
      const last=phases.at(-1),boundary=end===undefined?null:String(end);
      if(last?.leaf===id)last.end=boundary;
      else phases.push({start:String(start),end:boundary,leaf:id});
      if(end===undefined)return Object.freeze(phases.map(p=>Object.freeze(p)));
      start=end;
    }
  }
  // A root comparison with two polynomial leaves can also define a
  // symbolic schedule. A unit crossing has an integer distance; the
  // destination half-space is invariant under its own transition.
  function oneCrossing(){
    const n=actualNodes[nodeMap.get(root)],yes=actualNodes[n.yes],no=actualNodes[n.no];
    if(!yes.kernel||!no.kernel)return;
    const value=t=>t===null?undefined:!t.length?0n:t.length===1&&!t[0][1].length?BigInt(t[0][0]):undefined,
      dy=value(yes.drifts[n.guard]),dn=value(no.drifts[n.guard]),kind=actualGuards[n.guard].kind;
    if(dy===undefined||dn===undefined)return;
    if(kind==="lt"){
      if(dy<=0n&&dn>=0n)return Object.freeze({moving:null});
      if(dy===1n&&dn>=0n)return Object.freeze({moving:"yes",distance:"negate"});
      if(dn===-1n&&dy<=0n)return Object.freeze({moving:"no",distance:"plus-one"});
    }else{
      if(dy===0n&&dn===0n)return Object.freeze({moving:null});
      if(dy!==0n&&dn===0n)return Object.freeze({moving:"yes",distance:"one"});
    }
  }
  const staticPhases=clockSchedule(),crossing=staticPhases?undefined:oneCrossing(),
    decision={root:nodeMap.get(root),nodes:Object.freeze(actualNodes),
      guards:actualGuards,clockIndependent,certifiedDrifts:certified},
    rootsFor=id=>leafRoots.get(nodeOrder[id]),
    control=staticPhases||crossing?undefined:discoverControlCycles(decision,context,rootsFor,operatorFor),
    partition=staticPhases||crossing?undefined:discoverEventPhasePartition(decision,context,rootsFor,operatorFor);
  if(!certified&&!clockIndependent&&!control?.cycles.length&&!partition)return;
  const events=Object.freeze({...decision,
    ...(staticPhases?{staticPhases}:{}),...(crossing?{oneCrossing:crossing}:{}),...(control?.cycles.length?control:{}),
    ...(partition?{phaseKey:hashObject(partition)}:{})});
  const body={schema:"gs-code/affine-state-recurrence-v1",vector,width,captures,degree:0,events},
    plan=Object.freeze({...body,key:hashObject(body)});
  // Projection certificates need not be shipped in every generated JS
  // runtime. Their identity is nevertheless included in the recurrence key.
  if(partition)phaseCertificates.set(plan,partition);
  return plan;
}

// Self-contained generated/interpreted runtime. The selected leaf remains
// valid for precisely the proved prefix before the first possible flip.
export function executeEventRecurrence(count,seed,captures,plan,step,metrics,start,applyKernel){
  const {events,width,vector}=plan;
  if(metrics){metrics.method="event-directed";metrics.phases=metrics.phases??0;}
  function direct(n){
    const end=start+n;
    for(;start<end;start++)seed=step(seed,start,...captures);
    count-=n;
    if(metrics)metrics.originalSteps=(metrics.originalSteps??0)+Number(n);
  }
  // Shape-changing exceptional inputs retain exact original steps
  // until they enter the proved fixed-shape state space.
  while(vector&&seed.length!==width&&count>0n)direct(1n);
  const equal=(a,b)=>vector?a.length===b.length&&a.every((v,i)=>v===b[i]):a===b;
  let anchor=seed,anchorIndex=start,window=1n,visits=0n,singles=0,probe=16n;
  while(count>0n){
    const coordinates=[...(vector?seed:[seed]),start,...captures],monomials=new Map(),values=new Map();
    function evaluate(terms){
      let value=0n;
      for(const [c,p] of terms){
        const key=p.join(",");let product=monomials.get(key);
        if(product===undefined){
          product=1n;
          for(let j=0;j<p.length;j+=2)product*=coordinates[p[j]]**BigInt(p[j+1]);
          monomials.set(key,product);
        }
        value+=BigInt(c)*product;
      }
      return value;
    }
    let id=events.root;const path=[];
    while(!Object.hasOwn(events.nodes[id],"kernel")){
      const node=events.nodes[id],g=events.guards[node.guard];
      let v=values.get(node.guard);
      if(v===undefined){v=evaluate(g.terms);values.set(node.guard,v);}
      path.push(node.guard);
      id=(g.kind==="lt"?v<0n:v===0n)?node.yes:node.no;
    }
    const leaf=events.nodes[id];let length=leaf.kernel?count:1n;
    for(const g of path){
      if(length===1n)break;
      const d=leaf.drifts[g];
      if(d===null){length=1n;break;}
      const flip=eventAffineFlip(events.guards[g].kind,values.get(g),evaluate(d));
      if(flip!==undefined&&flip<length)length=flip;
    }
    // Compare certified complete control blocks with the current leaf's
    // stable interval. A block's guard drifts bound its valid repetitions.
    let kernel=leaf.kernel,repetitions=length,selected;
    if(length<count&&events.cycles){
      for(const cycle of events.cycles){
        if(cycle.firstLeaf!==id)continue;
        const period=BigInt(cycle.period);let blocks=count/period;
        if(blocks<2n||blocks*period<=length)continue;
        for(const g of cycle.conditions){
          const v=evaluate(g.terms);
          if((g.kind==="lt"?v<0n:v===0n)!==g.truth){blocks=0n;break;}
          if(g.drift!==undefined){
            const flip=eventAffineFlip(g.kind,v,evaluate(g.drift));
            if(flip!==undefined&&flip<blocks)blocks=flip;
          }
        }
        const span=blocks*period;
        if(blocks<2n||span<=length)continue;
        kernel=events.cycleKernels[cycle.kernel];repetitions=blocks;length=span;selected=cycle;
        if(span===count)break;
      }
    }
    if(selected&&metrics){
      metrics.controlPeriod=selected.period;
      metrics.controlBlocks=String(BigInt(metrics.controlBlocks??"0")+repetitions);
      metrics.controlSteps=String(BigInt(metrics.controlSteps??"0")+length);
      metrics.controlRuns=(metrics.controlRuns??0)+1;
    }
    if(metrics)metrics.phases++;
    if(!kernel||length===1n&&step){direct(1n);singles++;}
    else{
      const m=metrics?{}:undefined;
      seed=applyKernel(repetitions,seed,captures,kernel,undefined,m,start);
      start+=length;count-=length;singles=0;probe=16n;
      if(metrics){
        metrics.operatorRuns=(metrics.operatorRuns??0)+1;
        for(const k of ["matrixVectorProducts","matrixSquares"])if(m[k])metrics[k]=(metrics[k]??0)+m[k];
      }
    }
    // A repeated exact state of a proved time-independent deterministic
    // transition certifies a period for this orbit. Brent checkpoints
    // retain only one state regardless of the logical iteration count.
    if(events.clockIndependent&&count>0n){
      visits++;
      if(equal(seed,anchor)){
        const period=start-anchorIndex,skip=count/period*period;
        if(skip>0n){
          count-=skip;start+=skip;
          if(metrics){metrics.orbitPeriod=String(period);metrics.orbitSkipped=String(BigInt(metrics.orbitSkipped??"0")+skip);}
        }
        anchor=seed;anchorIndex=start;visits=0n;window=1n;
      }else if(visits>=window){anchor=seed;anchorIndex=start;window*=2n;visits=0n;}
    }
    // Amortize decision analysis for long runs of unprofitable single
    // steps; re-enter event analysis instead of permanently disabling it.
    if(singles>=64&&step&&count>0n){
      direct(count<probe?count:probe);singles=0;
      if(probe<4096n)probe*=2n;
      if(metrics)metrics.directWindows=(metrics.directWindows??0)+1;
    }
  }
  return vector&&!Object.isFrozen(seed)?Object.freeze(seed.slice()):seed;
}

// --- Merged from src/native-recurrence-event.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Optional proof discovery for repeated words of an existing decision DAG.
// Transport every path predicate to the initial state. A full block
// either preserves its truth or advances it by a proved invariant drift.
class CycleBudget extends Error {}
const lit=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const _r12g1_op=(_r12g1_op,...args)=>({_r12g1_op,type:"int",args});
const _r12g1_gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const freezeTerms=ts=>Object.freeze(ts.map(t=>Object.freeze([String(t.coefficient),Object.freeze(t.powers.slice())])));

export function discoverControlCycles(events,context,rootsFor,operatorFor,{stableOnly=false}={}){
  const {width,names}=context,{nodes,guards,root}=events;
  // Independent optional search budget: failure does not invalidate the
  // earlier event-distance or exact-iteration execution paths.
  let work=0,examined=0,attempts=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new CycleBudget();};
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const coordinates=names.slice(0,width+1),initial=coordinates.map(variable),
    guardRoots=guards.map(g=>termExpression(g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers})),names));
  const cycles=[],cycleKernels=[],operatorIds=new Map(),residentIds=new Map(),seen=new Set();
  const finish=()=>Object.freeze({cycles:Object.freeze(cycles),cycleKernels:Object.freeze(cycleKernels)});
  function normalize(root){return termExpression(terms(root),names);}
  function substitute(roots,state){
    const bindings=new Map(coordinates.map((name,i)=>[name,state[i]]));
    return mapNativeExpressionGraph(roots,(e,args)=>{
      tick();return e.op==="var"?bindings.get(e.name)??e:args===undefined?e:{...e,args};
    });
  }
  // Positive rescaling preserves strict order; either sign preserves
  // equality. Canonicalize before comparing repeated predicates.
  function predicate(kind,e){
    const ts=terms(e).slice().sort((a,b)=>{
      const x=a.powers.join(","),y=b.powers.join(",");return x<y?-1:x>y?1:0;
    });
    if(!ts.length||ts.length===1&&!ts[0].powers.length){
      const v=ts[0]?.coefficient??0n;return {constant:kind==="lt"?v<0n:v===0n};
    }
    const d=ts.reduce((v,t)=>_r12g1_gcd(v,t.coefficient),0n),sign=kind==="eq"&&ts[0].coefficient<0n?-1n:1n,
      normalized=ts.map(t=>({...t,coefficient:t.coefficient/d*sign})),data=freezeTerms(normalized);
    return {kind,terms:data,root:termExpression(normalized,names),key:kind+":"+JSON.stringify(data),
      opposite:kind==="lt"?kind+":"+JSON.stringify(normalized.map(t=>[String(-t.coefficient),t.powers])):undefined};
  }
  function advance(state,leaf){
    return shareNativeExpressionRoots(substitute([...rootsFor(leaf),_r12g1_op("add",variable(coordinates[width]),lit(1))],state).map(normalize));
  }
  // Enumerate symbolic decision words and remove exact contradictions.
  function choices(state,known){
    const values=new Map(),stack=[{id:root,tests:known}],out=[];
    while(stack.length){
      tick();const {id,tests}=stack.pop(),node=nodes[id];
      if(Object.hasOwn(node,"kernel")){
        out.push({id,tests});continue;
      }
      let p=values.get(node.guard);
      if(!p){p=predicate(guards[node.guard].kind,substitute([guardRoots[node.guard]],state)[0]);values.set(node.guard,p);}
      if(p.constant!==undefined){stack.push({id:p.constant?node.yes:node.no,tests});continue;}
      if(tests.has(p.key)){stack.push({id:tests.get(p.key).truth?node.yes:node.no,tests});continue;}
      for(const truth of [false,true]){
        if(truth&&p.opposite&&tests.get(p.opposite)?.truth)continue;
        const extended=new Map(tests);extended.set(p.key,{...p,truth});
        stack.push({id:truth?node.yes:node.no,tests:extended});
      }
    }
    return out;
  }
  function certificate(tests,state,allowDrift){
    const conditions=[];
    for(const p of [...tests.values()].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)){
      const pulled=substitute([p.root],state)[0],next=predicate(p.kind,pulled);
      const condition={kind:p.kind,terms:p.terms,truth:p.truth};
      if(next.constant!==undefined&&next.constant===p.truth||next.key===p.key){
        conditions.push(Object.freeze(condition));continue;
      }
      const delta=terms(_r12g1_op("sub",pulled,p.root));
      // A one-sided difference is sufficient for half-space invariance.
      if(p.kind==="lt"&&delta.every(t=>t.powers.every((e,i)=>i%2===0||e%2===0)&&
        (p.truth?t.coefficient<0n:t.coefficient>0n))){
        conditions.push(Object.freeze(condition));continue;
      }
      if(!allowDrift)return;
      // Under the block B, prove d(B(s))=d(s) for d=p(B(s))-p(s).
      // Then p(B^k(s))=p(s)+k*d(s), including every path prefix.
      const drift=termExpression(delta,names);
      if(!sameTerms(terms(substitute([drift],state)[0]),delta))return;
      conditions.push(Object.freeze({...condition,drift:freezeTerms(delta)}));
    }
    return Object.freeze(conditions);
  }
  try{
    let frontier=[{state:initial,tests:new Map(),word:[]}];
    for(let period=1;period<=8&&frontier.length&&cycles.length<16;period++){
      const next=[];
      for(const previous of frontier){
        for(const {id,tests} of choices(previous.state,previous.tests)){
          if(++examined>384)throw new CycleBudget();
          const word=[...previous.word,id],state=advance(previous.state,id),
            conditions=certificate(tests,state,period>1);
          if(conditions){
            // A single stable leaf with proved drifts is already handled
            // by the ordinary event operator. Keep finite words for
            // multi-leaf control, not redundant subdivisions.
            if(!stableOnly&&period===1&&nodes[id].kernel&&nodes[id].drifts.every(d=>d!==null&&d.length===0))continue;
            const finite=conditions.some(p=>p.drift!==undefined),
              key=JSON.stringify([word,conditions]);
            if((!stableOnly||!finite)&&!seen.has(key)){
              seen.add(key);
              const roots=state.slice(0,width),operatorKey=period+":"+JSON.stringify(roots.map(r=>freezeTerms(terms(r))));
              if(!operatorIds.has(operatorKey)&&attempts<24){
                attempts++;
                const kernel=period===1?nodes[id].kernel??operatorFor(roots,1n,true):operatorFor(roots,BigInt(period),true);
                if(kernel){
                  if(!residentIds.has(kernel.key)){residentIds.set(kernel.key,cycleKernels.length);cycleKernels.push(kernel);}
                  operatorIds.set(operatorKey,residentIds.get(kernel.key));
                }
                else operatorIds.set(operatorKey,null);
              }
              const kernel=operatorIds.get(operatorKey);
              if(kernel!==undefined&&kernel!==null){
                cycles.push(Object.freeze({period,firstLeaf:word[0],word:Object.freeze(word),conditions,kernel,...(finite?{finite:true}:{})}));
                if(cycles.length>=16)return finish();
                // An indefinitely valid block needs no longer extension.
                // Finite blocks may be followed by another phase.
                if(!finite)continue;
              }
            }
          }
          if(period<8)next.push({state,tests,word});
        }
      }
      frontier=next;
    }
  }catch(error){if(!(error instanceof CycleBudget))throw error;}
  return finish();
}

// A constant-drift observation moves by the same nonzero integer at EVERY source
// transition. Its truth schedule is therefore independent of the other
// state coordinates, even when the observation itself uses state.
// Specialize the existing decision DAG, never a second source evaluator.
// Keep only the resulting operators; leaf indices refer to the original
// decision graph. This certificate is used for symbolic projection.
export function discoverEventPhasePartition(events,context,rootsFor,operatorFor){
  const leaves=events.nodes.filter(n=>Object.hasOwn(n,"kernel")),cuts=[];
  let monotone=false;
  for(let i=0;i<events.guards.length;i++){
    let stride;
    if(leaves.every(n=>{
      const d=n.drifts[i];
      if(!d||d.length!==1||d[0][1].length||d[0][0]==="0")return false;
      if(stride===undefined)stride=d[0][0];
      return stride===d[0][0];
    }))cuts.push(Object.freeze({guard:i,stride}));
  }
  // If uniform clocks do not explain the changing boundary, try a
  // single state observation with capture-only per-leaf increments.
  // The actual captures must establish monotonicity at projection time.
  if(!cuts.length){
    for(let i=0;i<events.guards.length;i++){
      if(events.guards[i].kind!=="lt")continue;
      if(leaves.every(n=>n.drifts[i]&&n.drifts[i].every(t=>t[1].every((v,j)=>j%2||v>context.width)))&&
        leaves.some(n=>n.drifts[i].length)){
        cuts.push(Object.freeze({guard:i}));monotone=true;break;
      }
    }
  }
  // Region specialization is optional proof search. Bound the Cartesian
  // graph construction independently of the regular event optimizer.
  if(!cuts.length||2**cuts.length>8)return;
  const regions=[],shared=new Map();
  for(let mask=0;mask<2**cuts.length;mask++){
    const assignment=new Map(cuts.map((g,i)=>[g.guard,!!(mask&1<<i)])),
      nodes=events.nodes.slice(),memo=new Map(),keys=new Map();
    function restrict(id){
      if(memo.has(id))return memo.get(id);
      const n=events.nodes[id];let result=id;
      if(!Object.hasOwn(n,"kernel")){
        if(assignment.has(n.guard))result=restrict(assignment.get(n.guard)?n.yes:n.no);
        else{
          const yes=restrict(n.yes),no=restrict(n.no),key=n.guard+":"+yes+":"+no;
          if(yes===no)result=yes;
          else if(yes!==n.yes||no!==n.no){
            if(!keys.has(key)){keys.set(key,nodes.length);nodes.push({guard:n.guard,yes,no});}
            result=keys.get(key);
          }
        }
      }
      memo.set(id,result);return result;
    }
    const root=restrict(events.root),n=nodes[root];
    if(Object.hasOwn(n,"kernel")){
      if(!n.kernel)return;
      regions.push(Object.freeze({kernel:n.kernel,leaf:root}));continue;
    }
    // Distinct truth assignments can induce identical reduced roots.
    const graphKey=JSON.stringify([root,nodes.slice(events.nodes.length)]);
    let region=shared.get(graphKey);
    if(!region){
      const control=discoverControlCycles({...events,root,nodes},context,rootsFor,operatorFor,{stableOnly:true});
      if(!control.cycles.length)return;
      region=Object.freeze(control);shared.set(graphKey,region);
    }
    regions.push(region);
  }
  return Object.freeze({cuts:Object.freeze(cuts),regions:Object.freeze(regions),...(monotone?{monotone:true}:{})});
}
