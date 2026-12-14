// Replayable computation receipts, independent of compiler-owned objects.
// The store binds these replaceable acceleration records to immutable roots.
import {readFileSync,realpathSync} from "node:fs";
import {digest,hashObject} from "./snapshot.mjs";
import {portableObservations,restoreObservations,observationsMatch} from "./observations.mjs";

const schema="gs-code/capture-receipt-v1";
export const manifestReaders=Object.freeze({"gs.manifest":readFileSync,"gs.realpath":realpathSync});
// All shared implementation dependencies of the current analysis kernel.
// Provider-specific dependencies and actual compiler binaries are added below.
const kernelFiles=["engine.mjs","capture-receipt.mjs","observations.mjs","workspace.mjs","snapshot.mjs","snapshot-merkle.mjs","fragment-snapshot.mjs",
  "flow-model.mjs","interfaces.mjs","http-shapes.mjs","traversal.mjs","ordered-records.mjs"];
export function captureImplementation(providers){
  const files=new Set(kernelFiles.map(file=>new URL(file,import.meta.url).href));
  const descriptors=[];
  for(const provider of providers){
    if(!provider.persistentReaders||!Array.isArray(provider.persistentFiles))continue;
    descriptors.push(provider.descriptor);
    for(const file of provider.persistentFiles)files.add(file);
  }
  return hashObject({schema,node:process.version,platform:process.platform,arch:process.arch,
    providers:descriptors,files:[...files].sort().map(file=>[file,digest(readFileSync(new URL(file)))])});
}
export function captureKey(filename,identity){return hashObject({schema,filename,identity});}

export function makeCaptureReceipt({key,implementation,snapshot,manifest,components,project}){
  const root=portableObservations(manifest,manifestReaders);
  if(!root||!components.length||components.some(c=>!c.observations))return null;
  return {schema,key,implementation,snapshot,manifest:root,components,project};
}
export function bindCaptureReceipt(record,{key,implementation,providers}){
  const r=record?.receipt;
  if(r?.schema!==schema||r.key!==key||r.implementation!==implementation||r.snapshot!==record.snapshot||
    !Array.isArray(r.components)||!r.components.length)return null;
  const manifest=restoreObservations(r.manifest,manifestReaders);
  if(!manifest)return null;
  const components=new Map();
  for(const entry of r.components){
    const provider=providers.get(entry.provider);
    if(!provider?.persistentReaders||!Array.isArray(provider.persistentFiles)||
      typeof entry.key!=="string"||components.has(entry.key))return null;
    const observations=restoreObservations(entry.observations,provider.persistentReaders);
    if(!observations)return null;
    components.set(entry.key,{...entry,observations});
  }
  return {snapshot:r.snapshot,manifest,components,project:r.project,
    matches:epoch=>observationsMatch(manifest,undefined,epoch)&&
      [...components.values()].every(c=>observationsMatch(c.observations,undefined,epoch))};
}
