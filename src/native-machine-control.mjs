// A canonical ordered decision DAG over pure integer expressions. Arithmetic
// leaves use the existing exact polynomial kernel, including cancellation.
// Decisions compare original signed ABI inputs, never truncated intermediates.
import {machineTarget,machinePolynomial,polynomialIdentity,machineResultRange,machineResultFits,machineDomain,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {termExpression} from "./native-recurrence.mjs";
import {machineResidueImage} from "./native-machine-control-codegen.mjs";
import {mineMachineLeafObservations,reduceMachineLeafObservation,machineObservationLeaves,placeMachineObservations} from "./native-machine-observation.mjs";
const fail=reason=>{throw new MachineLoweringUnsupported("Machine control: "+reason);};
const operation=(op,args,type="int")=>({op,type,args});
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
const floor=(n,d)=>{const q=n/d;return n<0n&&n%d!==0n?q-1n:q;};
const ceil=(n,d)=>-floor(-n,d);
const compareKey=g=>[g.op,g.left,g.right.kind==="parameter"?"p"+g.right.index:g.op==="residue"?"m"+g.right.modulus+"r"+g.right.value:"c"+g.right.value].join(":");
const withSide=(n,g,yes)=>n.kind==="branch"&&n.guard.key===g.key?(yes?n.yes:n.no):n;
function copyDomain(domain){return {box:new Map(domain.box),extracted:domain.extracted};}
function hull(a,b){
  if(!a)return b;if(!b)return a;
  return {box:new Map([...a.box].map(([n,[lo,hi]])=>{const [l,h]=b.box.get(n);return [n,[min(lo,l),max(hi,h)]];})),extracted:a.extracted};
}
function refine(fn,domain,g,truth){
  if(g.computed){
    const [lo,hi]=machineResultRange(fn,domain,g.terms);
    if(g.op==="lt"?(truth?lo>=0n:hi<0n):(truth?lo>0n||hi<0n:lo===0n&&hi===0n))return;
    return domain;
  }

  if(g.op==="residue"){
    const name=fn.parameters[g.left].name,[lo,hi]=domain.box.get(name),
      p=BigInt(g.right.modulus),r=BigInt(g.right.value),mod=x=>(x%p+p)%p;
    let l=lo,h=hi;
    if(truth){l+=mod(r-l);h-=mod(h-r);}
    else{if(mod(l)===r)l++;if(mod(h)===r)h--;}
    if(l>h)return;
    const out=copyDomain(domain);out.box.set(name,[l,h]);return out;
  }

  const a=fn.parameters[g.left].name,b=g.right.kind==="parameter"?fn.parameters[g.right.index].name:undefined,
    x=domain.box.get(a),y=b?domain.box.get(b):[BigInt(g.right.value),BigInt(g.right.value)];
  let l=x[0],h=x[1],m=y[0],n=y[1];
  if(g.op==="lt"){
    if(truth){h=min(h,n-1n);m=max(m,l+1n);}
    else{l=max(l,m);n=min(n,h);}
  }else if(truth){l=m=max(l,m);h=n=min(h,n);}
  else{
    // Removing an interior point is not an interval; retain the hull.
    if(l===h&&m===n&&l===m)return undefined;
    if(m===n){if(l===m)l++;if(h===m)h--;}
    if(x[0]===x[1]){if(m===x[0])m++;if(n===x[0])n--;}
  }
  if(l>h||m>n)return undefined;
  const out=copyDomain(domain);out.box.set(a,[l,h]);if(b)out.box.set(b,[m,n]);return out;
}
function topological(root){
  const seen=new Set(),out=[];
  function visit(n){if(seen.has(n))return;seen.add(n);if(n.kind==="branch"){visit(n.no);visit(n.yes);}out.push(n);}
  visit(root);return out.reverse();
}
export function machineControlPlan(fn,target,{thresholdEquality=false}={}){
  const domain=machineDomain(fn,target),leaves=new Map(),branches=new Map(),memo=new WeakMap(),combinations=new Map();
  let serial=0,work=0;
  const guards=new Map(),discovered=new WeakMap(),priority=new Map();
  const earlier=(a,b)=>{
    const i=priority.get(a.key),j=priority.get(b.key);
    if(i!==undefined||j!==undefined)return (i??Infinity)<(j??Infinity);
    if(!!a.computed!==!!b.computed)return !a.computed;
    return a.key<b.key;
  };
  const ordered=nodes=>nodes.reduce((g,n)=>n.kind==="branch"&&(!g||earlier(n.guard,g))?n.guard:g,undefined);
  const tick=()=>{if(++work>100000)fail("decision graph work exhausted");};
  const yes={kind:"boolean",value:true,id:++serial},no={kind:"boolean",value:false,id:++serial};
  function leaf(root){
    const [terms]=machinePolynomial(fn,[root]),key=polynomialIdentity(terms);
    if(!leaves.has(key))leaves.set(key,{kind:"leaf",root,terms,id:++serial});
    return leaves.get(key);
  }
  function branch(guard,a,b){
    if(a===b)return a;
    const key=guard.key+"|"+a.id+"|"+b.id;
    if(!branches.has(key))branches.set(key,{kind:"branch",guard,yes:a,no:b,id:++serial});
    return branches.get(key);
  }
  // A reduced ordered decision graph. Restrict repeated guards before
  // combining paths; identical leaves and identical decisions are shared.
  function ite(c,a,b){
    if(c.kind==="boolean")return c.value?a:b;
    if(a===b)return a;
    if(a===yes&&b===no)return c;
    const key="if:"+c.id+":"+a.id+":"+b.id;
    if(combinations.has(key))return combinations.get(key);
    tick();
    const g=ordered([c,a,b]);
    const out=branch(g,ite(withSide(c,g,true),withSide(a,g,true),withSide(b,g,true)),
      ite(withSide(c,g,false),withSide(a,g,false),withSide(b,g,false)));
    combinations.set(key,out);return out;
  }
  function atom(op,left,right){
    if(right.kind==="parameter"&&left===right.index)return op==="eq"?yes:no;
    if(op==="eq"&&right.kind==="parameter"&&left>right.index)[left,right]=[right.index,{kind:"parameter",index:left}];
    const guard={op,left,right};guard.key=compareKey(guard);
    if(!refine(fn,domain,guard,true))return no;
    if(!refine(fn,domain,guard,false))return yes;
    guards.set(guard.key,guard);
    return branch(guard,yes,no);
  }
  const constant=value=>({kind:"constant",value:String(value)}),parameter=index=>({kind:"parameter",index});
  function predicate(op,a,b,curDomain=domain){
    // Reduce comparison to a canonical exact difference. Constant sign
    // and single-variable affine thresholds can be established without
    // executing an overflowing machine subtraction.
    if(op==="gt"||op==="lte")return op==="gt"?predicate("lt",b,a,curDomain):ite(predicate("lt",b,a,curDomain),no,yes);
    if(op==="gte"||op==="ne")return ite(predicate(op==="gte"?"lt":"eq",a,b,curDomain),no,yes);
    const [terms]=machinePolynomial(fn,[operation("sub",[a.root,b.root])]),
      [lo,hi]=machineResultRange(fn,curDomain,terms);
    if(op==="lt"){if(hi<0n)return yes;if(lo>=0n)return no;}
    else if(op==="eq"){if(lo===0n&&hi===0n)return yes;if(lo>0n||hi<0n)return no;}
    else fail("unknown comparison "+op);
    const c=terms.find(t=>!t.powers.length)?.coefficient??0n,vars=terms.filter(t=>t.powers.length);
    const affine=vars.every(t=>t.powers.length===2&&t.powers[1]===1);
    if(affine&&vars.length===1){
      const [{powers:[i],coefficient:k}]=vars;
      if(op==="eq"){
        if((-c)%k!==0n)return no;
        const value=-c/k;
        // For comparison of two independently chosen decision layouts,
        // equality to an integer is exactly one threshold interval.
        // Use the same partition as ordered tests, without changing the
        // ordinary emitter's physical equality instruction selection.
        return thresholdEquality?ite(atom("lt",i,constant(value)),no,
          atom("lt",i,constant(value+1n))):atom("eq",i,constant(value));
      }
      return k>0n?atom("lt",i,constant(ceil(-c,k))):ite(atom("lt",i,constant(floor(c,-k)+1n)),no,yes);
    }
    if(affine&&vars.length===2&&c===0n&&vars[0].coefficient===-vars[1].coefficient){
      const [x,y]=vars;
      return x.coefficient>0n?atom(op,x.powers[0],parameter(y.powers[0])):atom(op,y.powers[0],parameter(x.powers[0]));
    }
    // The arithmetic leaf compiler can also evaluate a complete guard.
    // A signed ABI-width range certificate makes its comparison exact.
    const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;},
      divisor=terms.reduce((d,t)=>gcd(d,t.coefficient),0n),
      reduced=terms.map(t=>({...t,coefficient:t.coefficient/divisor}));
    if(!machineResultFits(machineResultRange(fn,curDomain,reduced),machineTarget(target).abiWidth,"signed"))
      fail("computed comparison does not fit the signed machine word");
    const key=op+":computed:"+polynomialIdentity(reduced);
    if(!guards.has(key))guards.set(key,{op,computed:true,key,terms:reduced,
      root:termExpression(reduced,fn.parameters.map(p=>p.name))});
    return branch(guards.get(key),yes,no);
  }
  // Discover comparisons of ordinary arithmetic regions before composing
  // the decision DAG. For one parameter's ordered thresholds, use median
  // splits rather than text/hash order. This preserves logarithmic depth
  // for a balanced threshold partition and avoids BDD intermediate blowup.
  // Conditions introduced by conditional operands retain a fixed fallback
  // order after the discovered guards; the order never mutates mid-build.
  const seen=new Set(),pending=[fn.body];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);tick();
    if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&e.args.every(isNativeArithmeticRegion)){
      try{discovered.set(e,predicate(e.op,{root:e.args[0]},{root:e.args[1]}));}
      catch(error){if(!(error instanceof MachineLoweringUnsupported))throw error;}
    }
    pending.push(...(e.args??[]));
  }
  const keys=[...guards.keys()].sort((a,b)=>{
    const ca=!!guards.get(a).computed,cb=!!guards.get(b).computed;
    return ca!==cb?(ca?1:-1):(a<b?-1:a>b?1:0);
  }),groups=new Map();
  keys.forEach((key,i)=>{
    const g=guards.get(key);
    if(g.op==="lt"&&g.right?.kind==="constant"){
      if(!groups.has(g.left))groups.set(g.left,[]);
      groups.get(g.left).push({g,i});
    }
  });
  for(const entries of groups.values()){
    if(entries.length<=2)continue;
    const values=entries.map(e=>e.g).sort((a,b)=>BigInt(a.right.value)<BigInt(b.right.value)?-1:1),ranges=[[0,values.length]],balanced=[];
    for(let i=0;i<ranges.length;i++){
      const [lo,hi]=ranges[i];if(lo>=hi)continue;
      const mid=(lo+hi)>>>1;balanced.push(values[mid].key);
      if(lo<mid)ranges.push([lo,mid]);
      if(mid+1<hi)ranges.push([mid+1,hi]);
    }
    entries.forEach((e,i)=>{keys[e.i]=balanced[i];});
  }
  keys.forEach((key,i)=>priority.set(key,i));

  function branchDomain(rootNode,targetBool,startDomain){
    const targetNode=targetBool?yes:no;
    if(rootNode===targetNode)return startDomain;
    if(rootNode.kind==="boolean")return undefined;
    const order=topological(rootNode),doms=new Map([[rootNode,startDomain]]);
    for(const n of order){
      const d=doms.get(n);if(!d||n.kind!=="branch")continue;
      const a=refine(fn,d,n.guard,true),b=refine(fn,d,n.guard,false);
      if(a)doms.set(n.yes,hull(doms.get(n.yes),a));
      if(b)doms.set(n.no,hull(doms.get(n.no),b));
    }
    return doms.get(targetNode);
  }
  const scopedMemo=new WeakMap();
  function domainCache(curDomain){
    if(curDomain===domain)return memo;
    let map=scopedMemo.get(curDomain);
    if(!map){map=new WeakMap();scopedMemo.set(curDomain,map);}
    return map;
  }
  function combine(op,args,comparison=false,curDomain=domain){
    const useCache=curDomain===domain;
    const key=useCache?op+":"+args.map(n=>n.id).join(":"):null;
    if(useCache&&combinations.has(key))return combinations.get(key);
    tick();
    const g=ordered(args);
    let out;
    if(g){
      const dTrue=refine(fn,curDomain,g,true),dFalse=refine(fn,curDomain,g,false);
      const a=dTrue?combine(op,args.map(n=>withSide(n,g,true)),comparison,dTrue):undefined;
      const b=dFalse?combine(op,args.map(n=>withSide(n,g,false)),comparison,dFalse):undefined;
      if(!a)out=b;
      else if(!b)out=a;
      else out=comparison?ite(branch(g,yes,no),a,b):branch(g,a,b);
    }else out=comparison?predicate(op,args[0],args[1],curDomain):leaf(operation(op,args.map(n=>n.root)));
    if(useCache)combinations.set(key,out);
    return out;
  }
  function expression(e,curDomain=domain){
    const cache=domainCache(curDomain);
    if(cache.has(e))return cache.get(e);
    tick();
    let result;
    if(e.op==="residue_eq"){
      const [v,p,r]=e.args;
      const i=fn.parameters.findIndex(a=>v.op==="var"&&a.name===v.name);
      if(i<0||p.op!=="literal"||r.op!=="literal")fail("residue needs a direct input and constant class");
      const modulus=BigInt(p.value),residue=BigInt(r.value);
      if(modulus<2n||modulus>=(1n<<BigInt(machineTarget(target).abiWidth))||
        residue<0n||residue>=modulus||modulus%2n===0n&&(modulus&(modulus-1n))!==0n)fail("invalid residue class");
      result=atom("residue",i,{kind:"residue",modulus:String(modulus),value:String(residue)});
    }else if(curDomain===domain&&discovered.has(e))result=discovered.get(e);
    else if(e.type==="int"&&isNativeArithmeticRegion(e))result=leaf(e);
    else if(e.op==="literal"&&e.type==="bool")result=e.value?yes:no;
    else if(e.op==="if"){
      const c=expression(e.args[0],curDomain);
      if(c.kind==="boolean")result=expression(e.args[c.value?1:2],curDomain);
      else{
        const dYes=branchDomain(c,true,curDomain),dNo=branchDomain(c,false,curDomain);
        if(!dYes)result=expression(e.args[2],dNo??curDomain);
        else if(!dNo)result=expression(e.args[1],dYes);
        else result=ite(c,expression(e.args[1],dYes),expression(e.args[2],dNo));
      }
    }else if(e.op==="and"||e.op==="or"){
      const c=expression(e.args[0],curDomain);
      if(c.kind==="boolean"&&(e.op==="and"?!c.value:c.value))result=c;
      else if(e.op==="and"){
        const dYes=branchDomain(c,true,curDomain);
        result=dYes?ite(c,expression(e.args[1],dYes),no):no;
      }else{
        const dNo=branchDomain(c,false,curDomain);
        result=dNo?ite(c,yes,expression(e.args[1],dNo)):yes;
      }
    }else{
      const args=(e.args??[]).map(a=>expression(a,curDomain));
      if(e.op==="not")result=ite(args[0],no,yes);
      else if(["add","sub","mul","neg"].includes(e.op))result=combine(e.op,args,false,curDomain);
      else if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&e.args[0].type==="int")result=combine(e.op,args,true,curDomain);
      else if(["eq","ne"].includes(e.op)&&e.args[0].type==="bool")
        result=e.op==="eq"?ite(args[0],args[1],ite(args[1],no,yes)):ite(args[0],ite(args[1],no,yes),args[1]);
      else fail("unsupported decision expression "+e.op);
    }
    cache.set(e,result);return result;
  }
  const original=expression(fn.body,domain),order=topological(original),
    {root,reachable,domains}=pruneControlGraph(fn,original,domain),
    decisions=reachable.filter(n=>n.kind==="branch"),results=reachable.filter(n=>n.kind==="leaf");
  if(!results.length||reachable.length!==decisions.length+results.length)fail("noninteger control result");
  // Soundness check: every reachable computed comparison in the final ordered
  // decision DAG must fit the signed machine word under its own reachable hull.
  const abiWidth=machineTarget(target).abiWidth;
  for(const n of decisions){
    if(n.guard.computed&&!machineResultFits(machineResultRange(fn,domains.get(n),n.guard.terms),abiWidth,"signed"))
      fail("computed comparison does not fit the signed machine word");
  }
  const ranges=results.map(n=>machineResultRange(fn,domains.get(n),n.terms)),
    range=ranges.reduce(([l,h],[a,b])=>[min(l,a),max(h,b)]);
  return {root,decisions,leaves:results,order:[...decisions,...results],domains,domain,range,work,
    sourceDecisions:order.filter(n=>n.kind==="branch").length,sourceLeaves:order.filter(n=>n.kind==="leaf").length};
}
function pruneControlGraph(fn,original,domain){
  const order=topological(original),domains=new Map([[original,domain]]),aliases=new Map();
  for(const n of order){
    const d=domains.get(n);if(!d||n.kind!=="branch")continue;
    const a=refine(fn,d,n.guard,true),b=refine(fn,d,n.guard,false);
    if(a)domains.set(n.yes,hull(domains.get(n.yes),a));
    if(b)domains.set(n.no,hull(domains.get(n.no),b));
    if(!a||!b)aliases.set(n,a?n.yes:n.no);
  }
  // Collapse unreachable branch edges and preserve sharing. Bounds at a
  // joined node cover the union of all incoming paths, not just one path.
  const pruned=new Map(),canonical=new Map();
  function resolve(n){
    if(pruned.has(n))return pruned.get(n);
    let out=n;
    if(aliases.has(n))out=resolve(aliases.get(n));
    else if(n.kind==="branch"){
      const a=resolve(n.yes),b=resolve(n.no);
      if(a===b)out=a;
      else{
        const key=n.guard.key+"|"+a.id+"|"+b.id;
        if(!canonical.has(key))canonical.set(key,{...n,yes:a,no:b});
        out=canonical.get(key);
      }
    }
    pruned.set(n,out);return out;
  }
  const root=resolve(original),reachable=topological(root),finalDomains=new Map([[root,domain]]);
  for(const n of reachable){
    const d=finalDomains.get(n);if(!d||n.kind!=="branch")continue;
    const a=refine(fn,d,n.guard,true),b=refine(fn,d,n.guard,false);
    if(a)finalDomains.set(n.yes,hull(finalDomains.get(n.yes),a));
    if(b)finalDomains.set(n.no,hull(finalDomains.get(n.no),b));
  }
  return {root,reachable,domains:finalDomains};
}

// Extract repeated polynomial observations from the *proved* comparison
// graph, not from instruction text. The original difference is a signed
// multiple of a primitive observation plus a constant. A range proof
// establishes that the observation itself fits the full signed ABI.
// The transformed graph retains the original arithmetic leaves and
// independently equivalent decisions, including residue intervals.
export function sharedMachineControlPlans(fn,target,plan,selection){
  return [...machineControlPlanAlternatives(fn,target,plan,selection)];
}
// Preserve canonical candidate order but let independent verification
// stop at the first proved layout, without constructing the unused suffix.
export function* machineControlPlanAlternatives(fn,target,plan,selection){
  yield plan;
  if(selection?.choice===-1)return;
  const abi=machineTarget(target),capacity=abi.arguments.length-fn.parameters.length;
  if(capacity<=0)return;
  const groups=new Map(),abs=x=>x<0n?-x:x,
    gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;},
    limit=1n<<BigInt(abi.abiWidth-1);
  for(const n of plan.decisions){
    const g=n.guard;
    if(g.op==="residue"){
      const p=BigInt(g.right.modulus),r=BigInt(g.right.value);
      // For odd p, multiplication by inv(p) permutes the W-bit word.
      // The unsigned image of y=r'+p*k is exactly one integer interval
      // beginning at inv(p)*r' mod 2^W. Bias the image for signed compares.
      // Low-bit tests are already a single cheap instruction.
      if(p%2n===0n)continue;
      const {coefficient,constant,lo,hi}=machineResidueImage(p,r,abi.abiWidth);
      const key="residue-image:"+g.left+":"+p;
      if(!groups.has(key)){
        const terms=[{coefficient,powers:[g.left,1]},...(constant?[{coefficient:constant,powers:[]}]:[])];
        groups.set(key,{key,terms,range:[-limit,limit-1n],uses:0,guards:new Map(),modular:true});
      }
      const group=groups.get(key);group.uses++;
      group.guards.set(g.key,{lo,hi});
      continue;
    }
    if(!g.computed)continue;
    const vars=g.terms.filter(t=>t.powers.length);
    if(!vars.length)continue;
    const factor=vars.reduce((d,t)=>gcd(d,t.coefficient),0n)*(vars[0].coefficient<0n?-1n:1n),
      terms=vars.map(t=>({...t,coefficient:t.coefficient/factor})),
      key="polynomial:"+polynomialIdentity(terms),constant=g.terms.find(t=>!t.powers.length)?.coefficient??0n;
    let value,invert=false;
    if(g.op==="eq"){
      if((-constant)%factor!==0n)continue;
      value=-constant/factor;
    }else if(factor>0n)value=ceil(-constant,factor);
    else{value=floor(constant,-factor)+1n;invert=true;}
    if(value< -limit||value>=limit)continue;
    if(!groups.has(key)){
      const range=machineResultRange(fn,plan.domain,terms);
      if(!machineResultFits(range,abi.abiWidth,"signed"))continue;
      groups.set(key,{key,terms,range,uses:0,guards:new Map()});
    }
    const group=groups.get(key);group.uses++;
    group.guards.set(g.key,{op:g.op,value,invert});
  }
  // Test the existing guard-only residency choices, then extend the
  // same space with arithmetic observations mined from distinct leaves.
  // A leaf-only observation is a word polynomial: unlike a signed
  // guard, it need not fit the signed domain before modular reduction.
  const selected=[...groups.values()].filter(g=>g.uses>1).sort((a,b)=>b.uses-a.uses||(a.key<b.key?-1:1)).slice(0,Math.max(3,capacity)),
    choices=selected.map(g=>[g]);
  for(let k=2;k<=Math.min(capacity,selected.length);k++)choices.push(selected.slice(0,k));
  if(capacity>=2)for(let i=1;i<selected.length;i++)choices.push([selected[i],selected[0]]);
  const arity=fn.parameters.length,arithmetic=[];
  for(const proposal of mineMachineLeafObservations(plan)){
    const key="polynomial:"+proposal.identity;
    if(groups.has(key))continue;
    let uses=0;
    for(const leaf of plan.leaves){
      const reduced=reduceMachineLeafObservation(leaf.terms,proposal.terms,arity,arity);
      if(reduced!==leaf.terms)uses++;
    }
    if(uses<2)continue;
    const range=machineResultRange(fn,plan.domain,proposal.terms),
      modular=!machineResultFits(range,abi.abiWidth,"signed");
    arithmetic.push({key,terms:proposal.terms,range:modular?[-limit,limit-1n]:range,uses:0,
      leafUses:uses,guards:new Map(),leafOnly:true,modular});
  }
  arithmetic.sort((a,b)=>b.leafUses-a.leafUses||(a.key<b.key?-1:1));
  const extra=arithmetic.slice(0,3),seenChoices=new Set(choices.map(c=>c.map(g=>g.key).join("|")));
  function offer(choice){
    const key=choice.map(g=>g.key).join("|");
    if(choice.length>capacity||seenChoices.has(key))return;
    seenChoices.add(key);choices.push(choice);
  }
  for(const g of extra){
    offer([g]);
    if(capacity>=2&&selected.length)offer([...selected.slice(0,Math.min(capacity-1,2)),g]);
  }
  if(capacity>=2&&extra.length>=2)offer(extra.slice(0,Math.min(capacity,2)));
  for(const [choiceIndex,choice] of choices.entries()){
    if(selection&&selection.choice!==choiceIndex)continue;
    const parameters=fn.parameters.slice(),observations=[],mapping=new Map(),box=new Map(plan.domain.box);
    for(const group of choice){
      const index=parameters.length;let name="$machineObservation"+index;
      while(parameters.some(p=>p.name===name))name+="_";
      observations.push({root:termExpression(group.terms,fn.parameters.map(p=>p.name)),terms:group.terms,
        register:abi.arguments[index],parameters:parameters.slice(),name,uses:group.uses,range:group.range,
        ...(group.leafOnly?{leafOnly:true,leafUses:group.leafUses}:{}),
        ...(group.modular?{modular:true}:{})});
      parameters.push({name,type:"int"});box.set(name,group.range);
      for(const [key,g] of group.guards)mapping.set(key,{...g,index});
    }
    const memo=new Map(),canonical=new Map();let serial=Math.max(...plan.order.map(n=>n.id??0))+1;
    const direct=(op,left,value)=>{
      const guard={op,left,right:{kind:"constant",value:String(value)}};
      guard.key=compareKey(guard);return guard;
    };
    function branch(guard,yes,no){
      if(yes===no)return yes;
      const key=guard.key+"|"+yes.id+"|"+no.id;
      if(!canonical.has(key))canonical.set(key,{kind:"branch",id:serial++,guard,yes,no});
      return canonical.get(key);
    }
    function rewrite(n){
      if(n.kind==="leaf")return n;
      if(memo.has(n))return memo.get(n);
      const g=mapping.get(n.guard.key),yes=rewrite(n.yes),no=rewrite(n.no);
      let result;
      if(!g)result=branch(n.guard,yes,no);
      else if(g.lo!==undefined){
        const upper=g.hi===limit?yes:branch(direct("lt",g.index,g.hi),yes,no);
        result=g.lo===-limit?upper:branch(direct("lt",g.index,g.lo),no,upper);
      }else result=branch(direct(g.op,g.index,g.value),g.invert?no:yes,g.invert?yes:no);
      memo.set(n,result);return result;
    }
    const domain={...plan.domain,box},
      {root,reachable}=pruneControlGraph({...fn,parameters},rewrite(plan.root),domain),
      decisions=reachable.filter(n=>n.kind==="branch"),leaves=reachable.filter(n=>n.kind==="leaf");
    const candidate={...plan,root,order:[...decisions,...leaves],decisions,leaves,
      domain,observations,controlParameters:parameters};
    candidate.leafBodies=machineObservationLeaves(fn,candidate);
    if(observations.some(o=>o.leafOnly)&&!candidate.leafBodies.size)continue;
    candidate.layoutChoice=choiceIndex;candidate.layoutDeferred=false;
    if(!selection||!selection.deferred)yield candidate;
    if(!selection||selection.deferred){
      const placed=placeMachineObservations(candidate,arity);
      if(placed)yield {...placed,layoutDeferred:true};
    }
  }
}

// A conservative, exact-integer interval abstract interpretation over the
// same canonical expression DAG. Unlike decision expansion it preserves
// shared clamps. Each branch intersects its result with facts from the
// condition; unsupported predicates simply provide no narrowing.
export function machineConditionalInterval(root,domain){
  const [canonical]=shareNativeExpressionRoots([root]),ranges=new Map();
  const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
  function refine(target,range,predicate,truth){
    if(!range)return undefined;
    let [lo,hi]=range;
    const work=[[predicate,truth]],seen=[new Set(),new Set()];
    while(work.length){
      const [p,yes]=work.pop(),visited=seen[yes?1:0];
      if(visited.has(p))continue;visited.add(p);
      const a=p.args??[];
      if(p.op==="not"){work.push([a[0],!yes]);continue;}
      if(p.op==="and"&&yes||p.op==="or"&&!yes){
        work.push([a[0],yes],[a[1],yes]);continue;
      }
      if(p.op==="if"&&p.type==="bool"){
        // If one arm is the opposite literal, the other arm and its
        // controlling branch must both hold.
        if(a[2].op==="literal"&&a[2].value!==yes)work.push([a[0],true],[a[1],yes]);
        if(a[1].op==="literal"&&a[1].value!==yes)work.push([a[0],false],[a[2],yes]);
        continue;
      }
      if(!["lt","lte","gt","gte","eq","ne"].includes(p.op))continue;
      let relation=yes?p.op:({lt:"gte",lte:"gt",gt:"lte",gte:"lt",eq:"ne",ne:"eq"})[p.op];
      let other;
      if(a[0]===target)other=ranges.get(a[1]);
      else if(a[1]===target){
        other=ranges.get(a[0]);
        relation=({lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"})[relation];
      }
      if(!other)continue;
      const [l,h]=other;
      if(relation==="lt")hi=min(hi,h-1n);
      else if(relation==="lte")hi=min(hi,h);
      else if(relation==="gt")lo=max(lo,l+1n);
      else if(relation==="gte")lo=max(lo,l);
      else if(relation==="eq"){lo=max(lo,l);hi=min(hi,h);}
      else if(l===h){if(lo===l)lo++;else if(hi===l)hi--;}
    }
    // An unreachable branch may safely retain its original interval.
    return lo<=hi?[lo,hi]:range;
  }
  return mapNativeExpressionGraph([canonical],(e,a)=>{
    let r;
    if(e.type==="int"){
      if(e.op==="literal"){const v=BigInt(e.value);r=[v,v];}
      else if(e.op==="var")r=domain.box.get(e.name);
      else if(e.op==="if"){
        const x=refine(e.args[1],a[1],e.args[0],true),y=refine(e.args[2],a[2],e.args[0],false);
        if(x&&y)r=[min(x[0],y[0]),max(x[1],y[1])];
      }else if(e.op==="neg"&&a[0])r=[-a[0][1],-a[0][0]];
      else if(a?.length===2&&a[0]&&a[1]){
        const [l,h]=a[0],[x,y]=a[1];
        if(e.op==="add")r=[l+x,h+y];
        else if(e.op==="sub")r=[l-y,h-x];
        else if(e.op==="mul"){const v=[l*x,l*y,h*x,h*y];r=[v.reduce(min),v.reduce(max)];}
      }
    }
    if(r)ranges.set(e,r);
    return r;
  })[0];
}
