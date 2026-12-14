// The compiler and self-description consume the same source/target registry.
// Presentation targets remain separate from the proof toolchain's source list.
import {selfhostModules} from "./modules.mjs";
import {emitNativeModule} from "../native-codegen.mjs";
import {emitNativePythonScalarModule} from "../native-python-codegen.mjs";

import {emitNativePhysicalBufferModule} from "../native-physical-buffer.mjs";

import {compileNativeRecordBuffer} from "../native-record-buffer.mjs";
import {runNativeProgram} from "../native-language.mjs";
import {nativeFunctions as storageLayout} from "../generated/native-storage.mjs";

export const bootstrapTargets=Object.freeze([
  ...selfhostModules.map(m=>({...m,target:"javascript"})),
  {source:"selfhost/storage-tree.gs",output:"generated/native-storage-tree.mjs",target:"record-buffer"},
  {"source":"selfhost/layout.gs","output":"generated/native-layout.mjs","target":"javascript"},
  {"source":"selfhost/layout.gs","output":"generated/native_layout.py","target":"python"},
  {"source":"selfhost/vector.gs","output":"generated/native-vector.mjs","target":"javascript"},
  {"source":"selfhost/vector.gs","output":"generated/native_vector.py","target":"python"},
  {"source":"selfhost/motion.gs","output":"generated/native-motion.mjs","target":"javascript"},
  {"source":"selfhost/motion.gs","output":"generated/native_motion.py","target":"python"},
  {"source":"selfhost/affine.gs","output":"generated/native-affine.mjs","target":"javascript"},
  {"source":"selfhost/affine.gs","output":"generated/native_affine.py","target":"python"},
  {"source":"selfhost/raster.gs","output":"generated/native-raster.mjs","target":"javascript"},
  {"source":"selfhost/material.gs","output":"generated/native-material.mjs","target":"javascript"},
  {"source":"selfhost/curve.gs","output":"generated/native-curve.mjs","target":"javascript"},
  {"source":"selfhost/path.gs","output":"generated/native-path.mjs","target":"javascript"},
 ].map(Object.freeze));

// Physical programs have effect/address certificates rather than scalar
// function contracts; both families participate in the same fixed point.
export const physicalBootstrapTargets=Object.freeze([
  Object.freeze({source:"selfhost/storage-rotate.gs",output:"generated/native-storage-rotate.mjs",target:"physical-buffer"})
]);
function emitStorageTree(program){
  const reserved=Number(runNativeProgram(program,"avl_reserved",{})),variants={};
  for(const width of [4,8]){
    const [a,b,c,d,h,total]=storageLayout.storage_record_layout(1n,BigInt(width)).map(Number);
    const kind=width===4?"u32":"exact64";
    const fields=[a,b,c].map(base=>({base,stride:width,offset:0,kind}))
      .concat([0,4].map(offset=>({base:d,stride:8,offset,kind:"u32"})),[{base:h,stride:1,offset:0,kind:"u8"}]);
    const code=compileNativeRecordBuffer(program,{fields,entries:["avl_find","avl_insert","avl_remove","avl_resize","avl_rekey"],minimumRecords:reserved});
    if(code.recordBytes!==total)throw Error("Storage record layout disagrees with physical projection");
    variants[width]={recordBytes:total,hex:Buffer.from(code.bytes).toString("hex")};
  }
  return "// Generated GS record-buffer projections.\n"+
    "export const semanticHash="+JSON.stringify(program.semanticHash)+";\n"+
    "export const reservedRecords="+reserved+";\n"+
    "export const variants=Object.freeze("+JSON.stringify(variants)+");\n";
}
export function emitBootstrapTarget(program,target){
  if(target.target==="javascript")return emitNativeModule(program);
  if(target.target==="python")return emitNativePythonScalarModule(program);

  if(target.target==="physical-buffer")return emitNativePhysicalBufferModule(program);

  if(target.target==="record-buffer")return emitStorageTree(program);
  throw new Error("Unknown bootstrap target "+target.target);
}
