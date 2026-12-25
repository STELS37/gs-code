import { requireNumericTheory } from "./native-values.mjs";
import { createPolynomialKernel } from "./native-polynomial.mjs";
import { quadraticIntegerInterval } from "./native-quadratic.mjs";
import { linearBranches, compactLinearTrace, linearRefutationSchema, checkLinearBranchRefutation } from "./native-linear-certificate.mjs";
import { nativeFunctions as scalarKernel } from "../scripts/legacy-archive/generated/native-linear.mjs";

// Independent exact arithmetic kernel for the linear integer/boolean fragment.
// Projection only derives necessary integer inequalities. A contradiction is
// a sound UNSAT result; SAT requires a reconstructed and checked integer model.
// Unsupported nonlinear expressions, resource exhaustion and incomplete integer
// reconstruction return UNKNOWN, never a claimed proof.
export class LinearUndecided extends Error {}
const undecided=message=>{throw new LinearUndecided(message);};
const {integer_abs:abs,linear_combination:combineScalar,choose_interval_value:chooseInterval}=scalarKernel;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a;}
function floor(a,b){
  if(b<=0n)throw new Error("Expected positive divisor");
  const q=a/b;return a<0n&&a%b!==0n?q-1n:q;
}
const ceil=(a,b)=>-floor(-a,b);
export function createLinearAlgebra(parameters,{timeoutMs=2000,maxWork=250000,certificates=false}={}){
  for(const p of parameters)requireNumericTheory(p.type);
  const deadline=performance.now()+timeoutMs;
  let work=0,serial=0;
  const tick=(cost=1)=>{
    work+=cost;
    if(work>maxWork||performance.now()>deadline)undecided("Native linear resource budget exhausted");
  };
  const ints=parameters.filter(p=>p.type==="int").map(p=>p.name),indices=new Map(ints.map((name,i)=>[name,i]));
  const zero=()=>Array(ints.length).fill(0n);
  const node=(kind,fields={})=>({kind,id:++serial,...fields});
  const yes=node("bool",{value:true}),no=node("bool",{value:false});
  const bool=v=>v?yes:no;
  // Canonical affine values give equivalent atoms one identity inside an
  // obligation. Formula DAG nodes and their coefficient arrays are immutable.
  const affines=new Map();
  const affine=(coeff,constant)=>{
    const key=coeff.join(",")+";"+constant;
    if(affines.has(key))return affines.get(key);
    const value=node("affine",{coeff,constant});
    affines.set(key,value);return value;
  };
  const polynomial=createPolynomialKernel({width:ints.length,tick,affine,node});
  const constant=(type,value)=>{requireNumericTheory(type);return type==="bool"?bool(value):affine(zero(),BigInt(value));};
  const variables=new Map();
  function variable(type,name){
    requireNumericTheory(type);
    if(variables.has(name))return variables.get(name);
    let result;
    if(type==="bool")result=node("boolean-variable",{name});
    else{
      if(!indices.has(name))throw new Error("Unknown integer variable "+name);
      const coeff=zero();coeff[indices.get(name)]=1n;result=affine(coeff,0n);
    }
    variables.set(name,result);return result;
  }
  const negations=new Map(),junctions=new Map();
  function not(a){
    tick();
    if(a.kind==="bool")return bool(!a.value);
    if(a.kind==="not")return a.arg;
    if(!negations.has(a))negations.set(a,node("not",{arg:a}));
    return negations.get(a);
  }
  function junction(kind,items){
    const neutral=kind==="and",out=[],seen=new Map(),pending=items.slice();
    while(pending.length){
      tick();
      const item=pending.pop();
      if(item.kind==="bool"){
        if(item.value!==neutral)return item;
        continue;
      }
      if(item.kind===kind){
        for(const arg of item.args)pending.push(arg);
        continue;
      }
      const atom=item.kind==="not"?item.arg:item,positive=item.kind!=="not";
      if(seen.has(atom)){
        if(seen.get(atom)!==positive)return bool(!neutral);
        continue;
      }
      seen.set(atom,positive);out.push(item);
    }
    if(!out.length)return bool(neutral);
    if(out.length===1)return out[0];
    // Commutative canonicalization is local to the algebra. Both the proof
    // producer and checker reconstruct the same ordered Boolean DAG.
    out.sort((a,b)=>a.id-b.id);
    const key=kind+":"+out.map(x=>x.id).join(",");
    if(!junctions.has(key))junctions.set(key,node(kind,{args:out}));
    return junctions.get(key);
  }
  const and=(...xs)=>junction("and",xs),or=(...xs)=>junction("or",xs);
  function select(c,a,b){
    tick();
    if(c.kind==="bool")return c.value?a:b;
    if(a===b)return a;
    if(a.kind==="affine"||a.kind==="polynomial"||a.kind==="choice")return node("choice",{condition:c,yes:a,no:b});
    return or(and(c,a),and(not(c),b));
  }
  let arithmeticCache=new Map(),contextBounds;
  const inequalities=new Map();
  // A contextual bound is a necessary consequence of a conjunct of
  // the actual premise. Normalize proportional affine rows in the
  // integer domain, including the floor required by strict inequalities.
  function coefficientKey(coeff){
    let divisor=0n;
    for(const c of coeff){tick();divisor=gcd(divisor,c);}
    if(!divisor)return;
    const row=coeff.map(c=>c/divisor);
    return {divisor,key:row.join(","),opposite:row.map(c=>-c).join(",")};
  }
  function under(premise,run){
    const upper=new Map(),pending=[premise],seen=new Set();
    while(pending.length){
      const f=pending.pop();if(seen.has(f))continue;seen.add(f);tick();
      if(f.kind==="and"){pending.push(...f.args);continue;}
      let a,negated=false;
      if(f.kind==="le")a=f.expr;
      else if(f.kind==="not"&&f.arg.kind==="le"){a=f.arg.expr;negated=true;}
      else continue;
      const row=coefficientKey(a.coeff);
      if(!row)continue;
      const key=negated?row.opposite:row.key,
        bound=floor(negated?a.constant-1n:-a.constant,row.divisor);
      const previous=upper.get(key);
      if(previous===undefined||bound<previous)upper.set(key,bound);
    }
    const oldCache=arithmeticCache,oldBounds=contextBounds,memo=new WeakMap();
    const affineBounds=v=>{
      const row=coefficientKey(v.coeff);if(!row)return {lower:v.constant,upper:v.constant};
      const hi=upper.get(row.key),lo=upper.get(row.opposite);
      return {...(lo===undefined?{}:{lower:v.constant-row.divisor*lo}),
        ...(hi===undefined?{}:{upper:v.constant+row.divisor*hi})};
    };
    // The same lowering and independent certificate checker reconstruct
    // this domain-local derivation. No solver search or trusted assertion.
    arithmeticCache=new Map();contextBounds=v=>polynomial.boundsUnder(v,affineBounds,memo);
    try{return run();}finally{arithmeticCache=oldCache;contextBounds=oldBounds;}
  }
  function le(x){
    if(x.kind==="affine"){
      if(x.coeff.every(v=>v===0n))return bool(x.constant<=0n);
      if(!inequalities.has(x))inequalities.set(x,node("le",{expr:x}));
      return inequalities.get(x);
    }
    const decide=({lower,upper})=>{
      if(upper!==undefined&&upper<=0n)return yes;
      if(lower!==undefined&&lower>0n)return no;
    };
    const known=decide(polynomial.bounds(x));
    if(known)return known;

    if(contextBounds){const conditional=decide(contextBounds(x));if(conditional)return conditional;}
    const normalized=polynomial.normalForm(x);
    if(normalized.kind==="affine")return le(normalized);
    const cheap=decide(polynomial.bounds(normalized));
    if(cheap)return cheap;
    const interval=quadraticIntegerInterval(normalized.terms,tick);
    if(interval){
      if(interval.empty)return bool(interval.negated);
      const lower=zero(),upper=zero();
      lower[interval.index]=-1n;upper[interval.index]=1n;
      const inside=and(le(affine(lower,interval.lower)),le(affine(upper,-interval.upper)));
      return interval.negated?not(inside):inside;
    }
    const result=decide(polynomial.refineBounds(normalized));
    if(result)return result;
    undecided("Nonlinear polynomial inequality requires further reasoning");
  }
  const integerValue=x=>x.kind==="affine"||x.kind==="polynomial";
  function binary(op,a,b){
    tick();
    const key=op+":"+a.id+":"+b.id;
    if(arithmeticCache.has(key))return arithmeticCache.get(key);
    let result;
    if(a.kind==="choice")result=select(a.condition,binary(op,a.yes,b),binary(op,a.no,b));
    else if(b.kind==="choice")result=select(b.condition,binary(op,a,b.yes),binary(op,a,b.no));
    else if(a.kind==="affine"&&b.kind==="affine"){
      const combine=(x,y)=>affine(a.coeff.map((v,i)=>combineScalar(x,y,v,b.coeff[i])),combineScalar(x,y,a.constant,b.constant));
      switch(op){
        case "add":result=combine(1n,1n);break;
        case "sub":result=combine(1n,-1n);break;
        case "mul":
          if(a.coeff.every(v=>v===0n))result=combine(0n,a.constant);
          else if(b.coeff.every(v=>v===0n))result=combine(b.constant,0n);
          else result=polynomial.arithmetic("mul",a,b);
          break;
        case "lte":result=le(combine(1n,-1n));break;
        case "gte":result=le(combine(-1n,1n));break;
        case "lt":{const x=combine(1n,-1n);result=le(affine(x.coeff,x.constant+1n));break;}
        case "gt":{const x=combine(-1n,1n);result=le(affine(x.coeff,x.constant+1n));break;}
        case "eq":result=and(le(combine(1n,-1n)),le(combine(-1n,1n)));break;
        case "ne":result=not(binary("eq",a,b));break;
        case "int_div":
        case "int_rem":{
          const ac=a.coeff.every(v=>v===0n),bc=b.coeff.every(v=>v===0n);
          if(bc&&b.constant===0n){result=constant("int",0n);break;}
          if(bc&&b.constant===1n){result=op==="int_div"?a:constant("int",0n);break;}
          if(ac&&bc){result=constant("int",op==="int_div"?a.constant/b.constant:a.constant%b.constant);break;}
          undecided("Integer division/remainder requires nonlinear reasoning");
        }
        default:throw new Error("Unknown linear operator "+op);
      }
    }else if(integerValue(a)&&integerValue(b)){
      const diff=()=>polynomial.arithmetic("sub",a,b),reverse=()=>polynomial.arithmetic("sub",b,a);
      const one=constant("int",1n);
      switch(op){
        case "add":case "sub":case "mul":result=polynomial.arithmetic(op,a,b);break;
        case "lte":result=le(diff());break;
        case "gte":result=le(reverse());break;
        case "lt":result=le(polynomial.arithmetic("add",diff(),one));break;
        case "gt":result=le(polynomial.arithmetic("add",reverse(),one));break;
        case "eq":{
          const d=diff(),{lower,upper}=polynomial.bounds(d);
          if(lower!==undefined&&lower>0n||upper!==undefined&&upper<0n)result=no;
          else if(lower===0n&&upper===0n)result=yes;
          else{
            const normalized=polynomial.normalForm(d);
            if(normalized.kind==="affine")result=binary("eq",normalized,constant("int",0n));
            else{
              const {lower,upper}=polynomial.bounds(normalized);
              if(lower!==undefined&&lower>0n||upper!==undefined&&upper<0n)result=no;
              else result=and(le(d),le(reverse()));
            }
          }
          break;
        }
        case "ne":result=not(binary("eq",a,b));break;
        case "int_div":
        case "int_rem":undecided("Integer division/remainder requires nonlinear reasoning");
        default:throw new Error("Unknown polynomial operator "+op);
      }
    }else if(op==="eq"||op==="ne"){
      const eq=a===b?yes:or(and(a,b),and(not(a),not(b)));
      result=op==="eq"?eq:not(eq);
    }else throw new Error("Invalid linear operand types");
    arithmeticCache.set(key,result);return result;
  }
  const unary=(op,a)=>op==="not"?not(a):binary("mul",constant("int",-1n),a);
  function simplify(rows,onContradiction){
    const best=new Map();
    for(const row of rows){
      tick(row.a.length+1);
      let divisor=0n;
      for(const v of row.a)divisor=gcd(divisor,v);
      if(divisor===0n){if(row.b<0n){onContradiction(row);return null;}continue;}
      const a=divisor===1n?row.a:row.a.map(v=>v/divisor);
      const b=floor(row.b,divisor),key=a.join(",");
      const old=best.get(key);
      if(!old||b<old.b){
        const entry={a,b,...(certificates?{
          trace:divisor===1n?row.trace:{kind:"divide",parents:[row.trace]}
        }:{})};
        best.set(key,entry);
        const negKey=a.map(v=>-v).join(",");
        const opp=best.get(negKey);
        if(opp&&b+opp.b<0n){
          let pivot=0;
          while(pivot<a.length&&a[pivot]===0n)pivot++;
          const posRow=a[pivot]>0n?entry:opp;
          const negRow=a[pivot]>0n?opp:entry;
          onContradiction({
            a:a.map(()=>0n),
            b:b+opp.b,
            ...(certificates?{trace:{kind:"eliminate",parents:[posRow.trace,negRow.trace],pivot}}:{})
          });
          return null;
        }
      }
    }
    return [...best.values()];
  }
  function feasible(input){
    let refutation;
    const prepared=certificates?input.map((row,i)=>({...row,trace:i})):input;
    const onContradiction=row=>{
      if(certificates)refutation=compactLinearTrace(row.trace,input.length,tick);
    };
    const contradiction=()=>({status:"unsat",...(certificates?{refutation}:{})});
    function checkedValues(values){
      for(const row of input){
        tick(row.a.length+1);
        if(row.a.reduce((s,v,i)=>s+v*values[i],0n)>row.b)return {status:"unknown",reason:"Integer model reconstruction failed"};
      }
      return {status:"sat",values:new Map(ints.map((name,i)=>[name,values[i]]))};
    }
    let rows=simplify(prepared,onContradiction);
    if(rows===null)return contradiction();
    const graph=solveDifferenceRows(rows,ints.length,tick,{certificates});
    if(graph?.status==="unsat"){onContradiction(graph.contradiction);return contradiction();}
    if(graph?.status==="sat")return checkedValues(graph.values);
    const history=[],remaining=new Set(ints.map((_,i)=>i));
    // Exact unit-equality Gaussian elimination: when two rows form `a·x == b` with
    // |a[k]| == 1, substituting x_k eliminates it in O(|rows|) instead of O(p*n)
    // Fourier-Motzkin blowup while preserving exact integer feasibility and certificates.
    let checkEqualities=true,eliminatedAnyEq=false;
    while(remaining.size){
      tick(rows.length+remaining.size);
      if(checkEqualities){
        let eqPos=null,eqNeg=null,eqPivot=-1,eqNnz=Infinity;
        const byNegKey=new Map();
        for(const row of rows){
          tick();
          const negKey=row.a.map(v=>-v).join(",");
          const mate=byNegKey.get(negKey);
          if(mate&&mate.b+row.b===0n){
            let nnz=0,pivot=-1;
            for(const idx of remaining){
              if(row.a[idx]!==0n){
                nnz++;
                if(pivot===-1&&(row.a[idx]===1n||row.a[idx]===-1n))pivot=idx;
              }
            }
            if(pivot!==-1&&nnz<eqNnz){
              eqNnz=nnz;eqPivot=pivot;
              if(row.a[pivot]===1n){eqPos=row;eqNeg=mate;}else{eqPos=mate;eqNeg=row;}
              if(nnz<=2)break;
            }
          }
          byNegKey.set(row.a.join(","),row);
        }
        if(eqPivot!==-1){
          eliminatedAnyEq=true;
          remaining.delete(eqPivot);
          history.push({index:eqPivot,rows:[eqPos,eqNeg]});
          const next=[];
          for(const row of rows){
            if(row===eqPos||row===eqNeg)continue;
            const c=row.a[eqPivot];
            if(c===0n){next.push(row);continue;}
            tick(row.a.length+1);
            const p=c>0n?row:eqPos,n=c>0n?eqNeg:row;
            const x=-n.a[eqPivot],y=p.a[eqPivot];
            next.push({a:p.a.map((v,i)=>combineScalar(x,y,v,n.a[i])),b:combineScalar(x,y,p.b,n.b),
              ...(certificates?{trace:{kind:"eliminate",parents:[p.trace,n.trace],pivot:eqPivot}}:{})});
          }
          rows=simplify(next,onContradiction);
          if(rows===null)return contradiction();
          continue;
        }
        checkEqualities=false;
        if(eliminatedAnyEq){
          const postEqGraph=solveDifferenceRows(rows,ints.length,tick,{certificates});
          if(postEqGraph?.status==="unsat"){onContradiction(postEqGraph.contradiction);return contradiction();}
        }
      }
      let chosen=-1,score=Infinity;
      for(const i of remaining){
        let p=0,n=0;
        for(const row of rows){tick();if(row.a[i]>0n)p++;else if(row.a[i]<0n)n++;}
        const cost=p*n;
        if(cost<score){chosen=i;score=cost;}
        if(cost===0)break;
      }
      remaining.delete(chosen);
      const pos=[],neg=[],rest=[];
      for(const row of rows)(row.a[chosen]>0n?pos:row.a[chosen]<0n?neg:rest).push(row);
      history.push({index:chosen,rows:[...pos,...neg]});
      if(pos.length===0||neg.length===0){
        rows=rest;
        continue;
      }
      for(const p of pos)for(const n of neg){
        tick(p.a.length+1);
        const x=-n.a[chosen],y=p.a[chosen];
        rest.push({a:p.a.map((v,i)=>combineScalar(x,y,v,n.a[i])),b:combineScalar(x,y,p.b,n.b),
          ...(certificates?{trace:{kind:"eliminate",parents:[p.trace,n.trace],pivot:chosen}}:{})});
      }
      rows=simplify(rest,onContradiction);
      if(rows===null)return contradiction();
    }
    const values=zero();
    // Back substitution is exact over integer bounds. Projection is incomplete
    // for general integer feasibility; a failed reconstruction is UNKNOWN.
    for(let i=history.length-1;i>=0;i--){
      const {index,rows}=history[i];let lower=null,upper=null;
      for(const row of rows){
        tick(row.a.length+1);
        const a=row.a[index],b=row.b-row.a.reduce((sum,v,j)=>j===index?sum:sum+v*values[j],0n);
        if(a>0n){const limit=floor(b,a);if(upper===null||limit<upper)upper=limit;}
        else{const limit=ceil(-b,-a);if(lower===null||limit>lower)lower=limit;}
      }
      if(lower!==null&&upper!==null&&lower>upper)return {status:"unknown",reason:"Integer reconstruction incomplete"};
      values[index]=chooseInterval(lower!==null,lower??0n,upper!==null,upper??0n);
    }
    return checkedValues(values);
  }
  function solve(formula,{branchCandidates}={}){
    const branches=[],reusedProofs=[];let incomplete=false,reusedBranches=0,searchedBranches=0,branchChecks=0;
    // This budget covers checking speculative external derivations, not
    // native solver search. Every accepted candidate proves the actual
    // current branch. A rejected candidate never closes a branch.
    let reuseBudget=120000;
    const reuseDeadline=branchCandidates?Math.min(deadline,performance.now()+100):0;
    const stats=()=>branchCandidates?{reusedBranches,searchedBranches,branchChecks,reusedProofs}:{};
    for(const branch of linearBranches(formula,tick)){
      let transferred;
      if(branchCandidates&&reuseBudget>0&&performance.now()<reuseDeadline){
        for(const proof of branchCandidates(branch.rows)){
          const remaining=reuseDeadline-performance.now();
          if(reuseBudget<=0||remaining<=0)break;
          branchChecks++;
          const checked=checkLinearBranchRefutation(branch.rows,parameters,proof,
            {maxWork:reuseBudget,timeoutMs:remaining});
          reuseBudget-=Math.max(1,checked.work);
          if(checked.status==="verified"){transferred=proof;break;}
        }
      }
      if(transferred){reusedBranches++;reusedProofs.push(transferred);if(certificates)branches.push(transferred);continue;}
      searchedBranches++;
      const result=feasible(branch.rows);
      if(result.status==="sat"){
        for(const p of parameters)if(p.type==="bool")result.values.set(p.name,branch.booleans.get(p.name)??false);
        return branchCandidates?{...result,...stats()}:result;
      }
      if(result.status==="unknown")incomplete=true;
      else if(certificates)branches.push(result.refutation);
    }
    return incomplete?{status:"unknown",reason:"Integer feasibility incomplete",...stats()}:
      {status:"unsat",...(certificates?{certificate:{schema:linearRefutationSchema,branches}}:{}),...stats()};
  }
  function exactDivide(value,divisor){
    if(value.kind==="choice")return select(value.condition,exactDivide(value.yes,divisor),exactDivide(value.no,divisor));
    const result=polynomial.exactDivide(value,divisor);
    if(result===undefined)undecided("Integer quotient needs further reasoning");
    return result;
  }
  return {constant,variable,and,or,not,implies:(a,b)=>or(not(a),b),select,binary,unary,exactDivide,identity:a=>a.id,under,solve};
}

// --- merged from src/native-difference.mjs (R9) ---
// Exact graph fragment of integer affine constraints. An edge u -> v
// means x_v - x_u <= weight. The distinguished origin has value zero.
// Bellman-Ford produces either integral potentials or a negative cycle.
// A cycle is translated to the existing elimination certificate rules.
export function solveDifferenceRows(rows,width,tick,{certificates=false}={}){
  const origin=width,vertices=width+1,edges=[];
  for(const row of rows){
    let from=origin,to=origin,positive=false,negative=false;
    tick(row.a.length+1);
    for(let i=0;i<row.a.length;i++){
      const c=row.a[i];
      if(c===0n)continue;
      if(c===1n&&!positive){to=i;positive=true;}
      else if(c===-1n&&!negative){from=i;negative=true;}
      else return undefined; // Let the general affine kernel handle it.
    }
    if(!positive&&!negative){
      if(row.b<0n)return {status:"unsat",contradiction:row};
      continue;
    }
    edges.push({from,to,weight:row.b,row});
  }
  const distance=Array(vertices).fill(0n),predecessor=Array(vertices);
  const charge=v=>tick(1+Math.ceil((v<0n?-v:v).toString(2).length/64));
  let last=-1;
  for(let pass=0;pass<vertices;pass++){
    last=-1;
    for(const edge of edges){
      charge(distance[edge.from]);charge(edge.weight);
      const candidate=distance[edge.from]+edge.weight;
      if(candidate<distance[edge.to]){
        distance[edge.to]=candidate;predecessor[edge.to]=edge;last=edge.to;
      }
    }
    if(last<0){
      const zero=distance[origin];
      return {status:"sat",values:distance.slice(0,width).map(v=>v-zero)};
    }
  }
  // The last relaxed vertex is downstream of a negative cycle. Walk
  // predecessor links into it, then recover only the simple cycle.
  let current=last;
  for(let i=0;i<vertices;i++){
    tick();const e=predecessor[current];
    if(!e)return undefined;
    current=e.from;
  }
  const start=current,cycle=[];
  do{
    tick();const e=predecessor[current];
    if(!e||cycle.length>=vertices)return undefined;
    cycle.push(e);current=e.from;
  }while(current!==start);
  cycle.reverse();
  // Rotate a cycle through the distinguished origin so that every
  // intermediate cancellation is an actual variable in the obligation.
  const rotation=cycle.findIndex(e=>e.from===origin);
  if(rotation>0)cycle.push(...cycle.splice(0,rotation));
  let total=0n;
  for(const edge of cycle){charge(total);charge(edge.weight);total+=edge.weight;}
  if(total>=0n)return undefined;
  let trace=cycle[0].row.trace;
  if(certificates){
    for(let i=1;i<cycle.length;i++){
      const pivot=cycle[i].from;
      if(pivot===origin)return undefined;
      trace={kind:"eliminate",parents:[trace,cycle[i].row.trace],pivot};
    }
  }
  return {status:"unsat",contradiction:{a:Array(width).fill(0n),b:total,...(certificates?{trace}:{})}};
}
