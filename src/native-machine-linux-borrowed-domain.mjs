// Shared physical owner for native scalar and streaming result demands.
import {validateNativeProgram} from "./native-language.mjs";
import {nativeRegionInputLayout} from "./native-machine-region-verify.mjs";
import {machineArguments} from "./native-machine-domain.mjs";

export const sourceRegionResult=type=>type==="ints"||type==="text";
export function linuxBorrowedRegionPlan(input,name){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="int"&&!sourceRegionResult(fn.resultType))
    throw new Error("GS source region entry expects an integer, integer collection or text result");
  const streaming=sourceRegionResult(fn.resultType);
  const layout=nativeRegionInputLayout(fn,{allowScalar:streaming}),regions=layout.regions.map(r=>({
    name:r.parameter,type:r.kind==="i64"?"ints":"text",kind:r.kind,width:r.bytes
  })),scalars=fn.parameters.filter(p=>p.type==="int"||p.type==="bool");
  const headerBytes=8*(regions.length+scalars.length),vectorBytes=8*layout.lanes.length;
  const vectorEnd=headerBytes+vectorBytes;
  let frameBytes=Math.ceil(vectorEnd/16)*16;
  const lanes=layout.lanes.map((lane,i)=>{
    const region=regions.findIndex(r=>r.name===lane.parameter);
    const scalar=scalars.findIndex(s=>s.name===lane.parameter);
    const offset=headerBytes+(region>=0?16*region+(lane.kind==="pointer"?8:0):
      16*regions.length+8*scalar);
    return {...lane,register:machineArguments[i],offset,pointer:lane.kind==="pointer"};
  });
  const names=new Set(program.functions.map(f=>f.name));
  function fresh(base){while(names.has(base))base+="_";names.add(base);return base;}
  let guardName,guardProgram;
  const literal=value=>({op:"literal",type:"int",value:String(value)});
  if(fn.requires.length){
    guardName=fresh("gs_region_source_admission");
    const condition=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    guardProgram=validateNativeProgram({schema:program.schema,functions:[...program.functions,{
      name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
      body:{op:"if",type:"int",args:[condition,literal(1),literal(0)]}
    }]});
  }
  let output;
  if(streaming){
    const lengthName=fresh("gs_region_result_length"),elementName=fresh("gs_region_result_element");
    let indexName="gs_region_output_index";
    while(fn.parameters.some(p=>p.name===indexName))indexName+="_";
    const width=fn.resultType==="ints"?8:2,
      direct=fn.body.op==="var"?regions.findIndex(r=>r.name===fn.body.name&&r.type===fn.resultType):-1;
    const lengthOp=width===8?"ints_len":"text_len",elementOp=width===8?"ints_get":"text_at";
    const length={name:lengthName,parameters:fn.parameters,resultType:"int",requires:fn.requires,ensures:[],
      body:{op:lengthOp,type:"int",args:[fn.body]}};
    const element={name:elementName,parameters:[...fn.parameters,{name:indexName,type:"int"}],
      resultType:"int",requires:fn.requires,ensures:[],
      body:{op:elementOp,type:"int",args:[fn.body,{op:"var",type:"int",name:indexName},...(width===8?[literal(0)]:[])]}};
    // A direct borrowed result is an exact source identity, so the same
    // region can be written in bulk. No element kernel or extra lane.
    if(direct<0&&lanes.length>=6)throw new Error("GS streaming result needs an index lane in the six-word native ABI");
    const projectionProgram=validateNativeProgram({schema:program.schema,functions:[
      ...program.functions,length,...(direct<0?[element]:[])]});
    // The frame stores the result count, cursor and occupied byte count.
    // Output uses one reusable stack page, independent of logical length.
    const countOffset=frameBytes,indexOffset=frameBytes+8,usedOffset=frameBytes+16,
      bufferOffset=frameBytes+32,bufferBytes=4096;
    frameBytes=direct>=0?frameBytes+32:bufferOffset+bufferBytes;
    output={kind:direct>=0?"borrowed":"stream",width,direct,lengthName,elementName,indexName,
      program:projectionProgram,countOffset,indexOffset,usedOffset,bufferOffset,bufferBytes,
      indexRegister:machineArguments[lanes.length]};
  }
  return {program,fn,regions,scalars,headerBytes,vectorBytes,frameBytes,
    borrowed:{lanes,layout,guardProgram,output},guardName};
}
