// Physical plan for the source-owned read-only region entry. The transport
// is the existing GS record protocol, with native lane order recovered
// from the original declaration rather than the wire's grouped header.
import {validateNativeProgram} from "./native-language.mjs";
import {nativeRegionInputLayout} from "./native-machine-region-verify.mjs";
import {machineArguments} from "./native-machine-domain.mjs";

export function linuxBorrowedRegionPlan(input,name){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="int")throw new Error("GS source region entry expects an integer result");
  const layout=nativeRegionInputLayout(fn),regions=layout.regions.map(r=>({
    name:r.parameter,type:r.kind==="i64"?"ints":"text",kind:r.kind,width:r.bytes
  })),scalars=fn.parameters.filter(p=>p.type==="int"||p.type==="bool");
  const headerBytes=8*(regions.length+scalars.length),vectorBytes=8*layout.lanes.length;
  const frameBytes=Math.ceil((headerBytes+vectorBytes)/16)*16;
  const lanes=layout.lanes.map((lane,i)=>{
    const region=regions.findIndex(r=>r.name===lane.parameter);
    const scalar=scalars.findIndex(s=>s.name===lane.parameter);
    const offset=headerBytes+(region>=0?16*region+(lane.kind==="pointer"?8:0):
      16*regions.length+8*scalar);
    return {...lane,register:machineArguments[i],offset,pointer:lane.kind==="pointer"};
  });
  let guardName,guardProgram;
  if(fn.requires.length){
    guardName="gs_region_source_admission";
    while(program.functions.some(f=>f.name===guardName))guardName+="_";
    const condition=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    const literal=value=>({op:"literal",type:"int",value});
    // Check the guard independently over the entire physical input space,
    // without assuming the very preconditions it is meant to establish.
    guardProgram=validateNativeProgram({schema:program.schema,functions:[...program.functions,{
      name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
      body:{op:"if",type:"int",args:[condition,literal("1"),literal("0")]}
    }]});
  }
  return {program,fn,regions,scalars,headerBytes,vectorBytes,frameBytes,
    borrowed:{lanes,layout,guardProgram},guardName};
}
