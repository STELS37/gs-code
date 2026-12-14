// Independently certified integer-ring rewrite patterns for the native
// arithmetic planner. A source experiment may prove equality only on its
// own contracts; the abstract rule must instead hold for all bindings.
import {hashObject} from "./snapshot.mjs";
import {createNativeIntegerBasis,isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,
  shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

const schema="gs-code/native-ring-rewrite-v1",certified=new WeakSet(),sets=new WeakMap();
class Exhausted extends Error {}
const commutative=op=>op==="add"||op==="mul";
const operation=op=>op==="add"||op==="sub"||op==="mul"||op==="neg";
const key=node=>node.op+":"+(node.args?.length??0);

// Parameter positions identify source bindings, but placeholder numbering
// follows the left-hand pattern, independently of names and unused inputs.
export function certifyNativeRewrite(before,after){
  if(before.resultType!=="int"||after.resultType!=="int"||
     before.parameters.length!==after.parameters.length||
     before.parameters.some((p,i)=>p.type!==after.parameters[i].type)||
     !operation(before.body.op)||!isNativeArithmeticRegion(before.body)||
     !isNativeArithmeticRegion(after.body))return;
  const slots=new Map(before.parameters.map((p,i)=>[p.name,i])),
    other=new Map(after.parameters.map((p,i)=>[p.name,i])),roles=new Map();
  let valid=true,work=0;
  const tick=(n=1)=>{if((work+=n)>20000)throw new Exhausted();};
  function normalize(root,bindings,declare){
    return mapNativeExpressionGraph([root],(e,args)=>{
      tick();
      if(e.op==="var"){
        const position=bindings.get(e.name);
        if(position===undefined){valid=false;return e;}
        if(!roles.has(position)){
          if(!declare){valid=false;return e;}
          roles.set(position,"$"+roles.size);
        }
        return {...e,name:roles.get(position)};
      }
      return args===undefined?e:{...e,args};
    })[0];
  }
  try{
    const [lhs,rhs]=shareNativeExpressionRoots([normalize(before.body,slots,true),normalize(after.body,other,false)]);
    if(!valid||nativeExpressionObjectHash(lhs)===nativeExpressionObjectHash(rhs))return;
    const names=[...roles.values()],basis=createNativeIntegerBasis(names,tick);
    const normal=basis.normalForm(lhs);
    if(basis.normalForm(rhs)!==normal)return;
    const graph=encodeNativeExpressionGraph([lhs,rhs]);
    const rule=Object.freeze({id:hashObject([schema,graph]),lhs,rhs,
      proof:hashObject([schema,names.length,basis.terms(normal).map(t=>[t.powers,t.coefficient.toString()])])});
    certified.add(rule);return rule;
  }catch(error){if(!(error instanceof Exhausted||error instanceof RangeError))throw error;}
}
// The set pins the exact accepted laws and source receipts for one
// compilation. Only locally certified rule objects enter the index.
export function createNativeRewriteSet(entries){
  const unique=new Map();
  for(const {rule,experiment,evidence} of entries){
    if(!certified.has(rule))throw new Error("Uncertified native rewrite");
    const origin=Object.freeze({experiment,evidence});
    const known=unique.get(rule.id);
    if(known){
      if(!known.origins.some(o=>o.experiment===experiment&&o.evidence===evidence))known.origins.push(origin);
    }else unique.set(rule.id,{rule,origins:[origin]});
  }
  const index=new Map(),descriptions=[];
  for(const {rule,origins} of [...unique.values()].sort((a,b)=>a.rule.id.localeCompare(b.rule.id))){
    origins.sort((a,b)=>String(a.experiment).localeCompare(String(b.experiment))||String(a.evidence).localeCompare(String(b.evidence)));
    const info=Object.freeze({rule:rule.id,proof:rule.proof,origins:Object.freeze(origins)});
    const entry=Object.freeze({rule,info}),bucket=key(rule.lhs);
    if(!index.has(bucket))index.set(bucket,[]);
    index.get(bucket).push(entry);descriptions.push(info);
  }
  if(!descriptions.length)return undefined;
  const result=Object.freeze({schema,identity:hashObject([schema,descriptions]),count:descriptions.length,
    rules:Object.freeze(descriptions)});
  for(const bucket of index.values())Object.freeze(bucket);
  sets.set(result,index);return result;
}
export const nativeRewriteIdentity=set=>sets.has(set)?set.identity:undefined;
export const nativeRewritesFor=(set,node)=>sets.get(set)?.get(key(node))??[];
// The planner's nodes are already structurally interned. Matching a
// repeated hole therefore uses object identity, not a tree expansion.
// Match both orders of commutative nodes, with the planner's work budget
// charging the actual branch copies and compared DAG pairs.
export function* matchNativeRewrite(rule,target,tick){
  if(!certified.has(rule))return;
  const branches=[{pending:[[rule.lhs,target]],matched:new Map(),bindings:new Map()}];
  while(branches.length){
    const {pending,matched,bindings}=branches.pop();
    let valid=true;
    while(pending.length){
      tick();
      const [pattern,node]=pending.pop();
      if(matched.has(pattern)){if(matched.get(pattern)!==node){valid=false;break;}continue;}
      matched.set(pattern,node);
      if(pattern.op==="var"){bindings.set(pattern.name,node);continue;}
      if(pattern.op!==node.op){valid=false;break;}
      if(pattern.op==="literal"){
        if(BigInt(pattern.value)!==BigInt(node.value)){valid=false;break;}
        continue;
      }
      if(pattern.args.length!==node.args?.length){valid=false;break;}
      if(commutative(pattern.op)&&pattern.args[0]!==pattern.args[1]&&node.args[0]!==node.args[1]){
        tick(pending.length+matched.size+bindings.size+1);
        branches.push({pending:[...pending,[pattern.args[1],node.args[0]],[pattern.args[0],node.args[1]]],
          matched:new Map(matched),bindings:new Map(bindings)});
      }
      for(let i=pattern.args.length-1;i>=0;i--)pending.push([pattern.args[i],node.args[i]]);
    }
    if(valid)yield bindings;
  }
}
