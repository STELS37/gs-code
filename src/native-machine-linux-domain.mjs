// Derive the admission computation directly from the original typed graph.
// The existing machine verifier, not a host range approximation, checks it.
import {validateNativeProgram} from "./native-language.mjs";
import {machineFunction,isMachineControlRegion,MachineLoweringUnsupported} from "./native-machine-domain.mjs";

export function linuxExecutableDomain(input,name){
  const program=validateNativeProgram(input);
  machineFunction(program,name,"x86_64-sysv");
  const fn=program.functions.find(f=>f.name===name);
  if(!fn.requires.length)return {program,fn,guard:null};
  if(!fn.requires.every(isMachineControlRegion))
    throw new MachineLoweringUnsupported("Standalone Linux admission needs machine-lowerable exact requirements");
  const literal=(type,value)=>({op:"literal",type,value});
  const predicate=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
  const guardName="gs_linux_admission";
  const declaration={name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
    body:{op:"if",type:"int",args:[predicate,literal("int","1"),literal("int","0")]}};
  const guard=validateNativeProgram({schema:program.schema,functions:[declaration]});
  return {program,fn,guard,guardName};
}
