import { machinePolynomial, polynomialIdentity, machineResultRange, machineResultFits, machineDomain, MachineLoweringUnsupported } from './native-machine-domain.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { mapNativeExpressionGraph, shareNativeExpressionRoots } from './native-expression-graph.mjs';
import { termExpression } from './native-recurrence-scaled.mjs';
import { thumbConstant, thumbMove } from './native-machine.mjs';

// A canonical ordered decision DAG over pure integer expressions. Arithmetic
// leaves use the existing exact polynomial kernel, including cancellation.
// Decisions compare original signed ABI inputs, never truncated intermediates.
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

// --- Merged from src/native-machine-control.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Exact polynomial value residency across terminal arithmetic regions.
// Discovery is bounded and optional; acceptance is by substitution in
// the independent machine decoder, never by the heuristic score.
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

// --- Merged from src/native-machine-control.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Native control transfer encodings. The plan contains only exact signed
// input comparisons; argument registers survive every decision.
const _r13g2_fail=reason=>{throw new Error("Machine control encoding: "+reason);};
const bytes16=(...words)=>{const b=Buffer.alloc(words.length*2);words.forEach((w,i)=>b.writeUInt16LE(w&65535,i*2));return b;};
const bytes32=(...words)=>{const b=Buffer.alloc(words.length*4);words.forEach((w,i)=>b.writeUInt32LE(w>>>0,i*4));return b;};
function i32(n){const b=Buffer.alloc(4);b.writeInt32LE(n);return b;}
function i64(n){const b=Buffer.alloc(8);b.writeBigInt64LE(n);return b;}
function rex(r,b){return 0x48|(r>=8?4:0)|(b>=8?1:0);}
function riscvConstant(dst,value){
  const v=BigInt.asIntN(32,BigInt(value)),hi=(v+2048n)>>12n,lo=v-(hi<<12n);
  const add=(s,n)=>((Number(n)&4095)<<20)|(s<<15)|(dst<<7)|0x13;
  return hi===0n?bytes32(add(0,lo)):lo===0n?bytes32((Number(hi)&0xfffff)<<12|dst<<7|0x37):
    bytes32((Number(hi)&0xfffff)<<12|dst<<7|0x37,add(dst,lo));
}
// Residue guards preserve all ABI arguments and compare the exact
// modular-permutation image as unsigned. A low-bit test needs no frame.
function residuePrefix(g,target,arity){
  const abi=machineTarget(target),a=abi.arguments[g.left],p=BigInt(g.right.modulus),r=BigInt(g.right.value),
    c=machineResidueClass(p,r,abi.abiWidth),mask=c.mask;
  if(target==="x86_64-sysv"){
    if(mask!==undefined&&r===0n&&mask<=2147483647n)return {bytes:Buffer.concat([
      Buffer.from([0x48|(a>=8?1:0),0xf7,0xc0|(a&7)]),i32(Number(mask))]),instructions:1,condition:0x84};
    const parts=[Buffer.from([0x48|(a>=8?4:0),0x89,0xc0|((a&7)<<3)])];
    let instructions=1;
    const load=v=>{parts.push(Buffer.from([0x49,0xbb]),i64(BigInt.asIntN(64,v)));instructions++;};
    const ins=(...bs)=>{parts.push(Buffer.from(bs));instructions++;};
    if(mask!==undefined){load(mask);ins(0x4c,0x21,0xd8);}
    else{load(c.offset);ins(0x4c,0x01,0xd8);load(c.inverse);ins(0x49,0x0f,0xaf,0xc3);}
    load(c.limit);ins(0x4c,0x39,0xd8);
    return {bytes:Buffer.concat(parts),instructions,condition:mask!==undefined?0x84:0x86};
  }
  if(target==="armv7m-thumb"){
    if(mask!==undefined&&r===0n&&mask<=255n)return {bytes:bytes16(0xf010|a,0x0f00|Number(mask)),instructions:1,condition:0};
    if(mask!==undefined&&mask<=255n)return {bytes:bytes16(0xf000|a,0x0c00|Number(mask),0xf1bc,0x0f00|Number(r)),
      instructions:2,condition:0};
    const saved=arity>=abi.arguments.length,tmp=saved?0:abi.arguments[arity],words=[...(saved?[0xb403]:[]),thumbMove(12,a)];
    let instructions=saved?2:1;
    const load=v=>{const hs=thumbConstant(tmp,v);words.push(...hs);instructions+=hs.length===1?1:hs.length/2;};
    const ins=(...hs)=>{words.push(...hs);instructions++;};
    if(mask!==undefined){load(mask);ins(0xea0c,0x0c00|tmp);}
    else{load(c.offset);ins(0xeb0c,0x0c00|tmp);load(c.inverse);ins(0xfb0c,0xfc00|tmp);}
    load(c.limit);ins(0x4584|tmp<<3);if(saved)ins(0xbc03);
    return {bytes:bytes16(...words),instructions,condition:mask!==undefined?0:9,
      ...(saved?{stackBytes:8,stackReads:2,stackWrites:2}:{})};
  }
  if(target==="riscv32-ilp32"){
    if(mask!==undefined&&mask<=2047n&&r===0n)return {bytes:bytes32(Number(mask)<<20|a<<15|7<<12|30<<7|0x13),
      instructions:1,registers:[30,0],condition:0};
    const parts=[];let instructions=0;
    const load=v=>{const b=riscvConstant(31,v);parts.push(b);instructions+=b.length/4;};
    const ins=(funct,rs1,f7=0)=>{parts.push(bytes32(f7<<25|31<<20|rs1<<15|funct<<12|30<<7|0x33));instructions++;};
    if(mask!==undefined){load(mask);ins(7,a);}
    else{load(c.offset);ins(0,a);load(c.inverse);ins(0,30,1);}
    load(c.limit);
    return {bytes:Buffer.concat(parts),instructions,registers:mask!==undefined?[30,31]:[31,30],condition:mask!==undefined?0:7};
  }
  _r13g2_fail("unknown residue target");
}
// A computed guard is an ordinary independently verified arithmetic
// kernel, surrounded by an aligned frame preserving the original ABI.
// The compare observes the exact signed result, not wrapped arithmetic.
function arithmeticPrefix(kernel,target){
  const raw=Buffer.from(kernel.bytes),ret=target==="x86_64-sysv"?Buffer.from([0xc3]):
    target==="armv7m-thumb"?bytes16(0x4770):bytes32(0x8067);
  if(!raw.subarray(-ret.length).equals(ret))_r13g2_fail("invalid inline arithmetic return");
  return raw.subarray(0,-ret.length);
}
function computedPrefix(g,target,arity,kernel){
  if(!kernel)_r13g2_fail("missing computed guard kernel");
  if(kernel.outputRegister!==undefined){
    const suffix=target==="x86_64-sysv"?Buffer.from([0x48,0x83,0xf8,0]):
      target==="armv7m-thumb"?bytes16(0xf1bc,0x0f00):Buffer.alloc(0);
    return {bytes:Buffer.concat([arithmeticPrefix(kernel,target),suffix]),instructions:kernel.instructions-1+(suffix.length?1:0),
      cost:kernel.cost-1+(suffix.length?1:0),...(target==="riscv32-ilp32"?{registers:[31,0]}:{})};
  }
  const abi=machineTarget(target),args=abi.arguments.slice(0,arity),raw=Buffer.from(kernel.bytes);
  let before,after,ret,frame,traffic,overhead,registers;
  if(target==="x86_64-sysv"){
    frame=Math.ceil(arity*8/16)*16;traffic=arity;
    const store=(r,i)=>Buffer.from([rex(r,4),0x89,0x44|((r&7)<<3),0x24,i*8]),
      load=(r,i)=>Buffer.from([rex(r,4),0x8b,0x44|((r&7)<<3),0x24,i*8]);
    before=Buffer.concat([Buffer.from([0x48,0x83,0xec,frame]),...args.map(store)]);
    after=Buffer.concat([Buffer.from([0x48,0x83,0xf8,0]),...args.map(load),Buffer.from([0x48,0x8d,0x64,0x24,frame])]);
    ret=Buffer.from([0xc3]);overhead=2*arity+3;
  }else if(target==="armv7m-thumb"){
    frame=16;traffic=4;before=bytes16(0xb40f);after=bytes16(0x2800,0xbc0f);
    ret=bytes16(0x4770);overhead=3;
  }else if(target==="riscv32-ilp32"){
    frame=Math.ceil(arity*4/16)*16;traffic=arity;
    const sp=n=>((n&4095)<<20)|2<<15|2<<7|0x13,
      store=(r,i)=>{const off=i*4;return ((off>>5)<<25)|r<<20|2<<15|2<<12|(off&31)<<7|0x23;},
      load=(r,i)=>(i*4)<<20|2<<15|2<<12|r<<7|0x03;
    before=bytes32(sp(-frame),...args.map(store));
    after=bytes32(g.op==="lt"?0x00052fb3:0x00153f93,...args.map(load),sp(frame));
    ret=bytes32(0x00008067);overhead=2*arity+3;registers=[31,0];
  }else _r13g2_fail("unknown computed guard target");
  if(!raw.subarray(-ret.length).equals(ret))_r13g2_fail("invalid computed guard return");
  return {bytes:Buffer.concat([before,raw.subarray(0,-ret.length),after]),instructions:kernel.instructions-1+overhead,
    cost:kernel.cost-1+overhead+2*traffic,stackBytes:frame+(kernel.stackBytes??0),
    stackReads:traffic+(kernel.stackReads??0),stackWrites:traffic+(kernel.stackWrites??0),registers,...(target==="riscv32-ilp32"?{condition:1}:{})};
}
function prefix(guard,target,arity,guardKernels){
  if(guard.computed)return computedPrefix(guard,target,arity,guardKernels.get(guard.key));
  if(guard.op==="residue")return residuePrefix(guard,target,arity);
  const abi=machineTarget(target),a=abi.arguments[guard.left],b=guard.right.kind==="parameter"?abi.arguments[guard.right.index]:undefined,
    k=b===undefined?BigInt(guard.right.value):undefined;
  if(target==="x86_64-sysv"){
    if(k!==undefined&&k>=-2147483648n&&k<=2147483647n){
      const short=k>=-128n&&k<=127n;
      return {bytes:Buffer.concat([Buffer.from([rex(0,a),short?0x83:0x81,0xf8|(a&7)]),
        short?Buffer.from([Number(k)&255]):i32(Number(k))]),instructions:1};
    }
    const r=b??11,cmp=Buffer.from([rex(r,a),0x39,0xc0|((r&7)<<3)|(a&7)]);
    return {bytes:b===undefined?Buffer.concat([Buffer.from([0x49,0xbb]),i64(k),cmp]):cmp,instructions:b===undefined?2:1};
  }
  if(target==="armv7m-thumb"){
    if(k!==undefined&&k>=0n&&k<=255n)return {bytes:bytes16(0x2800|a<<8|Number(k)),instructions:1};
    const r=b??12,cmp=a<8&&r<8?0x4280|r<<3|a:0x4500|((a&8)<<4)|r<<3|(a&7);
    const c=b===undefined?thumbConstant(r,k):[],instructions=c.length?(c.length===1?1:c.length/2):0;
    return {bytes:bytes16(...c,cmp),instructions:instructions+1};
  }
  if(target==="riscv32-ilp32"){
    const r=b??(k===0n?0:31),c=b!==undefined||k===0n?Buffer.alloc(0):riscvConstant(r,k);
    return {bytes:c,instructions:c.length/4,registers:[a,r]};
  }
  _r13g2_fail("unknown target");
}
function thumbBranch(delta,cond){
  if(delta%2||delta<-(1<<20)||delta>=(1<<20))_r13g2_fail("Thumb branch range");
  // T3 conditional B.W has signed S:J2:J1:imm6:imm11:0.
  if(cond!==undefined)return bytes16(0xf000|((delta>>20&1)<<10)|cond<<6|(delta>>12&63),
    0x8000|((delta>>18&1)<<13)|((delta>>19&1)<<11)|(delta>>1&2047));
  // T4 unconditional B.W uses complemented J1/J2.
  const s=delta>>24&1,j1=1^(s^(delta>>23&1)),j2=1^(s^(delta>>22&1));
  return bytes16(0xf000|s<<10|(delta>>12&1023),0x9000|j1<<13|j2<<11|(delta>>1&2047));
}
function rvBranch(a,b,funct,delta){
  if(delta%2||delta< -4096||delta>4094)_r13g2_fail("RISC-V branch range");
  return bytes32(((delta>>12&1)<<31)|((delta>>5&63)<<25)|b<<20|a<<15|funct<<12|((delta>>1&15)<<8)|((delta>>11&1)<<7)|0x63);
}
function rvJump(delta){
  if(delta%2||delta< -1048576||delta>1048574)_r13g2_fail("RISC-V jump range");
  return bytes32(((delta>>20&1)<<31)|((delta>>1&1023)<<21)|((delta>>11&1)<<20)|((delta>>12&255)<<12)|0x6f);
}
// Every edge is forward. Lay out from the end so all destination
// distances are known before choosing a shortest encodable transfer.
// Changing an earlier block cannot affect a previously selected edge.
export function encodeMachineControl(plan,kernels,target,{compact=true,guardKernels=new Map(),observationKernels=[]}={}){
  const locations=new Map(),parts=[],pathCosts=new Map(),shortCosts=new Map();
  let offset=0,instructions=0,cost=0,guardStack=0,guardReads=0,guardWrites=0;
  if(observationKernels.length!==(plan.observations?.length??0))_r13g2_fail("missing shared observations");
  const observations=new Map((plan.observations??[]).map((o,i)=>[o,observationKernels[i]])),
    observationAt=plan.observationAt??new Map([[plan.root,plan.observations??[]]]);
  function prefixBlock(n,block){
    const kernels=(observationAt.get(n)??[]).map(o=>observations.get(o));
    let extra=0;
    for(const k of kernels){instructions+=k.instructions-1;cost+=k.cost-1;extra+=k.cost-1;}
    pathCosts.set(n,pathCosts.get(n)+extra);shortCosts.set(n,shortCosts.get(n)+extra);
    return Buffer.concat([...kernels.map(k=>arithmeticPrefix(k,target)),block]);
  }
  for(let i=plan.order.length-1;i>=0;i--){
    const n=plan.order[i];
    if(n.kind==="leaf"){
      const k=kernels.get(n);pathCosts.set(n,k.cost);shortCosts.set(n,k.cost);
      const block=prefixBlock(n,k.bytes);offset-=block.length;locations.set(n,offset);
      parts.push(block);instructions+=k.instructions;cost+=k.cost;continue;
    }
    const p=prefix(n.guard,target,plan.domain.box.size,guardKernels),next=plan.order[i+1],
      fall=next===n.no?"no":next===n.yes?"yes":undefined,inverted=fall==="yes",
      dest=locations.get(inverted?n.no:n.yes),other=locations.get(n.no);
    guardStack=Math.max(guardStack,p.stackBytes??0);guardReads+=p.stackReads??0;guardWrites+=p.stackWrites??0;
    let jump=Buffer.alloc(0),branch,counts;
    if(target==="x86_64-sysv"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta<=127?Buffer.from([0xeb,delta]):Buffer.concat([Buffer.from([0xe9]),i32(delta)]);
      }
      const cond=(p.condition??(n.guard.op==="lt"?0x8c:0x84))^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta<=127?Buffer.from([cond-16,delta]):Buffer.concat([Buffer.from([0x0f,cond]),i32(delta)]);
      counts=fall?1:2;
    }else if(target==="armv7m-thumb"){
      if(!fall){
        const delta=other-offset;
        jump=compact&&delta-2<=2046?bytes16(0xe000|((delta-2)>>1&2047)):thumbBranch(delta);
      }
      const cond=(p.condition??(n.guard.op==="lt"?11:0))^(inverted?1:0),delta=dest-offset+jump.length;
      branch=compact&&delta-2<=254?bytes16(0xd000|cond<<8|((delta-2)>>1&255)):thumbBranch(delta,cond);
      counts=fall?1:2;
    }else{
      const [ra,rb]=p.registers,cond=(p.condition??(n.guard.op==="lt"?4:0))^(inverted?1:0);
      if(!fall)jump=rvJump(other-(offset-4));
      const delta=dest-offset+jump.length+4;
      if(compact&&delta<=4094){
        branch=rvBranch(ra,rb,cond,delta);counts=fall?1:2;
      }else{
        branch=Buffer.concat([rvBranch(ra,rb,cond^1,8),rvJump(delta)]);
        counts=fall?2:3;
      }
    }
    const local=(p.cost??p.instructions)+counts;
    pathCosts.set(n,local+Math.max(pathCosts.get(n.yes),pathCosts.get(n.no)));
    shortCosts.set(n,local+Math.min(shortCosts.get(n.yes),shortCosts.get(n.no)));
    const block=prefixBlock(n,Buffer.concat([p.bytes,branch,jump]));
    offset-=block.length;locations.set(n,offset);parts.push(block);
    instructions+=p.instructions+counts;cost+=(p.cost??p.instructions)+counts;
  }
  if(-offset>65536)_r13g2_fail("code exceeds machine verification byte budget");
  const ks=[...kernels.values()],all=[...ks,...guardKernels.values(),...observationKernels],peak=Math.max(...all.map(k=>k.peakRegisters??0));
  return {bytes:Buffer.concat(parts.reverse()),instructions,cost,pathCost:pathCosts.get(plan.root),shortPathCost:shortCosts.get(plan.root),peakRegisters:peak,
    abstractPeakRegisters:Math.max(...all.map(k=>k.abstractPeakRegisters??0)),
    stackBytes:Math.max(guardStack,...ks.map(k=>k.stackBytes??0)),stackReads:guardReads+Math.max(...ks.map(k=>k.stackReads??0)),
    stackWrites:guardWrites+Math.max(...ks.map(k=>k.stackWrites??0)),peakSlots:Math.max(...all.map(k=>k.peakSlots??0)),
    rematerializations:all.reduce((n,k)=>n+(k.rematerializations??0),0),schedule:"decision-dag"};
}

// --- merged from src/native-machine-targets.mjs (R10) ---
// ABI/ISA facts shared by extraction, independent verification, placement
// and agent discovery. No compiler or proof engine dependency.
export const machineArguments=Object.freeze([7,6,2,1,8,9]);
export const machineRegisters=Object.freeze([0,1,2,6,7,8,9,10,11]);
const rvArguments=Object.freeze([10,11,12,13,14,15,16,17]);
const rvRegisters=Object.freeze([...rvArguments,5,6,7,28,29,30,31]);
export const machineTargets=Object.freeze({
  "x86_64-sysv":Object.freeze({id:"x86_64-sysv",arguments:machineArguments,registers:machineRegisters,
    resultRegister:0,abiWidth:64,addressWidth:64,codeAlignment:1,stackAlignment:16,entryStackOffset:8,returnAddressBytes:8,
    maxStackBytes:0x7ffffff0,abi:"sysv-amd64-signed-i64-arguments/conditional-on-gs-requires"}),
  "armv7m-thumb":Object.freeze({id:"armv7m-thumb",arguments:Object.freeze([0,1,2,3]),registers:Object.freeze([0,1,2,3,12]),
    resultRegister:0,abiWidth:32,addressWidth:32,codeAlignment:2,stackAlignment:8,entryStackOffset:0,returnAddressBytes:0,
    maxStackBytes:4096,abi:"aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires"}),
  "riscv32-ilp32":Object.freeze({id:"riscv32-ilp32",arguments:rvArguments,registers:rvRegisters,
    resultRegister:10,abiWidth:32,addressWidth:32,codeAlignment:4,stackAlignment:16,entryStackOffset:0,returnAddressBytes:0,
    maxStackBytes:2032,abi:"riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires"})
});
export function machineTarget(id="x86_64-sysv"){
  if(!Object.hasOwn(machineTargets,id))throw new Error("Unknown machine target "+id);
  return machineTargets[id];
}
export function machineAssembly(target,symbol,bytes){
  const arm=target==="armv7m-thumb",rv=target==="riscv32-ilp32";
  return [...(arm?[".syntax unified",".thumb",".cpu cortex-m3"]:rv?['.option norvc','.attribute arch, "rv32im"']:[]),
    ".text",".globl "+symbol,".type "+symbol+(arm?", %function":", @function"),...(arm?[".thumb_func"]:rv?[".balign 4"]:[]),symbol+":",
    ...Array.from({length:Math.ceil(bytes.length/16)},(_,i)=>"  .byte "+Array.from(bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
    ".size "+symbol+", .-"+symbol,...(arm?[]:['.section .note.GNU-stack,"",@progbits']),""].join("\n");
}

// --- merged from src/native-machine-quotient.mjs (R10) ---
// A proved integer result Q=N/D need not execute division. Split D into
// 2^s * odd, multiply the numerator by the inverse of odd modulo 2^W,
// then shift s bits. The range proof ensures the remaining W-s bits
// encode the exact signed/unsigned Q. This also works when N itself
// overflows the selected machine word.
export function machineScale(scale,width){
  if(typeof scale!=="bigint"||scale<=0n)throw new Error("Invalid exact quotient scale");
  let odd=scale,shift=0;
  while(odd%2n===0n){odd/=2n;shift++;}
  if(shift>=width)throw new Error("Exact quotient exceeds machine word");
  return {odd,shift,bits:width-shift};
}
export function machineQuotientRange([lo,hi],scale){
  const floor=n=>n/scale-(n<0n&&n%scale!==0n?1n:0n);
  return [-floor(-lo),floor(hi)];
}
export function machineInverseOdd(odd,width){
  // Hensel lifting: each Newton step doubles correct low bits.
  let inverse=1n;
  for(let bits=1;bits<width;bits*=2)
    inverse=BigInt.asUintN(width,inverse*(2n-odd*inverse));
  return BigInt.asIntN(width,inverse);
}
// Signed input x belongs to a residue class iff its biased unsigned
// representation y=x+2^(W-1) belongs to the shifted class. For odd d,
// modular multiplication is a permutation: y=r+d*k in the unsigned
// interval exactly when inverse(d)*(y-r) mod 2^W <= floor((2^W-1-r)/d).
// Powers of two instead use the exact low bits.
export function machineResidueClass(modulus,residue,width){
  const size=1n<<BigInt(width),mod=(x,d)=>(x%d+d)%d;
  if(modulus<2n||modulus>=size||residue<0n||residue>=modulus)throw new Error("Invalid machine residue class");
  if((modulus&(modulus-1n))===0n)return {mask:modulus-1n,limit:residue};
  if(modulus%2n===0n)throw new Error("Expected coprime residue factors");
  const bias=size/2n,r=mod(residue+bias,modulus);
  return {offset:BigInt.asIntN(width,bias-r),inverse:machineInverseOdd(modulus,width),limit:(size-1n-r)/modulus};
}
// One common signed image serves every residue of the same odd modulus.
// For y=x+B, the unsigned image of y=r'+p*k is inv(p)*r'+k
// (mod 2^W). The class for r'=0 includes zero, hence bijectivity
// rules out any other interval wrapping through zero. The checked
// endpoint also provides a direct certificate for the chosen class.
export function machineResidueImage(modulus,residue,width){
  const size=1n<<BigInt(width),bias=size/2n;
  if(modulus<3n||modulus>=size||modulus%2n===0n||residue<0n||residue>=modulus)
    throw new Error("Invalid odd machine residue image");
  const coefficient=machineInverseOdd(modulus,width),shifted=(residue+bias)%modulus,
    lo=BigInt.asUintN(width,coefficient*shifted),hi=lo+(size-1n-shifted)/modulus+1n;
  if(BigInt.asUintN(width,coefficient*modulus)!==1n||hi>size)
    throw new Error("Invalid machine residue interval certificate");
  return {coefficient,constant:BigInt.asIntN(width,coefficient*bias+bias),lo:lo-bias,hi:hi-bias};
}
export function quotientArithmeticRoot(root,scale,width){
  const {odd}=machineScale(scale,width),inverse=machineInverseOdd(odd,width);
  return inverse===1n?root:{op:"mul",type:"int",args:[root,{op:"literal",type:"int",value:String(inverse)}]};
}
// Append exact-quotient finalization to a verified arithmetic candidate.
// Its existing ABI epilogue has already restored all private stack space.
export function finishMachineQuotient(candidate,target,width,interpretation,scale){
  if(scale===1n)return candidate;
  const {shift}=machineScale(scale,width),signed=interpretation==="signed",bytes=Buffer.from(candidate.bytes);
  let ret,tail=Buffer.alloc(0),instructions=0;
  if(target==="x86_64-sysv"){
    ret=Buffer.from([0xc3]);
    if(shift){
      tail=Buffer.from([...(width===64?[0x48]:[]),0xc1,signed?0xf8:0xe8,shift]);instructions++;
    }
    if(width===32&&signed){tail=Buffer.concat([tail,Buffer.from([0x48,0x63,0xc0])]);instructions++;}
  }else if(target==="armv7m-thumb"){
    ret=Buffer.from([0x70,0x47]);
    if(shift){tail=Buffer.alloc(2);tail.writeUInt16LE((signed?0x1000:0x0800)|(shift<<6));instructions++;}
  }else if(target==="riscv32-ilp32"){
    ret=Buffer.from([0x67,0x80,0,0]);
    if(shift){tail=Buffer.alloc(4);tail.writeUInt32LE(((signed?0x40000000:0)|(shift<<20)|0x55513)>>>0);instructions++;}
  }else throw new Error("Unknown quotient target");
  if(!bytes.subarray(-ret.length).equals(ret))throw new Error("Invalid arithmetic return");
  return {...candidate,bytes:Buffer.concat([bytes.subarray(0,-ret.length),tail,ret]),
    instructions:candidate.instructions+instructions,cost:candidate.cost+instructions};
}
