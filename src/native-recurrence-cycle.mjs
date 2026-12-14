// Optional proof discovery for repeated words of an existing decision DAG.
// Transport every path predicate to the initial state. A full block
// either preserves its truth or advances it by a proved invariant drift.
import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {sameTerms,termExpression} from "./native-recurrence.mjs";
class CycleBudget extends Error {}
const lit=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const op=(op,...args)=>({op,type:"int",args});
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const freezeTerms=ts=>Object.freeze(ts.map(t=>Object.freeze([String(t.coefficient),Object.freeze(t.powers.slice())])));

export function discoverControlCycles(events,context,rootsFor,operatorFor){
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
    const d=ts.reduce((v,t)=>gcd(v,t.coefficient),0n),sign=kind==="eq"&&ts[0].coefficient<0n?-1n:1n,
      normalized=ts.map(t=>({...t,coefficient:t.coefficient/d*sign})),data=freezeTerms(normalized);
    return {kind,terms:data,root:termExpression(normalized,names),key:kind+":"+JSON.stringify(data),
      opposite:kind==="lt"?kind+":"+JSON.stringify(normalized.map(t=>[String(-t.coefficient),t.powers])):undefined};
  }
  function advance(state,leaf){
    return shareNativeExpressionRoots(substitute([...rootsFor(leaf),op("add",variable(coordinates[width]),lit(1))],state).map(normalize));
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
      const delta=terms(op("sub",pulled,p.root));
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
            if(period===1&&nodes[id].kernel&&nodes[id].drifts.every(d=>d!==null&&d.length===0))continue;
            const finite=conditions.some(p=>p.drift!==undefined),
              key=JSON.stringify([word,conditions]);
            if(!seen.has(key)){
              seen.add(key);
              const roots=state.slice(0,width),operatorKey=period+":"+JSON.stringify(roots.map(r=>freezeTerms(terms(r))));
              if(!operatorIds.has(operatorKey)&&attempts<24){
                attempts++;
                const kernel=operatorFor(roots,BigInt(period),true);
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
