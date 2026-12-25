import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {nativeIntegerBox} from "./native-arithmetic-cost.mjs";
import {validateNativeProgram, nativeArguments} from "./native-language.mjs";
import {evaluateNativeGraph,nativeExpressionObjectHash,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {countedRecurrence,polynomialStateRecurrence} from "./native-recurrence-state.mjs";
import {lowerScaledRecurrences} from "./native-recurrence-scaled.mjs";
import {hashObject} from "./snapshot.mjs";
import {projectFixedNativeExpressions,projection,hasFixedCoordinates,coordinates,NativeFixedProjectionUnsupported} from "./native-fixed-projection.mjs";
import {typedRecordCoordinate} from "./native-exact-layout.mjs";
import {nativeChoiceCases,nativeRecordFields} from "./native-values.mjs";
import {machineTarget} from "./native-machine-control-codegen.mjs";
import {nativeFunctionTotal} from "./native-language.mjs";
import {composeNativeTotalCalls} from "./native-link.mjs";
import {isNativeInvocation, isNativeIteration} from "./native-values.mjs";
import {createNativeCertificate, verifyNativeCertificate} from "./native-proof.mjs";

export {machineArguments,machineRegisters,machineTargets,machineTarget} from "./native-machine-control-codegen.mjs";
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
