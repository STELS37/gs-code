import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {validateNativeProgram, nativeArguments} from "./native-language.mjs";
import {evaluateNativeGraph} from "./native-expression-graph.mjs";

import {machineTarget} from "./native-machine-targets.mjs";
export {machineArguments,machineRegisters,machineTargets,machineTarget} from "./native-machine-targets.mjs";
export const signed64Min=-(1n<<63n),signed64Max=(1n<<63n)-1n;
export class MachineLoweringUnsupported extends Error {}
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
const min=xs=>xs.reduce((a,b)=>a<b?a:b),max=xs=>xs.reduce((a,b)=>a>b?a:b);
const literal=e=>e.op==="literal"&&e.type==="int"?BigInt(e.value):
  e.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;

// Pure total word expressions and conditionals share the native typed DAG.
const machineControlRegions=new WeakMap(),machineControlOperators=new Set(["literal","var","add","sub","mul","neg","if","and","or","not","eq","ne","lt","lte","gt","gte"]);
export function isMachineControlRegion(root){
  if(machineControlRegions.has(root))return machineControlRegions.get(root);
  const seen=new Set(),pending=[root];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(!["int","bool"].includes(e.type)||!machineControlOperators.has(e.op)){machineControlRegions.set(root,false);return false;}
    pending.push(...(e.args??[]));
  }
  machineControlRegions.set(root,true);return true;
}
export function machineFunction(input,name,target="x86_64-sysv"){
  const abi=machineTarget(target);
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)throw new Error("Unknown GS function "+name);
  if(fn.resultType!=="int"||fn.parameters.some(p=>p.type!=="int")||fn.parameters.length>abi.arguments.length||
     !isMachineControlRegion(fn.body))
    unsupported("Machine lowering currently supports pure integer ring and conditional functions with up to "+abi.arguments.length+" register arguments for "+abi.id);
  return {program,fn};
}

// The domain is a conservative box over representable ABI inputs. Each
// extracted inequality is a necessary consequence of a required conjunct.
// Ignoring a more complex predicate widens the box and cannot prove a false fit.
export function machineDomain(fn,target="x86_64-sysv"){
  const width=machineTarget(target).abiWidth,limit=1n<<BigInt(width-1);
  const box=new Map(fn.parameters.map(p=>[p.name,[-limit,limit-1n]]));
  const seen=new Set(),pending=[...fn.requires];let extracted=0;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(!["lt","lte","gt","gte","eq"].includes(e.op))continue;
    let [a,b]=e.args,op=e.op,k=literal(b);
    if(a.op!=="var"||k===undefined){
      [a,b]=[b,a];k=literal(b);op=({lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq"})[op];
    }
    if(a.op!=="var"||k===undefined||!box.has(a.name))continue;
    const [lo,hi]=box.get(a.name);
    box.set(a.name,[op==="gt"?max([lo,k+1n]):op==="gte"||op==="eq"?max([lo,k]):lo,
      op==="lt"?min([hi,k-1n]):op==="lte"||op==="eq"?min([hi,k]):hi]);extracted++;
  }
  if([...box.values()].some(([lo,hi])=>lo>hi))unsupported("Empty machine ABI input box");
  return {box,extracted};
}
export function machinePolynomial(fn,roots){
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)unsupported("Machine polynomial proof work exhausted");};
  const basis=createNativeIntegerBasis(fn.parameters.map(p=>p.name),tick);
  return roots.map(root=>basis.terms(basis.normalForm(root)));
}
export function polynomialIdentity(terms,width){
  const mask=width===undefined?undefined:(1n<<BigInt(width))-1n;
  return JSON.stringify(terms.map(({powers,coefficient})=>[powers.join(","),mask===undefined?coefficient:coefficient&mask])
    .filter(([,v])=>v!==0n).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([p,v])=>[p,v.toString()]));
}
function multiply(a,b){
  const xs=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];
  return [min(xs),max(xs)];
}
function power([lo,hi],n){
  const k=BigInt(n),a=lo**k,b=hi**k;
  return n%2?[a,b]:[lo<=0n&&hi>=0n?0n:min([a,b]),max([a,b])];
}
export function machineResultRange(fn,domain,terms){
  const ranges=fn.parameters.map(p=>domain.box.get(p.name));
  let lo=0n,hi=0n;
  for(const {powers,coefficient} of terms){
    let v=[coefficient,coefficient];
    for(let i=0;i<powers.length;i+=2){
      if(powers[i+1]>4096)unsupported("Machine range proof exponent exceeds work budget");
      v=multiply(v,power(ranges[powers[i]],powers[i+1]));
    }
    lo+=v[0];hi+=v[1];
  }
  return [lo,hi];
}
export function machineResultFits([lo,hi],width,interpretation){
  const limit=1n<<BigInt(width);
  return interpretation==="signed"?lo>=-(limit>>1n)&&hi<(limit>>1n):
    interpretation==="unsigned"?lo>=0n&&hi<limit:false;
}
// The machine ABI is a partial function over admitted signed 64-bit inputs.
// This helper enforces the original GS preconditions before host dispatch.
export function admitNativeMachineArguments(input,name,args,{target="x86_64-sysv"}={}){
  const {fn}=machineFunction(input,name,target),env=nativeArguments(fn,args),width=machineTarget(target).abiWidth,limit=1n<<BigInt(width-1);
  if([...env.values()].some(x=>x< -limit||x>=limit))throw new Error("GS machine ABI argument outside signed "+width+"-bit range");
  if(!evaluateNativeGraph(fn.requires,env).every(Boolean))throw new Error("GS precondition failed for "+name);
  return fn.parameters.map(p=>env.get(p.name));
}
