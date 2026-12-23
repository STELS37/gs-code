// Shared old-state demand analysis, extracted without semantic changes from
// the existing owned-state projection. Both direct cuts and continuation
// extraction use the same lazy-demand rules; no independent guard policy.
import {shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {nativeLazyOperators} from "./native-semantics.mjs";
// Recover the exact pre-transition demand of one otherwise optional
// old observation. An unresolved post-transition selector is unknown,
// not permission to evaluate either arm early. Mandatory observations
// use the bitset analysis directly and never construct a guard.
export function ownedCaptureDemandIndex(root,producer,captured,flags){
  const parents=new Map(),order=new Map(),seen=new Set(),pending=[root];
  while(pending.length){
    const node=pending.pop();
    if(seen.has(node)||node===producer||captured.has(node))continue;
    seen.add(node);
    for(const child of node.args??[]){
      let users=parents.get(child);if(!users){users=new Set();parents.set(child,users);}
      users.add(node);pending.push(child);
    }
  }
  // flags was built in postorder. Only the consumer cut needs ranks;
  // the potentially enormous producer and captured subgraphs do not.
  for(const node of flags.keys())if(seen.has(node)||captured.has(node))order.set(node,order.size);
  return {parents,order};
}
export function ownedCaptureGuard(root,target,index,flags){
  const [yes,no]=shareNativeExpressionRoots([
    {op:"literal",type:"bool",value:true},{op:"literal",type:"bool",value:false}]);
  const term=(op,...args)=>shareNativeExpressionRoots([{op,type:"bool",args}])[0];
  function either(a,b){
    if(a===yes||b===yes)return yes;
    if(a===no)return b;if(b===no||a===b)return a;
    if(!a||!b)return;
    return term("or",a,b);
  }
  function select(condition,a,b){
    if(a===b)return a;
    if(condition.op==="literal")return condition.value?a:b;
    if(!a||!b||(flags.get(condition)&2))return;
    if(a===yes&&b===no)return condition;
    if(a===no&&b===yes)return term("not",condition);
    return term("if",condition,a,b);
  }
  // Visit only the observation's actual ancestor slice, not every
  // expression for every optional capture. A shared node has one guard
  // per observation regardless of its expanded occurrence count.
  const ancestors=new Set([target]),pending=[target];
  while(pending.length)for(const parent of index.parents.get(pending.pop())??[]){
    if(!ancestors.has(parent)){ancestors.add(parent);pending.push(parent);}
  }
  const guards=new Map([[target,yes]]);
  for(const node of [...ancestors].sort((a,b)=>index.order.get(a)-index.order.get(b))){
    if(node===target)continue;
    const args=node.args.map(child=>guards.has(child)?guards.get(child):no),selection=nativeLazyOperators[node.op];
    guards.set(node,selection?either(args[0],select(node.args[0],args[selection[1]],args[selection[0]])):
      args.reduce(either,no));
  }
  return guards.get(root);
}
