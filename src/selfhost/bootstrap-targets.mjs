// The compiler and self-description consume the same source/target registry.
// Presentation targets remain separate from the proof toolchain's source list.
import {selfhostModules} from "./modules.mjs";
import {compressionBootstrapTargets} from "../stdlib/compression-targets.mjs";
import {pngDecodeBootstrapTargets} from "../stdlib/png-decode-targets.mjs";
import {rasterImageBootstrapTargets} from "../stdlib/raster-image-targets.mjs";
import {emitNativeModule} from "../native-codegen.mjs";
import {emitNativePythonScalarModule} from "../native-python-codegen.mjs";

import {emitNativePhysicalBufferModule} from "../native-physical-buffer.mjs";

import {compileNativeRecordBuffer} from "../native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../native-machine-linux.mjs";
import {runNativeProgram} from "../native-language.mjs";
import {nativeFunctions as storageLayout} from "../generated/native-storage.mjs";

export const bootstrapTargets=Object.freeze([
  ...rasterImageBootstrapTargets,...pngDecodeBootstrapTargets,
  ...compressionBootstrapTargets,
  ...selfhostModules.map(m=>({...m,target:"javascript"})),
  {source:"selfhost/storage-tree.gs",output:"generated/native-storage-tree.mjs",target:"record-buffer"},
  {source:"selfhost/index-search.gs",output:"generated/native-index-search.mjs",target:"record-buffer",
    recordEntries:["index_lookup_batch"],recordKind:"u32",recordWordABI:true,
    recordDomains:{stride:[9,41],count:[0,256]}},
  {"source":"selfhost/layout.gs","output":"generated/native-layout.mjs","target":"javascript"},
  {"source":"selfhost/layout.gs","output":"generated/native_layout.py","target":"python"},
  {"source":"selfhost/vector.gs","output":"generated/native-vector.mjs","target":"javascript"},
  {"source":"selfhost/vector.gs","output":"generated/native_vector.py","target":"python"},
  {"source":"selfhost/motion.gs","output":"generated/native-motion.mjs","target":"javascript"},
  {"source":"selfhost/motion.gs","output":"generated/native_motion.py","target":"python"},
  {"source":"selfhost/affine.gs","output":"generated/native-affine.mjs","target":"javascript"},
  {"source":"selfhost/affine.gs","output":"generated/native_affine.py","target":"python"},
  {"source":"selfhost/raster.gs","output":"generated/native-raster.mjs","target":"javascript"},
  {source:"selfhost/raster-pixels.gs",output:"generated/native-raster-pixels.mjs",target:"record-buffer",
    recordEntries:["rp_fill","rp_tables","rp_gradient","rp_threshold","rp_resolve","rp_program","rp_tile","rp_phase_row","rp_ramp"],recordKind:"u32",recordWordABI:true,
    recordDomains:{start:[0,16384],count:[0,4096],value:[0,4294967295],opacity:[0,255],stride:[1,5],w:[1,32],h:[1,32],
      n:[0,65536],phaseCount:[0,64],projection:[-9007199254740991,9007199254740991],
      delta:[-760000000,760000000],d:[0,35184372088831],from:[0,4294967295],to:[0,4294967295]}},
  {source:"selfhost/raster-pixels.gs",linuxEntry:"rp_tile",linuxOptions:{kind:"u32",entryDomains:{n:[0,65536],w:[1,32],h:[1,32]}},
    output:"generated/native-raster-pixels-linux.elf",target:"linux-image",binary:true},
  {source:"selfhost/raster-pixels.gs",linuxEntry:"rp_tile",linuxOptions:{kind:"u32",entryDomains:{n:[0,65536],w:[1,32],h:[1,32]}},
    output:"generated/native-raster-pixels-linux.mjs",target:"linux-receipt"},
  {source:"selfhost/raster-geometry.gs",output:"generated/native-raster-geometry.mjs",target:"record-buffer",
    recordEntries:["rg_mask_band"],recordKind:"u16",recordMinimumRecords:0,recordWordABI:true,
    recordDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],left:[-8388608,8388607],right:[-8388608,8388607],
      top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
  {source:"selfhost/raster-geometry.gs",linuxEntry:"rg_mask_band",
    linuxOptions:{kind:"u16",minimumRecords:0,entryDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],
      left:[-8388608,8388607],right:[-8388608,8388607],top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
    output:"generated/native-raster-geometry-linux.elf",target:"linux-image",binary:true},
  {source:"selfhost/raster-geometry.gs",linuxEntry:"rg_mask_band",
    linuxOptions:{kind:"u16",minimumRecords:0,entryDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],
      left:[-8388608,8388607],right:[-8388608,8388607],top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
    output:"generated/native-raster-geometry-linux.mjs",target:"linux-receipt"},
  {"source":"selfhost/material.gs","output":"generated/native-material.mjs","target":"javascript"},
  {"source":"selfhost/curve.gs","output":"generated/native-curve.mjs","target":"javascript"},
  {"source":"selfhost/path.gs","output":"generated/native-path.mjs","target":"javascript"},
 ].map(Object.freeze));

// Physical programs have effect/address certificates rather than scalar
// function contracts; both families participate in the same fixed point.
export const physicalBootstrapTargets=Object.freeze([
  Object.freeze({source:"selfhost/storage-rotate.gs",output:"generated/native-storage-rotate.mjs",target:"physical-buffer"})
]);
// One physical storage projection is shared by bootstrap and measured
// alternative machine targets, including the unchanged mathematical IR.
export function compileStorageTreeVariant(program,width,options={}){
  if(width!==4&&width!==8)throw Error("Unknown storage record width");
  const reserved=Number(runNativeProgram(program,"avl_reserved",{}));
  const [a,b,c,d,h,total]=storageLayout.storage_record_layout(1n,BigInt(width)).map(Number);
  const kind=width===4?"u32":"exact64";
  const fields=[a,b,c].map(base=>({base,stride:width,offset:0,kind}))
    .concat([0,4].map(offset=>({base:d,stride:8,offset,kind:"u32"})),[{base:h,stride:1,offset:0,kind:"u8"}]);
  const entries=["avl_find","avl_insert","avl_remove","avl_resize","avl_rekey","avl_take","avl_region"];
  // These are physical entry boxes, derived from the region's address
  // span and the source-owned ancestor path, not new GS restrictions.
  const handle=[0,Math.floor(4294967296/total)-1],limit=[0,reserved-1],
    coordinate=[0,width===4?4294967295:Number.MAX_SAFE_INTEGER];
  const domains={root:handle,id:handle,limit,need:coordinate,offset:coordinate,length:coordinate,
    start:handle,count:handle};
  const entryDomains=Object.fromEntries(entries.map(name=>[name,Object.fromEntries(
    program.functions.find(f=>f.name===name).parameters.filter(p=>p.type==="int").map(p=>[p.name,domains[p.name]]))]));
  const code=compileNativeRecordBuffer(program,{fields,entries,minimumRecords:reserved,entryDomains,wordABI:true,...options});
  if(code.recordBytes!==total)throw Error("Storage record layout disagrees with physical projection");
  return code;
}
function emitStorageTree(program){
  const reserved=Number(runNativeProgram(program,"avl_reserved",{})),variants={};
  for(const width of [4,8]){
    const code=compileStorageTreeVariant(program,width);
    variants[width]={recordBytes:code.recordBytes,wordSignatures:code.wordSignatures,optimization:code.optimization,hex:Buffer.from(code.bytes).toString("hex")};
  }
  // Generate the private host adapter from the physical signatures. A
  // future change in representation needs no handwritten ABI migration.
  const cases=Object.entries(variants).map(([width,variant])=>{
    const methods=Object.entries(variant.wordSignatures).map(([name,sig])=>{
      const names=sig.parameters.map((_,i)=>"a"+i),ref="run["+JSON.stringify(name+"$word")+"]";
      const args=names.map((a,i)=>sig.parameters[i]==="i64"?"BigInt("+a+")":a);
      const converted=sig.parameters.includes("i64")||sig.result==="u32";
      const call=ref+"(capacity"+(args.length?","+args.join(","):"")+")";
      return JSON.stringify(name)+":"+(converted?"(capacity,"+names.join(",")+")=>"+
        (sig.result==="u32"?"("+call+")>>>0":call):ref);
    });
    return "  if(width==="+width+")return {"+methods.join(",")+"};";
  });
  return "// Generated GS record-buffer projections.\n"+
    "export const semanticHash="+JSON.stringify(program.semanticHash)+";\n"+
    "export const reservedRecords="+reserved+";\n"+
    "export const variants=Object.freeze("+JSON.stringify(variants)+");\n"+
    "export function bindTreeWords(width,run){\n"+cases.join("\n")+
    "\n  throw new Error(\"Unknown storage record width\");\n}\n";
}
export function emitBootstrapTarget(program,target){
  if(target.target==="javascript")return emitNativeModule(program);
  if(target.target==="python")return emitNativePythonScalarModule(program);

  if(target.target==="physical-buffer")return emitNativePhysicalBufferModule(program);

  if(target.target==="linux-image"||target.target==="linux-receipt"){
    const {image,manifest}=compileNativeLinuxExecutable(program,target.linuxEntry,{isolate:true,regionOptions:target.linuxOptions});
    if(target.target==="linux-image")return image;
    return "// Generated and independently decoded GS Linux executable receipt.\n"+
      "export const manifest="+JSON.stringify(manifest)+";\n";
  }

  if(target.target==="record-buffer"){
    if(target.recordEntries){
      const entries=target.recordEntries,kind=target.recordKind,width={u8:1,u16:2,s32:4,u32:4,safe64:8}[kind];
      if(!width)throw new Error("Unknown bootstrap record representation "+kind);
      const domains=target.recordDomains??{};
      const entryDomains=Object.fromEntries(program.functions.filter(f=>entries.includes(f.name)).map(f=>[f.name,
        Object.fromEntries(f.parameters.filter(p=>Object.hasOwn(domains,p.name)).map(p=>[p.name,domains[p.name]]))]));
      const code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:width,offset:0,kind}],entries,
        relocatable:true,multiRegion:true,entryDomains,minimumRecords:target.recordMinimumRecords??0,wordABI:target.recordWordABI??false,preciseDomains:target.recordPreciseDomains??false});
      const initial=target.recordInitial===undefined?undefined:Array.from(runNativeProgram(program,target.recordInitial,{}),Number);
      if(initial&&(!initial.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=2**(8*width)-1)||
        initial.length!==(target.recordMinimumRecords??0)))throw Error("Invalid bootstrap initial region");
      return "// Generated GS machine kernel; no algorithm is implemented in this loader.\n"+
        "export const semanticHash="+JSON.stringify(program.semanticHash)+";\n"+
        "export const kernelHex="+JSON.stringify(Buffer.from(code.bytes).toString("hex"))+";\n"+
        (initial?"export const initialWords=Object.freeze("+JSON.stringify(initial)+");\n":"");
    }
    return emitStorageTree(program);
  }
  throw new Error("Unknown bootstrap target "+target.target);
}
