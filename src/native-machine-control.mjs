// A canonical ordered decision DAG over pure integer expressions. Arithmetic
// leaves use the existing exact polynomial kernel, including cancellation.
// Decisions compare original signed ABI inputs, never truncated intermediates.
import {machineTarget,machinePolynomial,polynomialIdentity,machineResultRange,machineResultFits,machineDomain,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {termExpression} from "./native-recurrence.mjs";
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
export function machineControlPlan(fn,target){
  const domain=machineDomain(fn,target),leaves=new Map(),branches=new Map(),memo=new WeakMap(),combinations=new Map();
  let serial=0,work=0;
  const guards=new Map(),discovered=new WeakMap(),priority=new Map();
  const earlier=(a,b)=>{
    const i=priority.get(a.key),j=priority.get(b.key);
    if(i!==undefined||j!==undefined)return (i??Infinity)<(j??Infinity);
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
  function predicate(op,a,b){
    // Reduce comparison to a canonical exact difference. Constant sign
    // and single-variable affine thresholds can be established without
    // executing an overflowing machine subtraction.
    if(op==="gt"||op==="lte")return op==="gt"?predicate("lt",b,a):ite(predicate("lt",b,a),no,yes);
    if(op==="gte"||op==="ne")return ite(predicate(op==="gte"?"lt":"eq",a,b),no,yes);
    const [terms]=machinePolynomial(fn,[operation("sub",[a.root,b.root])]),
      [lo,hi]=machineResultRange(fn,domain,terms);
    if(op==="lt"){if(hi<0n)return yes;if(lo>=0n)return no;}
    else if(op==="eq"){if(lo===0n&&hi===0n)return yes;if(lo>0n||hi<0n)return no;}
    else fail("unknown comparison "+op);
    const c=terms.find(t=>!t.powers.length)?.coefficient??0n,vars=terms.filter(t=>t.powers.length);
    const affine=vars.every(t=>t.powers.length===2&&t.powers[1]===1);
    if(affine&&vars.length===1){
      const [{powers:[i],coefficient:k}]=vars;
      if(op==="eq")return (-c)%k===0n?atom("eq",i,constant(-c/k)):no;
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
    if(!machineResultFits(machineResultRange(fn,domain,reduced),machineTarget(target).abiWidth,"signed"))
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
  const keys=[...guards.keys()].sort(),groups=new Map();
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

  function combine(op,args,comparison=false){
    const key=op+":"+args.map(n=>n.id).join(":");
    if(combinations.has(key))return combinations.get(key);
    tick();
    const g=ordered(args);
    let out;
    if(g){
      const a=combine(op,args.map(n=>withSide(n,g,true)),comparison),
        b=combine(op,args.map(n=>withSide(n,g,false)),comparison);
      // A comparison may introduce a new guard ordered before g.
      out=comparison?ite(branch(g,yes,no),a,b):branch(g,a,b);
    }else out=comparison?predicate(op,...args):leaf(operation(op,args.map(n=>n.root)));
    combinations.set(key,out);return out;
  }
  function expression(e){
    if(memo.has(e))return memo.get(e);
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
    }else if(discovered.has(e))result=discovered.get(e);
    else if(e.type==="int"&&isNativeArithmeticRegion(e))result=leaf(e);
    else if(e.op==="literal"&&e.type==="bool")result=e.value?yes:no;
    else if(e.op==="if"){
      const c=expression(e.args[0]);
      result=c.kind==="boolean"?expression(e.args[c.value?1:2]):ite(c,expression(e.args[1]),expression(e.args[2]));
    }else if(e.op==="and"||e.op==="or"){
      const c=expression(e.args[0]);
      result=c.kind==="boolean"&&(e.op==="and"?!c.value:c.value)?c:
        e.op==="and"?ite(c,expression(e.args[1]),no):ite(c,yes,expression(e.args[1]));
    }else{
      const args=(e.args??[]).map(expression);
      if(e.op==="not")result=ite(args[0],no,yes);
      else if(["add","sub","mul","neg"].includes(e.op))result=combine(e.op,args);
      else if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&e.args[0].type==="int")result=combine(e.op,args,true);
      else if(["eq","ne"].includes(e.op)&&e.args[0].type==="bool")
        result=e.op==="eq"?ite(args[0],args[1],ite(args[1],no,yes)):ite(args[0],ite(args[1],no,yes),args[1]);
      else fail("unsupported decision expression "+e.op);
    }
    memo.set(e,result);return result;
  }
  const original=expression(fn.body),order=topological(original),domains=new Map([[original,domain]]),aliases=new Map();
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
  const root=resolve(original),reachable=topological(root),
    decisions=reachable.filter(n=>n.kind==="branch"),results=reachable.filter(n=>n.kind==="leaf");
  if(!results.length||reachable.length!==decisions.length+results.length)fail("noninteger control result");
  const ranges=results.map(n=>machineResultRange(fn,domains.get(n),n.terms)),
    range=ranges.reduce(([l,h],[a,b])=>[min(l,a),max(h,b)]);
  return {root,decisions,leaves:results,order:[...decisions,...results],domains,domain,range,work,
    sourceDecisions:order.filter(n=>n.kind==="branch").length,sourceLeaves:order.filter(n=>n.kind==="leaf").length};
}
