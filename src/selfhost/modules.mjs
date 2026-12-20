// Bootstrap modules are source-owned. Generated targets are checked-in seeds.
import {readFileSync} from "node:fs";
import {authenticationSourceModules} from "../stdlib/authentication-modules.mjs";
import {compressionSourceModules} from "../stdlib/compression-targets.mjs";
import {pngDecodeSourceModules} from "../stdlib/png-decode-targets.mjs";
import {rasterImageSourceModules} from "../stdlib/raster-image-targets.mjs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
export const selfhostModules=Object.freeze([
  Object.freeze({source:"selfhost/types.gs",output:"generated/native-types.mjs"}),
  Object.freeze({source:"selfhost/linear.gs",output:"generated/native-linear.mjs"}),
  Object.freeze({source:"selfhost/lexical.gs",output:"generated/native-lexical.mjs"}),
  Object.freeze({source:"selfhost/syntax.gs",output:"generated/native-syntax.mjs"}),
  Object.freeze({source:"selfhost/semantics.gs",output:"generated/native-semantics.mjs"}),
  Object.freeze({source:"selfhost/parser.gs",output:"generated/native-parser.mjs"}),
  Object.freeze({source:"selfhost/emitter.gs",output:"generated/native-emitter.mjs"}),
  Object.freeze({source:"selfhost/graph.gs",output:"generated/native-graph.mjs"}),
  Object.freeze({source:"selfhost/storage.gs",output:"generated/native-storage.mjs"}),
  Object.freeze({source:"selfhost/state-directory.gs",output:"generated/native-state-directory.mjs"}),
  Object.freeze({source:"selfhost/optimization.gs",output:"generated/native-optimization.mjs"}),
  Object.freeze({source:"selfhost/elf.gs",output:"generated/native-elf.mjs"}),
  Object.freeze({source:"selfhost/elf-record.gs",output:"generated/native-elf-record.mjs"}),
  Object.freeze({source:"selfhost/parser-graph.gs",output:"generated/native-parser-graph.mjs"}),
  Object.freeze({source:"selfhost/frontend.gs",output:"generated/native-frontend.mjs",
    dependencies:Object.freeze(["selfhost/lexical.gs","selfhost/parser-graph.gs"])}),
  Object.freeze({source:"selfhost/module-index.gs",output:"generated/native-module-index.mjs",
    dependencies:Object.freeze(["selfhost/frontend.gs"])}),
  Object.freeze({source:"selfhost/symbols.gs",output:"generated/native-symbols.mjs",
    dependencies:Object.freeze(["selfhost/module-index.gs"])}),
  Object.freeze({source:"selfhost/type-graph.gs",output:"generated/native-type-graph.mjs",
    dependencies:Object.freeze(["selfhost/types.gs"])}),
  Object.freeze({source:"selfhost/x86-codegen.gs",output:"generated/native-x86-codegen.mjs"}),
  Object.freeze({source:"selfhost/x86-control.gs",output:"generated/native-x86-control.mjs",
    dependencies:Object.freeze(["selfhost/x86-codegen.gs"])}),
  Object.freeze({source:"selfhost/source-arithmetic.gs",output:"generated/native-source-arithmetic.mjs",
    dependencies:Object.freeze(["selfhost/symbols.gs","selfhost/x86-control.gs"])}),
  Object.freeze({source:"selfhost/source-link.gs",output:"generated/native-source-link.mjs",
    dependencies:Object.freeze(["selfhost/source-arithmetic.gs"])})
]);

// Runtime-specialized source modules have no fixed JavaScript seed.
// Their physical layout and compiled bytes depend on the selected entry.
export const integerArenaModule=Object.freeze({source:"selfhost/integer-limbs.gs",
  dependencies:Object.freeze(["selfhost/x86-codegen.gs"])});
const sourceModules=Object.freeze([...authenticationSourceModules,...rasterImageSourceModules,...pngDecodeSourceModules,...compressionSourceModules,...selfhostModules,integerArenaModule]);

// Dependency closure is source identity, not a generated copy of GS code.
// Resolve each registered module exactly once in dependency order.
export function selfhostSourcePaths(target,registry=sourceModules){
  const bySource=new Map(registry.map(m=>[m.source,m])),seen=new Set(),active=new Set(),paths=[];
  function visit(module){
    if(seen.has(module.source))return;
    if(active.has(module.source))throw new Error("Cyclic self-host source dependency "+module.source);
    active.add(module.source);
    for(const source of module.dependencies??[]){
      const dep=bySource.get(source);
      if(!dep)throw new Error("Unknown self-host dependency "+source);
      visit(dep);
    }
    active.delete(module.source);seen.add(module.source);paths.push(module.source);
  }
  for(const module of Array.isArray(target)?target:[target])visit(module);
  return paths;
}
function readSelfhostModules(target,root,registry){
  return selfhostSourcePaths(target,registry).map(path=>({path,source:readFileSync(new URL(path,root),"utf8")}));
}
// Import the compiler's registered bootstrap modules into one program.
export function readSelfhostProjectModules(root=new URL("../",import.meta.url)){
  return readSelfhostModules(selfhostModules,root,sourceModules);
}
export function readSelfhostSource(target,root=new URL("../",import.meta.url),registry=sourceModules){
  return readSelfhostModules(target,root,registry).map(module=>module.source).join("\n");
}
export function readRegisteredNativeModules(file,{registeredOnly=false}={}){
  const root=new URL("../",import.meta.url),path=resolve(file);
  const target=sourceModules.find(m=>registeredOnly?m.source===file:fileURLToPath(new URL(m.source,root))===path);
  if(registeredOnly&&!target)throw new Error("Unknown registered native module "+file);
  return target?readSelfhostModules(target,root,sourceModules):[{path,source:readFileSync(path,"utf8")}];
}
export function readRegisteredNativeSource(file){
  return readRegisteredNativeModules(file).map(module=>module.source).join("\n");
}
