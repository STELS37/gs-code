// Construct integer product witnesses from general coupled affine inequalities.
// Uses exact symbolic Fourier-Motzkin elimination over Z with unit-pivot
// projection and baseline-preserving back-substitution.
// The ordinary typed isolator owns arithmetic normalization; this module is
// NOT a proof authority. Independent checks of the original GS contracts,
// goals, definedness and collateral behavior remain authoritative.
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots,evaluateNativeGraph} from "./native-expression-graph.mjs";

const MAX_COMPONENT_VARS=16;
const MAX_CONSTRAINTS=192;
const MAX_NEW_PAIRS=128;

function bigAbs(n){return n<0n?-n:n;}
function bigGcd(a,b){
  a=bigAbs(a);b=bigAbs(b);
  while(b!==0n){const t=a%b;a=b;b=t;}
  return a;
}
function floorDiv(a,b){
  // Exact floor(a / b) for BigInt with b > 0n.
  const q=a/b,r=a%b;
  return r<0n?q-1n:q;
}

export function nativeAffineProduct({fields,entries,base,isolate}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const yes=share({op:"literal",type:"bool",value:true});
  const zero=literal(0),one=literal(1);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&b.op==="add"&&integer(b.args[0]))return add(literal(BigInt(a.value)+BigInt(b.args[0].value)),b.args[1]);
    if(integer(a)&&b.op==="add"&&integer(b.args[1]))return add(literal(BigInt(a.value)+BigInt(b.args[1].value)),b.args[0]);
    if(integer(b)&&a.op==="add"&&integer(a.args[0]))return add(literal(BigInt(b.value)+BigInt(a.args[0].value)),a.args[1]);
    if(integer(b)&&a.op==="add"&&integer(a.args[1]))return add(literal(BigInt(b.value)+BigInt(a.args[1].value)),a.args[0]);
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)-BigInt(b.value)):
    b===zero?a:a===zero?neg(b):operation("sub","int",a,b);
  const scale=(value,k)=>{
    if(k===0n)return zero;
    if(k===1n)return value;
    if(k===-1n)return neg(value);
    if(integer(value))return literal(k*BigInt(value.value));
    return operation("mul","int",literal(k),value);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)<=BigInt(b.value)?a:b):
    operation("if","int",operation("lte","bool",a,b),a,b);
  const maximum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)>=BigInt(b.value)?a:b):
    operation("if","int",operation("gte","bool",a,b),a,b);
  const both=(a,b)=>a===yes?b:b===yes?a:operation("and","bool",a,b);
  const conditional=(cond,a,b)=>cond===yes?a:a===b?a:operation("if",a.type,cond,a,b);

  function reduce(values,combine){
    if(!values.length)return;
    let cur=values.slice();
    while(cur.length>1){
      const next=[];
      for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?combine(cur[i],cur[i+1]):cur[i]);
      cur=next;
    }
    return cur[0];
  }
  function isMinIf(e){
    return e.op==="if"&&e.args[0].op==="lte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  function isMaxIf(e){
    return e.op==="if"&&e.args[0].op==="gte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  // Sound structural check: does `expr >= b` hold identically because `b` (or a
  // tighter integer constant) is already a leaf of a max-tree (or -min-tree)?
  function loDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)>=BigInt(b.value))return true;
    if(isMaxIf(expr))return loDominatesBase(expr.args[1],b)||loDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return hiDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function hiDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)<=BigInt(b.value))return true;
    if(isMinIf(expr))return hiDominatesBase(expr.args[1],b)||hiDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return loDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function reduceBounds(values,isMax){
    if(!values.length)return;
    const seen=new Set(),nonConst=[];
    let bestConst=null;
    for(const v of values){
      if(integer(v)){
        const n=BigInt(v.value);
        if(bestConst===null||(isMax?n>bestConst:n<bestConst))bestConst=n;
      }else{
        const h=nativeExpressionObjectHash(v);
        if(!seen.has(h)){seen.add(h);nonConst.push(v);}
      }
    }
    if(bestConst!==null)nonConst.unshift(literal(bestConst));
    return reduce(nonConst,isMax?maximum:minimum);
  }

  const indices=new Map(fields.map((f,i)=>[f.name,i]));
  const parent=fields.map((_,i)=>i);
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[find(coordinates[i])]=find(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=find(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(find(entry.coordinates[0])).entries.push(entry);

  const normalized=new WeakMap();
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];

  const dependencies=expression=>{
    const result=new Set();
    mapNativeExpressionGraph([expression],node=>{
      if(node.op==="var"&&indices.has(node.name))result.add(node.name);
    });
    return result;
  };

  function normalizeConstraint(coeffs,rhs){
    let g=0n;
    for(const c of coeffs)if(c!==0n)g=g===0n?bigAbs(c):bigGcd(g,c);
    if(g===0n)return null;
    if(g>1n&&integer(rhs)){
      const nextCoeffs=coeffs.map(c=>c/g);
      const nextRhs=literal(floorDiv(BigInt(rhs.value),g));
      return {coeffs:nextCoeffs,rhs:nextRhs};
    }
    return {coeffs,rhs:boundary(rhs)};
  }

  function deduplicate(list){
    const byKey=new Map();
    for(const item of list){
      const norm=normalizeConstraint(item.coeffs,item.rhs);
      if(!norm)continue;
      const key=norm.coeffs.join(",");
      const prior=byKey.get(key);
      if(!prior)byKey.set(key,norm);
      else prior.rhs=minimum(prior.rhs,norm.rhs);
    }
    return [...byKey.values()];
  }

  const values=new Map();
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    if(local.length<2||local.length>MAX_COMPONENT_VARS||
      local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract)||
      !rows.some(e=>e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;

    const k=local.length;
    const localIndexByName=new Map(local.map(({field},i)=>[field.name,i]));
    const initial=[];
    let supported=true;

    const flatRows=[];
    for(const row of rows){
      const stack=[row.predicate];
      while(stack.length){
        const p=stack.pop();
        if(p.op==="literal"&&p.value===true)continue;
        if(p.op==="and"){stack.push(p.args[1],p.args[0]);continue;}
        flatRows.push(p);
      }
    }

    for(const predicate of flatRows){
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      if(!["eq","lt","lte","gt","gte"].includes(predicate.op)||
        predicate.args?.length!==2||predicate.args.some(a=>a.type!=="int")){
        supported=false;break;
      }
      const [left,right]=predicate.args;
      let diff;
      if(predicate.op==="lte"||predicate.op==="eq")diff=sub(left,right);
      else if(predicate.op==="lt")diff=add(sub(left,right),one);
      else if(predicate.op==="gte")diff=sub(right,left);
      else diff=add(sub(right,left),one);

      const coeffs=Array(k).fill(0n);
      let rem=diff;
      for(const vName of dependencies(diff)){
        const locIdx=localIndexByName.get(vName);
        if(locIdx===undefined){supported=false;break;}
        let form=isolate({op:"eq",type:"bool",args:[rem,zero]},vName,{affine:true});
        let coeff;
        if(form){
          coeff=form.coefficient;
        }else{
          // A variable may cancel algebraically after equality substitution
          // (e.g. (amount - fee - res) + fee + res == amount). Adding v shifts
          // its slope by +1 so the same exact isolator confirms slope == 0.
          const vNode=share({op:"var",type:"int",name:vName});
          form=isolate({op:"eq",type:"bool",args:[add(rem,vNode),zero]},vName,{affine:true});
          if(!form||form.coefficient!==1n){supported=false;break;}
          coeff=0n;
        }
        if(dependencies(form.expression).has(vName)){supported=false;break;}
        coeffs[locIdx]=coeff;
        rem=neg(form.expression);
      }
      if(!supported)break;
      if(dependencies(rem).size){supported=false;break;}
      const rhs=boundary(neg(rem));
      initial.push({coeffs,rhs});
      if(predicate.op==="eq"){
        initial.push({coeffs:coeffs.map(c=>-c),rhs:boundary(neg(rhs))});
      }
    }
    if(!supported)continue;

    let current=deduplicate(initial);
    if(!current.length||current.length>MAX_CONSTRAINTS)continue;

    // Forward symbolic Fourier-Motzkin elimination with unit-pivot preference
    // and bounded backtracking when non-unit coefficients force an order choice.
    let orderBudget=8;
    function eliminateOrder(activeSet,constraints){
      if(activeSet.size===0)return [];
      const candidates=[];
      for(const v of activeSet){
        const pos=[],negList=[],indep=[];
        let allPosUnit=true,allNegUnit=true,maxCoeff=1n;
        for(const c of constraints){
          const a=c.coeffs[v];
          if(a>0n){pos.push(c);if(a!==1n)allPosUnit=false;if(a>maxCoeff)maxCoeff=a;}
          else if(a<0n){negList.push(c);if(a!==-1n)allNegUnit=false;if(-a>maxCoeff)maxCoeff=-a;}
          else indep.push(c);
        }
        // Require at least one unit side so elimination is exact over Z
        // and back-substitution needs no division operator.
        if(!allPosUnit&&!allNegUnit)continue;
        const pairs=pos.length*negList.length;
        if(pairs>MAX_NEW_PAIRS)continue;
        const tier=(allPosUnit&&allNegUnit)?0:1;
        const score=pairs-(pos.length+negList.length);
        const coeffRank=maxCoeff>1000000n?1000000:Number(maxCoeff);
        candidates.push({v,tier,coeffRank,score,pos,negList,indep,allPosUnit,allNegUnit});
      }
      if(!candidates.length)return null;
      candidates.sort((a,b)=>a.tier-b.tier||a.coeffRank-b.coeffRank||a.score-b.score||a.v-b.v);
      const tryCount=candidates[0].tier===0?1:Math.min(candidates.length,3);
      for(let i=0;i<tryCount;i++){
        if(i>0){
          if(orderBudget<=0)break;
          orderBudget--;
        }
        const {v,pos,negList,indep,allPosUnit,allNegUnit}=candidates[i];
        const next=indep.slice();
        for(const lo of negList){
          const p=-lo.coeffs[v];
          for(const hi of pos){
            const q=hi.coeffs[v];
            const newCoeffs=Array(k).fill(0n);
            for(let j=0;j<k;j++){
              if(j===v)continue;
              newCoeffs[j]=p*hi.coeffs[j]+q*lo.coeffs[j];
            }
            const newRhs=boundary(add(scale(hi.rhs,p),scale(lo.rhs,q)));
            next.push({coeffs:newCoeffs,rhs:newRhs});
          }
        }
        const reduced=deduplicate(next);
        if(reduced.length>MAX_CONSTRAINTS)continue;
        const restActive=new Set(activeSet);
        restActive.delete(v);
        const tail=eliminateOrder(restActive,reduced);
        if(tail!==null)return [{varIdx:v,pos,negList,allPosUnit,allNegUnit},...tail];
      }
      return null;
    }

    const steps=eliminateOrder(new Set(Array.from({length:k},(_,i)=>i)),current);
    if(!steps)continue;

    // Back-substitution in reverse elimination order, preserving baseline
    // wherever it already satisfies all bounds for the current coordinate.
    const solved=Array(k).fill(null);
    for(let s=steps.length-1;s>=0;s--){
      const {varIdx,pos,negList,allPosUnit,allNegUnit}=steps[s];
      const b=boundary(base(local[varIdx].index));

      const evalLinearOther=c=>{
        let acc=zero;
        for(let j=0;j<k;j++){
          if(j===varIdx||c.coeffs[j]===0n)continue;
          acc=add(acc,scale(solved[j],c.coeffs[j]));
        }
        return acc;
      };

      // Lower bounds: (-a) * v >= sum_other - rhs, with p = -a > 0.
      const lowers=negList.map(c=>({
        p:-c.coeffs[varIdx],
        expr:boundary(sub(evalLinearOther(c),c.rhs))
      }));
      // Upper bounds: a * v <= rhs - sum_other, with q = a > 0.
      const uppers=pos.map(c=>({
        q:c.coeffs[varIdx],
        expr:boundary(sub(c.rhs,evalLinearOther(c)))
      }));

      const loHasBase=lowers.some(x=>x.p===1n&&loDominatesBase(x.expr,b));
      const hiHasBase=uppers.some(x=>x.q===1n&&hiDominatesBase(x.expr,b));

      let chosen;
      if(allPosUnit&&allNegUnit){
        const lo=lowers.length?reduceBounds(lowers.map(x=>x.expr),true):undefined;
        const hi=uppers.length?reduceBounds(uppers.map(x=>x.expr),false):undefined;
        if(loHasBase&&lo){
          // Baseline is already a lower bound, so lo >= b; on every feasible
          // point lo <= hi, making lo both exact and baseline-preserving without
          // nesting the upper-bound min tree.
          chosen=lo;
        }else if(hiHasBase&&hi){
          chosen=hi;
        }else{
          let v=hi?reduceBounds([b,hi],false):b;
          if(lo)v=reduceBounds([lo,v],true);
          chosen=v;
        }
      }else if(allNegUnit){
        // All lower bounds have p = 1; upper bounds may have q > 1.
        // If lowers exist, max(lowers) is guaranteed by exact FM projection
        // to satisfy every q_j * lo <= U_j. If no lowers exist, min(0, U_j)
        // is guaranteed <= floor(U_j / q_j) for all q_j >= 1.
        const fallback=lowers.length?
          reduceBounds(lowers.map(x=>x.expr),true):
          reduceBounds(uppers.map(x=>x.q===1n?x.expr:minimum(zero,x.expr)),false);
        if(loHasBase&&lowers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {expr} of lowers)ok=both(ok,operation("gte","bool",b,expr));
          for(const {q,expr} of uppers)ok=both(ok,operation("lte","bool",scale(b,q),expr));
          chosen=conditional(ok,b,fallback);
        }
      }else{
        // Symmetric: all upper bounds have q = 1; lower bounds may have p > 1.
        const fallback=uppers.length?
          reduceBounds(uppers.map(x=>x.expr),false):
          reduceBounds(lowers.map(x=>x.p===1n?x.expr:maximum(zero,x.expr)),true);
        if(hiHasBase&&uppers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {p,expr} of lowers)ok=both(ok,operation("gte","bool",scale(b,p),expr));
          for(const {expr} of uppers)ok=both(ok,operation("lte","bool",b,expr));
          chosen=conditional(ok,b,fallback);
        }
      }
      solved[varIdx]=boundary(chosen);
    }

    for(let i=0;i<k;i++)values.set(local[i].field.name,solved[i]);
  }

  if(values.size)return values;
}
