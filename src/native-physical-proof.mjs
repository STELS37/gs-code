// Translation validation compares the complete symbolic observation:
// returned word, final exclusive RAM, and ordered observable reads/writes.
import {machinePolynomial,polynomialIdentity} from "./native-machine-domain.mjs";
import {executePhysical,createPhysicalState,indexedPhysicalSchema} from "./native-physical.mjs";
import {createIndexedPhysicalProofState,verifyIndexedPhysicalObservation} from "./native-physical-array-proof.mjs";
const variable=name=>({op:"var",name}),literal=value=>({op:"literal",value}),
  operator=name=>(...args)=>({op:name,args});
const algebra={literal,add:operator("add"),sub:operator("sub"),mul:operator("mul"),neg:operator("neg")};
export function physicalSymbols(model){
  const parameters=model.parameters.map(variable),
    initial=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>[c.address,variable("m"+c.address)]));
  const readObservable=index=>variable("io"+index);
  return {parameters,initial,readObservable,algebra};
}
export function symbolicPhysicalState(model){
  if(model.schema===indexedPhysicalSchema)return createIndexedPhysicalProofState(model);
  const s=physicalSymbols(model);return createPhysicalState(model,s.initial,s.readObservable);
}
function symbolicExecution(model,steps){
  const symbols=physicalSymbols(model);
  return executePhysical(model,steps,model.schema===indexedPhysicalSchema?
    {...symbols,physical:createIndexedPhysicalProofState(model),resolveAddress:address=>address}:symbols);
}
export function verifyPhysicalObservation(model,actual){
  const expected=symbolicExecution(model,model.steps);
  if(model.schema===indexedPhysicalSchema)return verifyIndexedPhysicalObservation(model,expected,actual);
  const mismatch=reason=>{throw new Error("GS physical refinement differs: "+reason);};
  if(actual.trace.length!==expected.trace.length||actual.trace.some((e,i)=>e.op!==expected.trace[i].op||e.address!==expected.trace[i].address))
    mismatch("ordered observable trace");
  if(actual.state.size!==expected.state.size||[...expected.state.keys()].some(a=>!actual.state.has(a)))mismatch("exclusive word coverage");
  const pairs=[[expected.result,actual.result,"return word"]];
  for(const [a,v] of expected.state)pairs.push([v,actual.state.get(a),"final word "+a]);
  expected.trace.forEach((e,i)=>pairs.push([e.value,actual.trace[i].value,"observable word "+i]));
  const names=[...model.parameters,...expected.state.keys()].map((n,i)=>i<model.parameters.length?n:"m"+n);
  for(let i=0;i<expected.trace.length;i++)if(expected.trace[i].op==="load")names.push("io"+i);
  const fn={parameters:names.map(name=>({name}))};
  const normalized=machinePolynomial(fn,pairs.flatMap(p=>p.slice(0,2))).map(terms=>polynomialIdentity(terms,32));
  for(let i=0;i<pairs.length;i++)if(normalized[i*2]!==normalized[i*2+1])mismatch(pairs[i][2]);
  return {status:"verified",proof:"physical-word-polynomial-and-ordered-effects-v1",semanticHash:model.semanticHash,
    memoryHash:model.memoryHash,exclusiveWords:expected.state.size,observableEffects:expected.trace.length,
    sourceLoads:expected.loads,sourceStores:expected.stores,loads:actual.loads,stores:actual.stores,
    observations:pairs.length};
}
export function verifyPhysicalPlan(model,steps){
  return verifyPhysicalObservation(model,symbolicExecution(model,steps));
}
