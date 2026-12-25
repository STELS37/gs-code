import { readFileSync } from "node:fs";
import { compileNative } from "./native-language.mjs";
import { compileNativeRecordBuffer } from "./native-record-buffer.mjs";
import { linearRefutationSchema } from "./native-linear-certificate.mjs";

// Optional transport/packing bridge. Boolean decomposition and arithmetic verdicts
// execute in GS; neither packing nor this wrapper is source/formula authentication.

// Shared bounded wire geometry. Intentionally has no compiler/prover imports:
// loading either checker must not depend on cyclic ESM initialization order.
export const linearCheckerLimits=Object.freeze({coefficient:2147483647n,width:1024,
  rows:65536,rowCells:262144,maxWork:2000000,defaultWork:200000,memoryPages:128});

export const formulaCheckerLimits=Object.freeze({...linearCheckerLimits,nodes:4096,edges:32768,
  branches:65536,steps:65536,maxInputCells:835596,maxWorkspaceCells:405543});
// Literal resource identities keep evaluator invalidation scoped to the exact
// GS dependency closure; a computed filename would force whole-tree hashing.
export const formulaCheckerSource=()=>
  readFileSync(new URL("./selfhost/arena-ops.gs",import.meta.url),"utf8")+"\n"+
  readFileSync(new URL("./selfhost/linear-refutation.gs",import.meta.url),"utf8")+"\n"+
  readFileSync(new URL("./selfhost/linear-formula.gs",import.meta.url),"utf8");
export const formulaCheckerProgram=()=>compileNative(formulaCheckerSource());
export function compileFormulaCheckerWasm(program=formulaCheckerProgram()){
  return compileNativeRecordBuffer(program,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries:["linear_formula_refutation"],relocatable:true,multiRegion:true,wordABI:true,preciseDomains:true});
}
class AdmissionError extends Error{
  constructor(status,message){super(message);this.name="FormulaCheckerAdmissionError";this.status=status;}
}
const reject=message=>{throw new AdmissionError("rejected",message);};
const outside=message=>{throw new AdmissionError("unknown",message);};
function integer(value,what){
  if(!Number.isSafeInteger(value)||value< -2147483648||value>2147483647)reject(`Invalid ${what}`);
  return value;
}
function coefficient(value){
  if(typeof value!=="bigint")reject("Expected an exact integer affine coefficient");
  if(value< -formulaCheckerLimits.coefficient||value>formulaCheckerLimits.coefficient)
    outside("Affine coefficient exceeds the declared native exact range");
  return Number(value);
}
function budgetValue(value=formulaCheckerLimits.defaultWork){
  integer(value,"work budget");
  if(value<0||value>formulaCheckerLimits.maxWork)reject("Invalid native formula work budget");
  return value;
}
export function formulaWorkspaceCells(width,nodes,edges,bools,maxRows){
  // This public geometry helper is not input admission. All dimensions are
  // validated by the caller and, independently, by the GS entry point.
  return 6+maxRows*(width+1)+32+17*nodes+2*bools+2*edges+1;
}

// Iterative topological serialization preserves shared object identity and child
// order, including separate Boolean nodes carrying the same name. No branch
// enumeration, truth simplification, sign normalization or proof checking here.
export function packLinearFormula(formula,parameters,certificate,{maxWork,maxRows}={}){
  const budget=budgetValue(maxWork);
  if(!Array.isArray(parameters))reject("Expected parameter declarations");
  if(parameters.length>formulaCheckerLimits.nodes+formulaCheckerLimits.width)outside("Too many parameter declarations");
  if(Array.from(parameters).some(p=>!p||!["int","bool"].includes(p.type)))
    reject("Expected integer/Boolean parameter declarations");
  const width=parameters.filter(p=>p.type==="int").length;
  if(width>formulaCheckerLimits.width)outside("Formula width exceeds native capacity");
  if(!certificate||certificate.schema!==linearRefutationSchema||!Array.isArray(certificate.branches))
    reject("Invalid linear-refutation-v2 certificate");
  if(certificate.branches.length>formulaCheckerLimits.branches)outside("Too many branch certificates");
  const proofs=certificate.branches.slice();
  const ids=new Map(),active=new Set(),snapshots=new Map(),nodes=[],edges=[],atoms=[],names=new Map();
  let totalEdges=0,totalAtomCells=0;
  function snapshot(object){
    if(!object||typeof object!=="object")reject("Invalid Boolean formula node");
    if(snapshots.has(object))return snapshots.get(object);
    if(snapshots.size>=formulaCheckerLimits.nodes)outside("Formula DAG exceeds native capacity");
    const kind=object.kind;let children=[],payload;
    switch(kind){
      case "bool":payload=object.value;if(typeof payload!=="boolean")reject("Invalid Boolean literal");break;
      case "boolean-variable":payload=object.name;if(typeof payload!=="string")reject("Invalid Boolean variable name");break;
      case "le":{
        const expr=object.expr,coeff=expr?.coeff;
        if(!Array.isArray(coeff)||coeff.length!==width)reject("Invalid affine row width");
        totalAtomCells+=width+1;
        if(totalAtomCells>formulaCheckerLimits.rowCells)outside("Formula atoms exceed native row capacity");
        payload=[...Array.from(coeff,coefficient),coefficient(expr.constant)];break;
      }
      case "not":children=[object.arg];break;
      case "and":case "or":{
        const args=object.args;
        if(!Array.isArray(args))reject("Invalid Boolean gate arguments");
        totalEdges+=args.length;
        if(totalEdges>formulaCheckerLimits.edges)outside("Formula edges exceed native capacity");
        children=args.slice();break;
      }
      default:reject("Unsupported Boolean formula node: "+String(kind));
    }
    const snap={kind,children,payload};snapshots.set(object,snap);return snap;
  }
  const stack=[{object:formula,next:0}];
  while(stack.length){
    const frame=stack[stack.length-1],{object}=frame,snap=snapshot(object);
    if(!active.has(object))active.add(object);
    if(frame.next<snap.children.length){
      const child=snap.children[frame.next++];
      if(ids.has(child))continue;
      if(active.has(child))reject("Cyclic Boolean formula DAG");
      snapshot(child);stack.push({object:child,next:0});continue;
    }
    let node;
    switch(snap.kind){
      case "bool":node=[0,snap.payload?1:0,0,0];break;
      case "boolean-variable":{
        if(!names.has(snap.payload))names.set(snap.payload,names.size);
        node=[1,names.get(snap.payload),0,0];break;
      }
      case "le":node=[2,atoms.length,0,0];atoms.push(snap.payload);break;
      case "not":node=[5,ids.get(snap.children[0]),0,0];break;
      default:{
        node=[snap.kind==="and"?3:4,edges.length,snap.children.length,0];
        for(const child of snap.children)edges.push(ids.get(child));
      }
    }
    ids.set(object,nodes.length);nodes.push(node);active.delete(object);stack.pop();
  }
  if(atoms.length*(width+1)>formulaCheckerLimits.rowCells)outside("Formula atoms exceed native row capacity");
  const descriptors=[],steps=[];let largestSteps=0;
  for(const proof of proofs){
    if(!proof||!Array.isArray(proof.steps))reject("Invalid branch refutation");
    if(proof.steps.length>formulaCheckerLimits.steps-steps.length)outside("Too many inference steps");
    const source=proof.steps.slice(),contradiction=integer(proof.contradiction,"contradiction row");
    if(contradiction<0||contradiction>=formulaCheckerLimits.rows)reject("Invalid contradiction row");
    if(steps.length+source.length>formulaCheckerLimits.steps)outside("Too many inference steps");
    descriptors.push([steps.length,source.length,contradiction,0]);
    largestSteps=Math.max(largestSteps,source.length);
    for(const instruction of source){
      if(!Array.isArray(instruction))reject("Invalid inference instruction");
      if(instruction[0]==="d"&&instruction.length===2)steps.push([0,integer(instruction[1],"row reference"),0,0]);
      else if(instruction[0]==="e"&&instruction.length===4)steps.push([1,integer(instruction[1],"positive reference"),
        integer(instruction[2],"negative reference"),integer(instruction[3],"pivot")]);
      else reject("Invalid inference instruction");
    }
  }
  maxRows=maxRows===undefined?atoms.length+largestSteps:integer(maxRows,"row capacity");
  if(maxRows<0)reject("Invalid row capacity");
  if(maxRows>formulaCheckerLimits.rows||maxRows*(width+1)>formulaCheckerLimits.rowCells)
    outside("Formula row arena exceeds native capacity");
  const count=12+4*nodes.length+edges.length+atoms.length*(width+1)+4*descriptors.length+4*steps.length;
  const input=new Int32Array(count);
  input.set([1,width,nodes.length,edges.length,names.size,ids.get(formula),atoms.length,
    descriptors.length,steps.length,maxRows,budget,0]);
  let at=12;
  for(const group of [nodes,[edges],atoms,descriptors,steps])for(const values of group){input.set(values,at);at+=values.length;}
  return {input,workspaceCells:formulaWorkspaceCells(width,nodes.length,edges.length,names.size,maxRows)};
}
export const encodeFormulaCheckerRequest=encodeLinearCheckerRequest;
const reasons={2:"Invalid formula or incomplete/invalid branch evidence",3:"Exact affine range exhausted",
  4:"Native formula capacity exhausted",5:"Native formula work budget exhausted"};
function failed(error){
  return {status:error instanceof AdmissionError?error.status:"unknown",reason:error.message,
    branches:0,steps:0,work:0,kernel:"gs-linear-formula-v1",scope:"integer-affine-formula"};
}
export function createNativeFormulaChecker(){
  const artifact=compileFormulaCheckerWasm(),memory=new WebAssembly.Memory({initial:1,maximum:formulaCheckerLimits.memoryPages});
  const module=new WebAssembly.Module(artifact.bytes),instance=new WebAssembly.Instance(module,{env:{memory}});
  const invoke=instance.exports.linear_formula_refutation$word;
  function checkEncoded(input,workspaceCells){
    try{
      if(!(input instanceof Int32Array)||!Number.isSafeInteger(workspaceCells)||workspaceCells<0)
        reject("Expected signed input cells and a nonnegative workspace length");
      if(input.length>formulaCheckerLimits.maxInputCells||workspaceCells>formulaCheckerLimits.maxWorkspaceCells)
        outside("Encoded formula request exceeds native capacity");
      const base=64,inputBase=Math.ceil((base+4*workspaceCells+64)/16)*16;
      const bytes=inputBase+4*input.length+64,pages=Math.ceil(bytes/65536);
      if(pages>formulaCheckerLimits.memoryPages)outside("Native formula memory capacity exhausted");
      if(bytes>memory.buffer.byteLength)memory.grow(pages-memory.buffer.byteLength/65536);
      const words=new Int32Array(memory.buffer);words.set(input,inputBase/4);
      invoke(workspaceCells,base,input.length,inputBase);
      const code=workspaceCells?words[base/4]:4;
      const m=6+Number(input[9])*(Number(input[1])+1);
      // Never expose stale counters for an invalid geometry or failed admission.
      const counters=code===1&&Number.isSafeInteger(m)&&m>=6&&m+32<=workspaceCells;
      const get=slot=>counters?words[base/4+m+slot]:0;
      return {status:code===1?"verified":code===2?"rejected":"unknown",code,
        ...(code===1?{}:{reason:reasons[code]??"No complete native formula verdict"}),
        branches:get(11),steps:workspaceCells>=6?words[base/4+1]:0,work:workspaceCells>=6?words[base/4+2]:0,
        metrics:{facts:get(17),splits:get(18),unitPropagations:get(19),booleanClosures:get(20),peakDepth:get(16),
          branchStateCopies:0},kernel:"gs-linear-formula-v1",scope:"integer-affine-formula"};
    }catch(error){return failed(error);}
  }
  function checkFormula(formula,parameters,certificate,options={}){
    try{
      const start=performance.now();
      if(options.maxBits!==undefined){
        if(!Number.isSafeInteger(options.maxBits)||options.maxBits<0)reject("Invalid coefficient bit budget");
        if(options.maxBits<31)outside("This native kernel requires its declared 31-bit stored coefficient budget");
      }
      if(options.timeoutMs!==undefined&&(!Number.isFinite(options.timeoutMs)||options.timeoutMs<0))
        reject("Invalid formula checking time budget");
      const packed=packLinearFormula(formula,parameters,certificate,options);
      if(options.timeoutMs!==undefined&&performance.now()-start>=options.timeoutMs)outside("Formula checking time budget exhausted");
      const result=checkEncoded(packed.input,packed.workspaceCells);
      if(options.timeoutMs!==undefined&&performance.now()-start>options.timeoutMs)outside("Formula checking time budget exhausted");
      return result;
    }catch(error){return failed(error);}
  }
  return Object.freeze({checkFormula,checkEncoded,
    stats:()=>({wasmBytes:artifact.bytes.length,memoryBytes:memory.buffer.byteLength,
      maxMemoryBytes:formulaCheckerLimits.memoryPages*65536})});
}
// Lazily initialized optional backend for the existing source-bound verifier.
// No compilation on default-host verification; no silent hosted fallback after
// native rejection or exhaustion. Request counters and facts are reset in GS.
let sharedFormulaChecker;
export function checkNativeFormulaRefutation(formula,parameters,certificate,options={}){
  try{
    const start=performance.now();
    if(options.timeoutMs!==undefined&&(!Number.isFinite(options.timeoutMs)||options.timeoutMs<0))
      reject("Invalid formula checking time budget");
    if(options.timeoutMs===0)outside("Formula checking time budget exhausted");
    sharedFormulaChecker??=createNativeFormulaChecker();
    const remaining=options.timeoutMs===undefined?undefined:options.timeoutMs-(performance.now()-start);
    if(remaining!==undefined&&remaining<=0)outside("Formula checker initialization exhausted the time budget");
    return sharedFormulaChecker.checkFormula(formula,parameters,certificate,{...options,
      ...(remaining===undefined?{}:{timeoutMs:remaining})});
  }catch(error){return failed(error);}
}

// --- merged from src/native-linear-checker-format.mjs (R8) ---
export function encodeLinearCheckerRequest(input,workspaceCells){
  if(!(input instanceof Int32Array)||!Number.isSafeInteger(workspaceCells)||workspaceCells<0)
    throw new TypeError("Expected signed cells and a nonnegative workspace length");
  const frame=Buffer.alloc(16+input.length*4);
  frame.writeBigUInt64LE(BigInt(workspaceCells));frame.writeBigUInt64LE(BigInt(input.length),8);
  input.forEach((value,i)=>frame.writeInt32LE(value,16+i*4));return frame;
}
