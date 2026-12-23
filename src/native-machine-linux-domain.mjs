// Derive the admission computation directly from the original typed graph.
// The existing machine verifier, not a host range approximation, checks it.
import {validateNativeProgram} from "./native-language.mjs";
import {machineFunction,isMachineControlRegion,MachineLoweringUnsupported} from "./native-machine-domain.mjs";

export function lowerLinuxBoolReturn(input,name){
  const program=validateNativeProgram(input);
  const target=program.functions.find(f=>f.name===name);
  if(!target||target.resultType!=="bool")return {program,entryName:name,boolReturn:false,originalSemanticHash:program.semanticHash};
  const literal=(type,value)=>({op:"literal",type,value});
  const existing=new Set(program.functions.map(f=>f.name));
  let entryName=name+"__bool_abi";
  while(existing.has(entryName))entryName+="_";
  const callArgs=target.parameters.map(p=>({op:"var",type:p.type,name:p.name}));
  const wrapper={
    name:entryName,
    parameters:target.parameters,
    resultType:"int",
    requires:target.requires,
    ensures:[],
    body:{
      op:"if",
      type:"int",
      args:[
        {op:"call",type:"bool",callee:name,args:callArgs},
        literal("int","1"),
        literal("int","0")
      ]
    }
  };
  const lowered=validateNativeProgram({schema:program.schema,functions:[...program.functions,wrapper]});
  return {program:lowered,entryName,boolReturn:true,originalSemanticHash:program.semanticHash};
}

export function linuxExecutableDomain(input,name,{observation}={}){
  const original=validateNativeProgram(input);
  const {program,entryName,boolReturn,originalSemanticHash}=observation===undefined
    ?lowerLinuxBoolReturn(original,name)
    :{program:original,entryName:name,boolReturn:false,originalSemanticHash:original.semanticHash};
  const {fn,fixedProjection}=machineFunction(program,entryName,"x86_64-sysv",{observation});
  if(!fn.requires.length)return {program,fn,entryName,fixedProjection,guard:null,boolReturn,originalSemanticHash};
  if(!fn.requires.every(isMachineControlRegion))
    throw new MachineLoweringUnsupported("Standalone Linux admission needs machine-lowerable exact requirements");
  const literal=(type,value)=>({op:"literal",type,value});
  const predicate=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
  const guardName="gs_linux_admission";
  const declaration={name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
    body:{op:"if",type:"int",args:[predicate,literal("int","1"),literal("int","0")]}};
  const guard=validateNativeProgram({schema:program.schema,functions:[declaration]});
  return {program,fn,entryName,fixedProjection,guard,guardName,boolReturn,originalSemanticHash};
}
