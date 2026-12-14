// Shared target-neutral extraction candidates. Target schedulers consume the
// same immutable semantic roots and construct private, word-specific DAGs.
import {planNativeArithmetic} from "./native-arithmetic-opt.mjs";
export function makeMachineGraph(root,width){
  const intern=new Map(),seen=new Map();let id=0;
  const mask=(1n<<BigInt(width))-1n;
  function visit(e){
    if(seen.has(e))return seen.get(e);
    const args=(e.args??[]).map(visit),value=e.op==="literal"?BigInt(e.value)&mask:undefined;
    const key=e.op==="literal"?"i:"+value:e.op==="var"?"v:"+e.name:e.op+":"+args.map(a=>a.id).join(",");
    let n=intern.get(key);
    if(!n){n={id:++id,op:e.op,args,value,name:e.name};intern.set(key,n);}
    seen.set(e,n);return n;
  }
  return visit(root);
}
export function machineCandidateRoots(fn,optimize,rewrites){
  const roots=[{root:fn.body,method:"canonical"}];
  if(!optimize)return roots;
  const plan=planNativeArithmetic(fn.body);
  if(plan)roots.push({root:plan.root,method:plan.method});
  if(rewrites){
    const learned=planNativeArithmetic(fn.body,rewrites);
    if(learned?.researchRules?.length)roots.push({root:learned.root,method:learned.method,researchRules:learned.researchRules});
  }
  for(const {root,method,researchRules} of roots.slice()){
    if(root.op!=="mul")continue;
    for(const [a,b] of [[root.args[0],root.args[1]],[root.args[1],root.args[0]]]){
      if(a.op!=="mul"||b.op==="literal")continue;
      const k=a.args.find(x=>x.op==="literal");
      if(k)roots.push({root:{op:"mul",args:[{op:"mul",args:[a.args[0]===k?a.args[1]:a.args[0],b]},k]},method:method+"+factor-last",...(researchRules?{researchRules}:{})});
    }
  }
  return roots;
}
