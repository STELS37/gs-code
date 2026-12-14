// The compiler and self-description consume the same source/target registry.
// Presentation targets remain separate from the proof toolchain's source list.
import {selfhostModules} from "./modules.mjs";
import {emitNativeModule} from "../native-codegen.mjs";
import {emitNativePythonScalarModule} from "../native-python-codegen.mjs";

import {emitNativePhysicalBufferModule} from "../native-physical-buffer.mjs";

export const bootstrapTargets=Object.freeze([
  ...selfhostModules.map(m=>({...m,target:"javascript"})),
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
export function emitBootstrapTarget(program,target){
  if(target.target==="javascript")return emitNativeModule(program);
  if(target.target==="python")return emitNativePythonScalarModule(program);

  if(target.target==="physical-buffer")return emitNativePhysicalBufferModule(program);
  throw new Error("Unknown bootstrap target "+target.target);
}
