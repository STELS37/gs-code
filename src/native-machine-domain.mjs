import { createNativeIntegerBasis } from './native-polynomial.mjs';
import { nativeIntegerBox } from './native-arithmetic-cost.mjs';
import { validateNativeProgram, nativeArguments, nativeFunctionTotal } from './native-language.mjs';
import { evaluateNativeGraph, nativeExpressionObjectHash, shareNativeExpressionRoots, mapNativeExpressionGraph } from './native-expression-graph.mjs';
import { countedRecurrence, polynomialStateRecurrence } from './native-recurrence-state.mjs';
import { lowerScaledRecurrences } from './native-recurrence-scaled.mjs';
import { hashObject } from './snapshot.mjs';
import { typedRecordCoordinate, typedRecordCoordinates } from './native-record-buffer.mjs';
import { nativeChoiceCases, nativeRecordFields, isNativeInvocation, isNativeIteration, nativeSequenceElementType } from './native-values.mjs';
import { machineTarget } from './native-machine-control.mjs';
import { composeNativeTotalCalls } from './native-codegen.mjs';
import { createNativeCertificate, verifyNativeCertificate } from './native-proof.mjs';

export {machineArguments,machineRegisters,machineTargets,machineTarget} from "./native-machine-control.mjs";
export const signed64Min=-(1n<<63n),signed64Max=(1n<<63n)-1n;
export class MachineLoweringUnsupported extends Error {}
const unsupported=reason=>{throw new MachineLoweringUnsupported(reason);};
const min=xs=>xs.reduce((a,b)=>a<b?a:b),max=xs=>xs.reduce((a,b)=>a>b?a:b);

// Pure total word expressions and conditionals share the native typed DAG.
const machineControlRegions=new WeakMap(),machineControlOperators=new Set(["literal","var","add","sub","mul","neg","if","and","or","not","eq","ne","lt","lte","gt","gte","residue_eq"]);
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
// Dependency-sensitive lowering: a certificate is re-derived from the
// current typed step, not accepted from the compiler or a stale receipt.
const iterationLowerings=new WeakMap();
function lowerIterations(program,source){
  let plans=iterationLowerings.get(program);
  if(!plans){plans=new WeakMap();iterationLowerings.set(program,plans);}
  if(plans.has(source))return plans.get(source);
  const byName=new Map(program.functions.map(f=>[f.name,f])),iterations=[];
  const scaled=lowerScaledRecurrences(source.body,source.parameters,e=>{
    const step=byName.get(e.callee),recurrence=countedRecurrence(step);
    if(!recurrence)return;
    const state=recurrence.schema==="gs-code/affine-state-recurrence-v1",
      polynomial=state&&!recurrence.events?polynomialStateRecurrence(recurrence):undefined,
      periodic=state&&!recurrence.events&&!polynomial&&recurrence.period!==undefined;
    if(state&&(recurrence.events?!recurrence.events.staticPhases&&!recurrence.events.oneCrossing&&!recurrence.events.cycles&&!recurrence.events.phaseKey:!polynomial&&!periodic))return;
    iterations.push(Object.freeze({step:step.name,stepHash:step.semanticHash,
      ...(state?{kind:"affine-state",width:recurrence.width,
        degree:recurrence.events?Math.max(0,...recurrence.events.nodes.filter(n=>n.kernel).map(n=>n.kernel.nilpotentDepth??0),
          ...(recurrence.events.cycleKernels??[]).map(n=>n.nilpotentDepth??0)):recurrence.nilpotentDepth,
        ...(recurrence.events?recurrence.events.staticPhases||recurrence.events.oneCrossing?
          {representation:recurrence.events.staticPhases?"clock-event-phases":"proved-single-crossing",
            phaseCount:recurrence.events.staticPhases?.length??2}:
          {representation:recurrence.events.phaseKey?"proved-dynamic-event-composition":"proved-control-block-residue",
            ...(recurrence.events.phaseKey?{phaseIdentity:recurrence.events.phaseKey}:{})}:{}),
        ...(recurrence.observables?{operatorWidth:recurrence.rows.length,representation:"polynomial-observables"}:{}),
        ...(periodic?{representation:"proved-operator-period",period:recurrence.period,transient:recurrence.transient}:{})}:
        {degree:recurrence.degree,denominator:String(recurrence.denominator)}),identity:recurrence.key}));
    return recurrence;
  });
  let result={fn:source,scale:1n};
  if(scaled?.root&&iterations.length){
    const body=shareNativeExpressionRoots([scaled.root])[0];
    result={fn:Object.freeze({...source,body}),scale:scaled.scale,iterations:Object.freeze(iterations),
      executionHash:hashObject(["gs-code/recurrence-lowering-v1",String(scaled.scale),nativeExpressionObjectHash(body)])};
  }
  Object.freeze(result);plans.set(source,result);return result;
}
const callLowerings=new WeakMap();
function machineCalls(program,source){
  let entries=callLowerings.get(program);
  if(!entries){entries=new WeakMap();callLowerings.set(program,entries);}
  if(entries.has(source))return entries.get(source);
  const seen=new Set(),pending=[source.body,...source.requires];
  let hasCalls=false;
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="call"){hasCalls=true;break;}
    pending.push(...(e.args??[]));
  }
  let result={fn:source};
  if(hasCalls){
    const composed=composeNativeAdmittedCalls(program,source.name,{allowIterations:true});
    if(composed.status!=="equivalent")unsupported("Machine call composition: "+composed.reason);
    result={fn:Object.freeze({...source,body:composed.body,requires:Object.freeze(composed.requires)}),
      callComposition:Object.freeze({method:composed.admission?"admitted-typed-dag-substitution-v1":"total-typed-dag-substitution-v1",
        ...(composed.admission?{admission:composed.admission}:{}),specializations:composed.calls,
        reused:composed.reused,dependencies:Object.freeze(composed.dependencies.map(Object.freeze)),
        executionHash:composed.executionHash})};
  }
  Object.freeze(result);entries.set(source,result);return result;
}
const fixedLowerings=new WeakMap(),fixedOperators=new Set(["record","field","variant","is_case","case_get","ints","seq","ints_len","seq_len",
  "ints_get","seq_get","ints_concat","seq_concat","ints_set","seq_set"]);
// The physical ABI is the canonical fixed value coordinate sequence,
// not the source spelling or the order of fields in an expression.
// Every lane is a signed word; boolean and choice-tag admission is
// part of the projected function's exact input domain.
export function nativeMachineInputLayout(fn){
  if(!fn.parameters.every(p=>hasFixedCoordinates(p.type)))return;
  const rows=fn.parameters.flatMap(p=>coordinates(p.type).map(c=>({
    parameter:p.name,path:c.path,type:c.type,...(c.maxTag===undefined?{}:{maxTag:c.maxTag})
  })));
  return Object.freeze(rows.map((c,i)=>Object.freeze({...c,ordinal:i,
    lane:fn.parameters.every(p=>p.type==="int")?c.parameter:"gs_abi_"+i})));
}
export function packNativeMachineArguments(input,name,args,{target="x86_64-sysv"}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name),
    abi=machineTarget(target);
  if(!fn)throw Error("Unknown GS function "+name);
  const layout=nativeMachineInputLayout(fn);
  if(!layout||layout.length>abi.arguments.length)unsupported("Machine fixed argument coordinate extent");
  const values=nativeArguments(fn,args),types=new Map(fn.parameters.map(p=>[p.name,p.type])),
    limit=1n<<BigInt(abi.abiWidth-1);
  const lanes=layout.map(c=>{
    const v=typedRecordCoordinate(values.get(c.parameter),types.get(c.parameter),c.path),
      n=v===undefined?0n:typeof v==="boolean"?BigInt(v):BigInt(v);
    if(n< -limit||n>=limit)unsupported("Machine argument coordinate does not fit "+c.parameter+"."+c.path.join("."));
    return n;
  });
  return {layout,lanes};
}
function fixedMachineBindings(fn){
  const layout=nativeMachineInputLayout(fn);
  if(!layout)return;
  const parameters=layout.map(c=>Object.freeze({name:c.lane,type:"int"})),
    bindings=new Map(),admission=[],literal=n=>({op:"literal",type:"int",value:String(n)}),
    operation=(op,a,b)=>({op,type:"bool",args:[a,b]});
  let i=0;
  for(const p of fn.parameters){
    const rows=coordinates(p.type),raw=rows.map(c=>{
      const v={op:"var",type:"int",name:parameters[i++].name};
      if(c.type==="bool"||c.maxTag!==undefined){
        admission.push(operation("gte",v,literal(0)),operation("lte",v,literal(c.maxTag??1)));
      }
      return c.type==="bool"?operation("ne",v,literal(0)):v;
    });
    const indices=new Map(rows.map((c,i)=>[JSON.stringify(c.path),i]));
    const leaves=rows.map((c,i)=>{
      let type=p.type,value=raw[i],prefix=[];
      for(let j=0;j<c.path.length;j++){
        const key=c.path[j];
        if(key==="$tag")break;
        if(key==="$case"){
          const name=c.path[++j],cases=nativeChoiceCases(type),ordinal=cases.findIndex(x=>x.name===name),
            tag=raw[indices.get(JSON.stringify([...prefix,"$tag"]))];
          value={op:"if",type:c.type,args:[operation("eq",tag,literal(ordinal)),value,
            c.type==="bool"?{op:"literal",type:"bool",value:false}:literal(0)]};
          type=cases[ordinal].type;prefix.push("$case",name);
        }else{
          type=nativeRecordFields(type).find(f=>f.name===key).type;prefix.push(key);
        }
      }
      return value;
    });
    bindings.set(p.name,projection(p.type,leaves));
  }
  return {layout,parameters:Object.freeze(parameters),bindings,admission};
}
export function nativeMachineOutputLayout(fn){
  if(!hasFixedCoordinates(fn.resultType))return;
  return Object.freeze(coordinates(fn.resultType).map((c,i)=>Object.freeze({...c,ordinal:i})));
}
function machineFixedValues(fn,observation){
  let entries=fixedLowerings.get(fn);
  if(!entries){entries=new Map();fixedLowerings.set(fn,entries);}
  if(entries.has(observation))return entries.get(observation);
  const observed=observation!==undefined,output=observed?nativeMachineOutputLayout(fn)?.[observation]:undefined;
  if(observed&&(!Number.isSafeInteger(observation)||observation<0||!output))unsupported("Machine result coordinate does not exist");
  let result={fn};
  const structured=fn.parameters.some(p=>p.type!=="int");
  if((fn.resultType==="int"||observed)&&fn.parameters.every(p=>hasFixedCoordinates(p.type))&&
    (observed||structured||![fn.body,...fn.requires].every(isMachineControlRegion))){
    const seen=new Set(),pending=[fn.body,...fn.requires];
    let structures=0;
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(fixedOperators.has(e.op)||e.type==="text")structures++;
      pending.push(...(e.args??[]));
    }
    if(structures||structured||observed){
      try{
        const physical=fixedMachineBindings(fn),
          values=projectFixedNativeExpressions([fn.body,...fn.requires],physical.bindings),
          value=values[0].leaves[observed?observation:0],
          projectedRequires=values.slice(1).map(v=>v.leaves[0]),requires=[...physical.admission,...projectedRequires],
          body=value?.type==="bool"?{op:"if",type:"int",args:[value,{op:"literal",type:"int",value:"1"},{op:"literal",type:"int",value:"0"}]}:value;
        if(body?.type==="int"&&requires.every(e=>e?.type==="bool")&&
          [body,...requires].every(isMachineControlRegion)){
          const executionHash=hashObject(["gs-code/fixed-machine-coordinates-v1",
            ...(structured?[physical.layout]:[]),...(observed?[output]:[]),[body,...requires].map(nativeExpressionObjectHash)]);
          result={fn:Object.freeze({...fn,parameters:physical.parameters,resultType:"int",body,requires:Object.freeze(requires)}),
            fixedProjection:Object.freeze({method:"fixed-coordinate-substitution-v1",structuralNodes:structures,
              ...(structured?{inputLayout:physical.layout}:{}),...(observed?{outputCoordinate:output}:{}),executionHash})};
        }
      }catch(error){
        if(!(error instanceof NativeFixedProjectionUnsupported)&&!(error instanceof RangeError&&/Maximum call stack/.test(error.message)))throw error;
      }
    }
  }
  Object.freeze(result);entries.set(observation,result);return result;
}
export function machineFunction(input,name,target="x86_64-sysv",{observation}={}){
  const abi=machineTarget(target);
  const program=validateNativeProgram(input),source=program.functions.find(f=>f.name===name);
  if(!source)throw new Error("Unknown GS function "+name);
  const {fn:composed,callComposition}=machineCalls(program,source),
    {fn:scalar,fixedProjection}=machineFixedValues(composed,observation),
    {fn,iterations,executionHash:recurrenceHash,scale=1n}=isMachineControlRegion(scalar.body)?{fn:scalar}:lowerIterations(program,scalar);
  const composedHash=callComposition?hashObject(["gs-code/machine-composition-v1",callComposition.executionHash,recurrenceHash??null]):recurrenceHash;
  const executionHash=fixedProjection?hashObject(["gs-code/machine-fixed-composition-v1",composedHash??null,fixedProjection.executionHash]):composedHash;
  if(observation!==undefined&&!fixedProjection?.outputCoordinate||fn.resultType!=="int"||fn.parameters.some(p=>p.type!=="int")||fn.parameters.length>abi.arguments.length||
     !isMachineControlRegion(fn.body))
    unsupported("Machine lowering currently supports pure integer ring, conditional and proved polynomial recurrence functions with up to "+abi.arguments.length+" register arguments for "+abi.id);
  return {program,fn,iterations,executionHash,scale,callComposition,fixedProjection};
}

// The domain is a conservative box over representable ABI inputs. Each
// extracted inequality is a necessary consequence of a required conjunct.
// Ignoring a more complex predicate widens the box and cannot prove a false fit.
export function machineDomain(fn,target="x86_64-sysv"){
  const width=machineTarget(target).abiWidth,limit=1n<<BigInt(width-1);
  const {box,extracted,empty}=nativeIntegerBox(fn,[-limit,limit-1n]);
  if(empty)unsupported("Empty machine ABI input box");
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

// --- merged from src/native-call-admission.mjs (R10) ---
// Admitted call substitution is a semantic projection of the existing
// typed program, not a second evaluator. Total calls use the ordinary
// linker; a partial helper is specialized only after the native proof
// kernel establishes the original caller's complete call-safety domain.

const cache=new WeakMap();
function remember(entries,key,result){
  // Results are compiler evidence. A caller retaining a receipt must
  // not be able to replace the graph later consumed by the verifier.
  const value=Object.freeze({...result,
    ...(result.requires?{requires:Object.freeze([...result.requires])}:{}),
    ...(result.dependencies?{dependencies:Object.freeze(result.dependencies.map(d=>Object.freeze({...d})))}:{})});
  entries.set(key,value);return value;
}
function closure(program,name){
  const functions=new Map(program.functions.map(f=>[f.name,f])),reachable=new Set(),seen=new Set(),pending=[name];
  while(pending.length){
    const current=pending.pop();
    if(reachable.has(current))continue;
    const fn=functions.get(current);
    if(!fn)throw Error("Unknown GS call dependency "+current);
    reachable.add(current);
    const expressions=[fn.body,...fn.requires];
    while(expressions.length){
      const e=expressions.pop();if(seen.has(e))continue;seen.add(e);
      if(isNativeInvocation(e)){
        // Recurrence substitution has its own definedness theorem. Do
        // not widen a step's contract using a direct-call certificate.
        if(isNativeIteration(e)&&!nativeFunctionTotal(program,e.callee))
          return {status:"unknown",reason:"partial-iteration:"+e.callee};
        pending.push(e.callee);
      }
      expressions.push(...(e.args??[]));
    }
  }
  return {status:"ready",functions:program.functions.filter(f=>reachable.has(f.name))};
}
function project(program,functions,name,admitted){
  return validateNativeProgram({schema:program.schema,functions:functions.map(f=>({
    name:f.name,parameters:f.parameters,resultType:f.resultType,body:f.body,
    requires:admitted&&f.name!==name?[]:f.requires,ensures:[]
  }))});
}
export function composeNativeAdmittedCalls(input,name,{allowIterations=false,maxWork=20000}={}){
  const program=validateNativeProgram(input);
  let entries=cache.get(program);
  if(!entries){entries=new Map();cache.set(program,entries);}
  const key=JSON.stringify([name,allowIterations,maxWork]);
  if(entries.has(key))return entries.get(key);
  const total=composeNativeTotalCalls(program,name,{allowIterations,maxWork});
  if(total.status==="equivalent"||!total.reason?.startsWith("partial-callee:")){
    return remember(entries,key,total);
  }
  const reachable=closure(program,name);
  if(reachable.status!=="ready")return reachable;
  // Postconditions are observations, not execution requirements. The
  // proof goal is call safety, not whether unrelated declared assertions
  // are true. Every reachable original body and requirement is retained.
  const safety=project(program,reachable.functions,name,false);
  const proof=createNativeCertificate(safety,name,{timeoutMs:Infinity,maxWork:100000});
  if(proof.status!=="call-safe"){
    const result={status:"unknown",reason:"call-admission-"+proof.status,
      ...(proof.reason?{detail:proof.reason}:{})};
    return remember(entries,key,result);
  }
  const checked=verifyNativeCertificate(safety,name,proof.certificate,{timeoutMs:Infinity,maxWork:200000});
  if(checked.status!=="verified"||checked.claim!=="call-safe")
    return {status:"unknown",reason:"call-admission-certificate-not-established"};
  // This private residual program is never published as a new GS program.
  // Only the chosen entry's return graph is extracted. Its input contract
  // is unchanged; the proved source domain justifies the substitution.
  const residual=project(program,reachable.functions,name,true),
    composed=composeNativeTotalCalls(residual,name,{allowIterations,maxWork});
  if(composed.status!=="equivalent")return composed;
  const dependencies=reachable.functions.filter(f=>f.name!==name)
    .map(f=>({name:f.name,semanticHash:f.semanticHash})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  const admission=Object.freeze({method:"checked-native-call-safety-v1",
    obligationHash:checked.obligationHash,claim:checked.claim,
    ...(checked.branches===undefined?{}:{branches:checked.branches}),
    ...(checked.steps===undefined?{}:{steps:checked.steps})});
  const result={...composed,dependencies,admission,
    executionHash:hashObject(["gs-code/admitted-call-composition-v1",dependencies,admission.obligationHash,composed.executionHash])};
  return remember(entries,key,result);
}

// --- Merged from src/native-machine-domain.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// A single structural projection for scalar machine graphs, exact wide
// integer slots, and packed record coordinates. Products and tagged
// sums are mathematical views of leaves; no intermediate object needs
// to be allocated merely to select a field or an active case.
export class NativeFixedProjectionUnsupported extends Error{}
const fail=message=>{throw new NativeFixedProjectionUnsupported("GS fixed coordinates: "+message);};
const scalar=t=>t==="int"||t==="bool";

// Fixed structured values use the very same canonical physical
// coordinates as packed record regions. Only the representation of an
// integer coordinate differs: a signed, finite limb slot.
const coordinateCache=new Map();
export const pathKey=path=>JSON.stringify(path);
function fixedCoordinates(type){
  if(coordinateCache.has(type))return coordinateCache.get(type);
  const raw=typedRecordCoordinates(type),rows=raw?.every(c=>scalar(c.type)&&!c.spanRole)?
    Object.freeze(raw.map(c=>Object.freeze({...c,path:Object.freeze(c.path)}))):undefined,
    result=rows?{rows,index:new Map(rows.map((c,i)=>[pathKey(c.path),i]))}:undefined;
  if(coordinateCache.size>=256)coordinateCache.delete(coordinateCache.keys().next().value);
  coordinateCache.set(type,result);return result;
}
export const hasFixedCoordinates=type=>!!fixedCoordinates(type);
export function coordinates(type){
  const plan=fixedCoordinates(type);if(!plan)fail("no fixed integer coordinates for "+type);
  return plan.rows;
}
export const projection=(type,leaves)=>({type,leaves});
const scalarProjection=e=>projection(e.type,[e]);
const term=(op,type,...args)=>({op,type,args});
const int=n=>({op:"literal",type:"int",value:String(n)});
const bool=value=>({op:"literal",type:"bool",value});
const defaultLeaf=type=>type==="int"?int(0):bool(false);
function expression(v){
  if(!scalar(v.type))fail("expected scalar integer projection");
  return v.leaves[0];
}
function coordinate(v,path){
  const i=fixedCoordinates(v.type)?.index.get(pathKey(path));
  if(i===undefined)fail("unknown fixed value coordinate");
  return v.leaves[i];
}
const productDemands=new WeakMap();
function part(v,prefix,type){
  if(v.productChoice){
    const key=pathKey(prefix),prior=productDemands.get(v);
    if(prior?.has(key))return prior.get(key);
    const {condition,a,b}=v.productChoice,value=select(condition,part(a,prefix,type),part(b,prefix,type));
    const demands=prior??new Map();demands.set(key,value);if(!prior)productDemands.set(v,demands);
    return value;
  }
  if(v.product){
    if(!prefix.length)return v;
    const child=v.product.get(prefix[0]);
    if(!child)fail("unknown product field");
    return prefix.length===1?child:part(child,prefix.slice(1),type);
  }
  return projection(type,coordinates(type).map(c=>coordinate(v,[...prefix,...c.path])));
}
function select(c,a,b){
  if(a.type!==b.type)fail("inconsistent fixed value selection");
  if(a===b)return a;
  if(c.op==="literal"&&c.type==="bool")return c.value?a:b;
  if(a.sequence||b.sequence){
    if(!a.sequence||!b.sequence)fail("inconsistent finite sequence selection");
    return sequenceView(a.type,"choice",{condition:c,a,b},scalarSelect(c,a.length,b.length),
      a.uniform&&a.uniform===b.uniform?a.uniform:undefined);
  }
  if(a.product||b.product||a.productChoice||b.productChoice){
    if(!nativeRecordFields(a.type))fail("inconsistent product selection");
    return {type:a.type,productChoice:{condition:c,a,b}};
  }
  if(a.variant||b.variant||a.variantChoice||b.variantChoice){
    if(!nativeChoiceCases(a.type))fail("inconsistent alternative selection");
    return {type:a.type,variantChoice:{condition:c,a,b}};
  }
  return projection(a.type,a.leaves.map((x,i)=>x===b.leaves[i]?x:scalarSelect(c,x,b.leaves[i])));
}
function tagTest(value,name){
  if(value.variant)return bool(value.variant.name===name);
  if(value.variantChoice){
    const {condition,a,b}=value.variantChoice;
    return scalarSelect(condition,tagTest(a,name),tagTest(b,name));
  }
  const ordinal=nativeChoiceCases(value.type)?.findIndex(c=>c.name===name);
  if(ordinal===undefined||ordinal<0)fail("unknown fixed choice tag");
  // A known tag is an exact coordinate fact, so its guard can be
  // discharged before a backend examines the unused branch.
  return integerBinary("eq",coordinate(value,["$tag"]),int(ordinal));
}
function caseValue(value,name,fallback){
  if(value.variant)return value.variant.name===name?value.variant.payload:fallback;
  if(value.variantChoice){
    const {condition,a,b}=value.variantChoice;
    return select(condition,caseValue(a,name,fallback),caseValue(b,name,fallback));
  }
  return select(tagTest(value,name),part(value,["$case",name],fallback.type),fallback);
}
const equalityMemo=new WeakMap();
function equalProjection(a,b){
  if(a===b)return bool(true);
  let cache=equalityMemo.get(a);if(!cache){cache=new WeakMap();equalityMemo.set(a,cache);}
  if(cache.has(b))return cache.get(b);
  const value=compareProjection(a,b);cache.set(b,value);return value;
}
function compareProjection(a,b){
  if(a===b)return bool(true);
  if(scalar(a.type))return term("eq","bool",expression(a),expression(b));
  if(a.sequence||b.sequence)return equalFiniteSequences(a,b);
  const fields=nativeRecordFields(a.type),and=xs=>xs.reduce((x,y)=>term("and","bool",x,y),bool(true));
  if(fields)return and(fields.map(f=>equalProjection(part(a,[f.name],f.type),part(b,[f.name],f.type))));
  const cases=nativeChoiceCases(a.type);
  if(!cases)fail("equality needs fixed integer coordinates");
  if(a.variantChoice){
    const {condition,a:x,b:y}=a.variantChoice;
    return scalarSelect(condition,equalProjection(x,b),equalProjection(y,b));
  }
  if(b.variantChoice){
    const {condition,a:x,b:y}=b.variantChoice;
    return scalarSelect(condition,equalProjection(a,x),equalProjection(a,y));
  }
  if(a.variant&&b.variant)return a.variant.name!==b.variant.name?bool(false):
    equalProjection(a.variant.payload,b.variant.payload);
  if(a.variant||b.variant)fail("inconsistent alternative projection");
  return and([term("eq","bool",coordinate(a,["$tag"]),coordinate(b,["$tag"])),...cases.map(c=>
    term("or","bool",term("not","bool",tagTest(a,c.name)),
      equalProjection(part(a,["$case",c.name],c.type),part(b,["$case",c.name],c.type))))]);
}

// Local finite sequences are immutable coordinate views. A concatenation
// or replacement never creates an array of copied scalar expressions.
// Only a requested length or element contributes a machine graph.
const finiteReads=new WeakMap(),intern=e=>shareNativeExpressionRoots([e])[0];
function literalInteger(e){
  if(e?.op==="literal"&&e.type==="int")return BigInt(e.value);
  if(e?.op==="neg"&&e.args[0].op==="literal")return -BigInt(e.args[0].value);
}
function scalarSelect(c,a,b){
  if(a===b)return a;
  if(c.op==="literal"&&c.type==="bool")return c.value?a:b;
  return intern(term("if",a.type,c,a,b));
}
function integerBinary(op,a,b){
  const x=literalInteger(a),y=literalInteger(b);
  if(x!==undefined&&y!==undefined){
    if(op==="add"||op==="sub")return intern(int(op==="add"?x+y:x-y));
    return bool(op==="eq"?x===y:op==="lt"?x<y:op==="gt"?x>y:op==="gte"?x>=y:op==="lte"?x<=y:false);
  }
  return intern(term(op,op==="add"||op==="sub"?"int":"bool",a,b));
}
function both(a,b){
  if(a===b)return a;
  if(a.op==="literal")return a.value?b:a;
  if(b.op==="literal")return b.value?a:b;
  return intern(term("and","bool",a,b));
}
function sequenceView(type,kind,data,length,uniform){
  // Bounds describe the logical extent, not allocated cells. Keep them
  // exact even for exponentially shared concatenations.
  const bound=kind==="literal"?BigInt(data.items.length):
    kind==="concat"?data.a.bound+data.b.bound:
    kind==="choice"?(data.a.bound>data.b.bound?data.a.bound:data.b.bound):data.base.bound;
  const sample=kind==="literal"?data.items[0]:kind==="set"?data.item:
    kind==="slice"?data.base.sample:data.a.sample??data.b.sample;
  return {type,sequence:{kind,...data},length:intern(length),uniform,bound,sample};
}
function finiteRead(view,index,fallback,budget={remaining:20000}){
  if(!view.sequence||(view.type==="text"?"int":nativeSequenceElementType(view.type))!==fallback.type)fail("invalid finite sequence demand");
  index=intern(index);
  let byIndex=finiteReads.get(view);
  if(!byIndex){byIndex=new WeakMap();finiteReads.set(view,byIndex);}
  let byFallback=byIndex.get(index);
  if(!byFallback){byFallback=new WeakMap();byIndex.set(index,byFallback);}
  if(byFallback.has(fallback))return byFallback.get(fallback);
  if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
  const result=readFinite(view,index,fallback,budget);
  byFallback.set(fallback,result);return result;
}
function readFinite(view,index,fallback,budget){
  const v=view.sequence,i=literalInteger(index),length=literalInteger(view.length);
  if(i!==undefined&&(i<0n||length!==undefined&&i>=length))return fallback;
  if(v.kind==="external")return scalarProjection(v.read(index,expression(fallback)));
  if(view.uniform){
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length));
    return select(valid,view.uniform,fallback);
  }
  if(v.kind==="literal"||v.kind==="text-literal"){
    const size=v.kind==="literal"?v.items.length:v.text.length,
      item=j=>v.kind==="literal"?v.items[j]:scalarProjection(int(v.text.charCodeAt(j)));
    if(i!==undefined)return item(Number(i))??fallback;
    if(!size)return fallback;
    if(v.kind==="text-literal"){
      // A text literal denotes an exact finite function of its UTF-16
      // coordinate. Distinct equality cases have no overlapping domain,
      // and the unchanged fallback covers every other mathematical index.
      // Keep that canonical coordinate form when proving native text
      // observations, rather than introducing an independent tree of
      // overlapping interval refinements around every literal read.
      let value=fallback;
      for(let j=0;j<size;j++){
        if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
        value=select(integerBinary("eq",index,int(j)),item(j),value);
      }
      return value;
    }
    // Balanced decisions avoid a linear chain for an unknown index.
    function choose(lo,hi){
      if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
      if(hi-lo===1)return item(lo);
      const mid=lo+Math.floor((hi-lo)/2);
      return select(integerBinary("lt",index,int(mid)),choose(lo,mid),choose(mid,hi));
    }
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length));
    return select(valid,choose(0,size),fallback);
  }
  if(v.kind==="choice")return select(v.condition,finiteRead(v.a,index,fallback,budget),finiteRead(v.b,index,fallback,budget));
  if(v.kind==="concat"){
    const first=integerBinary("lt",index,v.a.length),shifted=integerBinary("sub",index,v.a.length);
    if(first.op==="literal")return first.value?finiteRead(v.a,index,fallback,budget):finiteRead(v.b,shifted,fallback,budget);
    // A repeated view has one element demand, even after many doublings.
    if(v.a===v.b)return finiteRead(v.a,scalarSelect(first,index,shifted),fallback,budget);
    // On the unselected branch retain the original index rather than
    // manufacture a potentially overflowing signed subtraction. The
    // selected right branch still observes exactly index-left.length.
    const safeShift=scalarSelect(first,index,shifted);
    return select(first,finiteRead(v.a,index,fallback,budget),finiteRead(v.b,safeShift,fallback,budget));
  }
  if(v.kind==="slice"){
    const zero=int(0),valid=literalInteger(view.length)===1n?integerBinary("eq",index,zero):
      both(integerBinary("gte",index,zero),integerBinary("lt",index,view.length));
    if(valid.op==="literal"&&!valid.value)return fallback;
    const shifted=integerBinary("add",v.start,scalarSelect(valid,index,zero)),
      safe=scalarSelect(valid,shifted,int(-1));
    return finiteRead(v.base,safe,fallback,budget);
  }
  if(v.kind==="set"){
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length)),
      changed=both(valid,integerBinary("eq",index,v.index));
    if(changed.op==="literal"&&changed.value)return v.item;
    return select(changed,v.item,finiteRead(v.base,index,fallback,budget));
  }
  fail("unknown finite sequence view");
}

// Independent projection of equality. The length equation and the
// positional observations are sufficient; the shared pair memo can
// discharge aligned subgraphs without asking for all their positions.
function equalFiniteSequences(a,b){
  if(!a.sequence||!b.sequence||a.type!==b.type)fail("inconsistent finite sequence equality");
  const x=a.sequence,y=b.sequence;
  // A shared immutable external authority may summarize an entire
  // equality, just as its read callback summarizes one bounded cell.
  // Never compose authorities from different projection sessions.
  if(x.kind==="external"&&y.kind==="external"&&typeof x.equal==="function"&&x.equal===y.equal)
    return x.equal(a,b);
  if(x.kind==="set"||y.kind==="set"){
    // Find the common immutable base and compare only the union of
    // the updated indices. Equal reads outside its extent use a common
    // fallback and therefore do not manufacture a difference.
    const indices=new Set(),origin=view=>{
      while(view.sequence.kind==="set"){
        indices.add(intern(view.sequence.index));view=view.sequence.base;
      }
      return view;
    };
    if(origin(a)===origin(b)){
      const fallback=a.sample??b.sample,budget={remaining:20000};
      let result=bool(true);
      for(const index of indices){
        if(result.op==="literal"&&!result.value)break;
        result=both(result,equalProjection(finiteRead(a,index,fallback,budget),finiteRead(b,index,fallback,budget)));
      }
      return result;
    }
  }
  if(x.kind==="choice")return scalarSelect(x.condition,equalProjection(x.a,b),equalProjection(x.b,b));
  if(y.kind==="choice")return scalarSelect(y.condition,equalProjection(a,y.a),equalProjection(a,y.b));
  const length=a.length===b.length?bool(true):integerBinary("eq",a.length,b.length);
  if(length.op==="literal"&&!length.value)return length;
  if(a.bound===0n||b.bound===0n)return length;
  if(a.uniform&&b.uniform)return both(length,equalProjection(a.uniform,b.uniform));
  if(x.kind==="text-literal"&&y.kind==="text-literal")return bool(x.text===y.text);
  if(x.kind==="literal"&&y.kind==="literal"){
    if(x.items.length!==y.items.length)return bool(false);
    return x.items.reduce((prior,item,i)=>both(prior,equalProjection(item,y.items[i])),length);
  }
  if(x.kind==="concat"&&y.kind==="concat"&&x.a.length===y.a.length)
    return both(equalProjection(x.a,y.a),equalProjection(x.b,y.b));
  const count=a.bound<b.bound?a.bound:b.bound,defaultValue=a.sample??b.sample;
  if(count>20000n||!defaultValue)fail("unaligned finite sequence equality exceeds composition work budget");
  const budget={remaining:20000};
  let result=length;
  for(let i=0n;i<count;i++){
    if(result.op==="literal"&&!result.value)break;
    const index=int(i);
    result=both(result,equalProjection(finiteRead(a,index,defaultValue,budget),finiteRead(b,index,defaultValue,budget)));
  }
  return result;
}

export function projectFixedNativeNode(e,children){
  if(e.op==="literal"){
    // A literal can be a structural label or an ordinary text value.
    // Both use the same exact UTF-16 string; only an actual element
    // demand creates scalar coordinates, never one allocation per unit.
    if(e.type==="text")return {type:"text",label:e.value,
      sequence:{kind:"text-literal",text:e.value},length:intern(int(e.value.length)),
      bound:BigInt(e.value.length),
      sample:e.value.length?scalarProjection(int(e.value.charCodeAt(0))):undefined};
    if(scalar(e.type))return scalarProjection(e);
    fail("unsupported literal in fixed integer projection");
  }
  if(e.op==="text_len"&&children[0].sequence)return scalarProjection(children[0].length);
  if(e.op==="text_at"&&children[0].sequence)
    return finiteRead(children[0],expression(children[1]),scalarProjection(int(-1)));
  if(e.op==="text_slice"){
    const [base,from,to]=children;
    if(!base.sequence)fail("text slice needs a finite view");
    const zero=int(0),clamp=v=>{
      const low=scalarSelect(integerBinary("lt",v,zero),zero,v);
      return scalarSelect(integerBinary("gt",low,base.length),base.length,low);
    },start=clamp(expression(from)),end=clamp(expression(to)),delta=integerBinary("sub",end,start);
    const length=scalarSelect(integerBinary("lt",delta,zero),zero,delta);
    return sequenceView("text","slice",{base,start},length,base.uniform);
  }
  if(e.op==="ints"||e.op==="seq"){
    const items=e.op==="seq"?children.slice(1):children;
    if(!items.every(v=>v.type===nativeSequenceElementType(e.type)&&(v.leaves||v.product||v.productChoice||v.sequence||v.variant||v.variantChoice)))fail("unsupported finite sequence element");
    return sequenceView(e.type,"literal",{items},int(items.length),
      items.length&&items.every(v=>v===items[0])?items[0]:undefined);
  }
  if(e.op==="ints_len"||e.op==="seq_len"){
    if(!children[0].sequence)fail("length needs a finite local view");
    return scalarProjection(children[0].length);
  }
  if(e.op==="ints_get"||e.op==="seq_get")return finiteRead(children[0],expression(children[1]),children[2]);
  if(e.op==="ints_concat"||e.op==="seq_concat"||e.op==="text_concat"){
    const [a,b]=children;
    if(!a.sequence||!b.sequence)fail("concatenation needs finite local views");
    if(literalInteger(a.length)===0n)return b;
    if(literalInteger(b.length)===0n)return a;
    return sequenceView(e.type,"concat",{a,b},integerBinary("add",a.length,b.length),
      a.uniform&&a.uniform===b.uniform?a.uniform:undefined);
  }
  if(e.op==="ints_set"||e.op==="seq_set"){
    const [base,index,item]=children;
    if(!base.sequence)fail("replacement needs a finite local view");
    if(base.uniform===item)return base;
    return sequenceView(e.type,"set",{base,index:expression(index),item},base.length);
  }
  if(e.op==="record"){
    const fields=new Map();
    for(let i=0;i<children.length;i+=2)fields.set(children[i].label,children[i+1]);
    // Products with variable-shaped children have no fixed physical
    // coordinates until a particular field is demanded. Keep those
    // children as value views, not as allocated offset/length pairs.
    return hasFixedCoordinates(e.type)?
      projection(e.type,coordinates(e.type).map(c=>coordinate(fields.get(c.path[0]),c.path.slice(1)))):
      {type:e.type,product:fields};
  }
  if(e.op==="field")return part(children[0],[children[1].label],e.type);
  if(e.op==="variant"){
    const name=children[1].label,payload=children[2],ordinal=nativeChoiceCases(e.type).findIndex(c=>c.name===name);
    if(!hasFixedCoordinates(e.type))return {type:e.type,variant:{name,payload}};
    return projection(e.type,coordinates(e.type).map(c=>c.path[0]==="$tag"?int(ordinal):
      c.path[1]===name?coordinate(payload,c.path.slice(2)):defaultLeaf(c.type)));
  }
  if(e.op==="is_case")return scalarProjection(tagTest(children[0],children[1].label));
  if(e.op==="case_get"){
    const [v,label,fallback]=children;
    return caseValue(v,label.label,fallback);
  }
  if(e.op==="if")return select(expression(children[0]),children[1],children[2]);
  if((e.op==="eq"||e.op==="ne")&&!scalar(children[0].type)){
    const equal=equalProjection(children[0],children[1]);
    return scalarProjection(e.op==="eq"?equal:term("not","bool",equal));
  }
  if(!scalar(e.type))fail("unsupported non-scalar value in fixed projection");
  return scalarProjection({...e,args:children.map(expression)});
}

export function projectFixedNativeExpressions(roots,bindings){
  const projected=mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var"){
      const value=bindings.get(e.name);
      if(!value)fail("unknown fixed value binding "+e.name);
      return value;
    }
    return projectFixedNativeNode(e,args);
  });
  return projected.map(v=>{
    if(!v.leaves)fail("expected a fixed coordinate result");
    return projection(v.type,shareNativeExpressionRoots(v.leaves));
  });
}
