// Bootstrap modules are source-owned. Generated targets are checked-in seeds.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const deepFreeze=v=>{if(v&&typeof v==="object"&&!Object.isFrozen(v)){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;};
const stdlibManifest=deepFreeze(JSON.parse(readFileSync(new URL("./stdlib-targets-manifest.json",import.meta.url),"utf8")));
export const {authenticationSourceModules,pbkdf2Module,scramModule,postgresProtocolModule,postgresScramModule,nativeScramExampleModule,wireModule,httpModule,wireSourceModules,wireExecutableTargets,wireBootstrapTargets,compressionModule,pngModule,compressionSourceModules,compressionDomains,pngDomains,compressionRegionOptions,pngRegionOptions,compressionBootstrapTargets,pngDecodeModule,pngDecodeSourceModules,pngDecodeDomains,pngDecodeExecutableTargets,pngDecodeBootstrapTargets,rasterImageModule,rasterImageSourceModules,rasterImageDomains,rasterImageExecutableTargets,rasterImageBootstrapTargets}=stdlibManifest;
export const selfhostModules=Object.freeze([
  Object.freeze({source:"selfhost/types.gs",output:"../scripts/legacy-archive/generated/native-types.mjs"}),
  Object.freeze({source:"selfhost/linear.gs",output:"../scripts/legacy-archive/generated/native-linear.mjs"}),
  Object.freeze({source:"selfhost/lexical.gs",output:"../scripts/legacy-archive/generated/native-lexical.mjs"}),

  Object.freeze({source:"selfhost/unicode.gs",output:"../scripts/legacy-archive/generated/native-unicode.mjs"}),
  Object.freeze({source:"selfhost/unicode-nfc.gs",output:"../scripts/legacy-archive/generated/native-unicode-nfc.mjs"}),
  Object.freeze({source:"selfhost/source-view.gs",output:"../scripts/legacy-archive/generated/native-source-view.mjs"}),
  Object.freeze({source:"selfhost/syntax.gs",output:"../scripts/legacy-archive/generated/native-syntax.mjs"}),
  Object.freeze({source:"selfhost/semantics.gs",output:"../scripts/legacy-archive/generated/native-semantics.mjs"}),
  Object.freeze({source:"selfhost/parser.gs",output:"../scripts/legacy-archive/generated/native-parser.mjs"}),
  Object.freeze({source:"selfhost/emitter.gs",output:"../scripts/legacy-archive/generated/native-emitter.mjs"}),
  Object.freeze({source:"selfhost/graph.gs",output:"../scripts/legacy-archive/generated/native-graph.mjs"}),
  Object.freeze({source:"selfhost/storage.gs",output:"../scripts/legacy-archive/generated/native-storage.mjs"}),
  Object.freeze({source:"selfhost/state-directory.gs",output:"../scripts/legacy-archive/generated/native-state-directory.mjs"}),
  Object.freeze({source:"selfhost/optimization.gs",output:"../scripts/legacy-archive/generated/native-optimization.mjs"}),
  Object.freeze({source:"selfhost/elf.gs",output:"../scripts/legacy-archive/generated/native-elf.mjs"}),
  Object.freeze({source:"selfhost/elf-record.gs",output:"../scripts/legacy-archive/generated/native-elf-record.mjs"}),
  Object.freeze({source:"selfhost/elf-command.gs",output:"../scripts/legacy-archive/generated/native-elf-command.mjs"}),
  Object.freeze({source:"selfhost/elf-publication.gs",output:"../scripts/legacy-archive/generated/native-elf-publication.mjs"}),
  Object.freeze({source:"selfhost/parser-graph.gs",output:"../scripts/legacy-archive/generated/native-parser-graph.mjs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/frontend.gs",output:"../scripts/legacy-archive/generated/native-frontend.mjs",
    dependencies:Object.freeze(["selfhost/lexical.gs","selfhost/parser-graph.gs"])}),
  Object.freeze({source:"selfhost/module-index.gs",output:"../scripts/legacy-archive/generated/native-module-index.mjs",
    dependencies:Object.freeze(["selfhost/frontend.gs"])}),
  Object.freeze({source:"selfhost/symbols.gs",output:"../scripts/legacy-archive/generated/native-symbols.mjs",
    dependencies:Object.freeze(["selfhost/arena-ops.gs","selfhost/module-index.gs"])}),
  Object.freeze({source:"selfhost/type-graph.gs",output:"../scripts/legacy-archive/generated/native-type-graph.mjs",
    dependencies:Object.freeze(["selfhost/arena-ops.gs","selfhost/types.gs"])}),
  Object.freeze({source:"selfhost/x86-codegen.gs",output:"../scripts/legacy-archive/generated/native-x86-codegen.mjs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/x86-crypto.gs",output:"../scripts/legacy-archive/generated/native-x86-crypto.mjs"}),
  Object.freeze({source:"selfhost/x86-vector.gs",output:"../scripts/legacy-archive/generated/native-x86-vector.mjs"}),
  Object.freeze({source:"selfhost/x86-control.gs",output:"../scripts/legacy-archive/generated/native-x86-control.mjs",
    dependencies:Object.freeze(["selfhost/x86-codegen.gs"])}),
  Object.freeze({source:"selfhost/source-arithmetic.gs",output:"../scripts/legacy-archive/generated/native-source-arithmetic.mjs",
    dependencies:Object.freeze(["selfhost/symbols.gs","selfhost/x86-control.gs"])}),
  Object.freeze({source:"selfhost/source-link.gs",output:"../scripts/legacy-archive/generated/native-source-link.mjs",
    dependencies:Object.freeze(["selfhost/source-arithmetic.gs"])})
]);

// Runtime-specialized source modules have no fixed JavaScript seed.
// Their physical layout and compiled bytes depend on the selected entry.
export const integerArenaModule=Object.freeze({source:"selfhost/integer-limbs.gs",
  dependencies:Object.freeze(["selfhost/x86-codegen.gs"])});
// Composable crypto modules are compiled on demand to the same record
// target. Dependencies are registered once, not concatenated by callers.
const cryptoSourceModules=Object.freeze([
  Object.freeze({source:"selfhost/keccak.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/mlkem-polynomial.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/mldsa-polynomial.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/pq-packed.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs","selfhost/keccak.gs"])}),
  Object.freeze({source:"selfhost/mlkem-protocol.gs",dependencies:Object.freeze(["selfhost/pq-packed.gs","selfhost/mlkem-polynomial.gs"])}),
  Object.freeze({source:"selfhost/mldsa-protocol.gs",dependencies:Object.freeze(["selfhost/pq-packed.gs","selfhost/mldsa-polynomial.gs"])})
]);
export const mlkemProtocolModule=cryptoSourceModules.find(m=>m.source==="selfhost/mlkem-protocol.gs");
export const mldsaProtocolModule=cryptoSourceModules.find(m=>m.source==="selfhost/mldsa-protocol.gs");
export const storageOwnershipModule=Object.freeze({source:"selfhost/storage-ownership.gs",
  dependencies:Object.freeze(["selfhost/arena-ops.gs","selfhost/storage.gs"])});
export const nativeSourceCompilerModule=Object.freeze({source:"selfhost/compiler-input.gs",
  dependencies:Object.freeze(["selfhost/source-link.gs","selfhost/utf8.gs","selfhost/elf-record.gs","selfhost/elf-scalar-link.gs"])});
export const nativeSourceCommandModule=Object.freeze({source:"selfhost/compiler-command.gs",
  dependencies:Object.freeze(["selfhost/compiler-input.gs","selfhost/elf-command.gs"])});
// Native record bootstrap projections share the canonical source registry.
export const nativeRecordBootstrapModules=Object.freeze([
  Object.freeze({source:"selfhost/source-inventory-builder.gs",linuxEntry:"gs_source_inventory_build",
    linuxOptions:Object.freeze({kind:"s32",zeroOwned:true,
      entryDomains:{n:[1,131072],ordinal:[-1,255]}})}),
  Object.freeze({source:"selfhost/source-inventory-resolver.gs",linuxEntry:"gs_source_inventory_typed",
    linuxOptions:Object.freeze({kind:"s32",zeroOwned:true,
      entryDomains:{owner:[1,262144],loanA:[0,131072],loanB:[0,131072]}})}),
  Object.freeze({source:"selfhost/record-projector.gs",linuxEntry:"gs_lower_owned_layout_source",
    linuxOptions:Object.freeze({kind:"s32",zeroOwned:true,dependencies:Object.freeze(["selfhost/arena-ops.gs"])})}),
  Object.freeze({source:"selfhost/record-emitter.gs",schema:"gs-code/native-v1",
    linuxEntry:"gs_lower_record_ops_native",linuxOptions:Object.freeze({kind:"s32",zeroOwned:true,dependencies:Object.freeze(["selfhost/arena-ops.gs"])})}),
  Object.freeze({source:"selfhost/record-elf-linker.gs",linuxEntry:"gs_link_record_elf",
    linuxOptions:Object.freeze({kind:"s32",zeroOwned:true,dependencies:Object.freeze(["selfhost/arena-ops.gs"])})}),
  Object.freeze({source:"selfhost/record-instruction-atlas.gs",tableEntry:"gs_record_instruction_atlas"})
]);
export const nativeHttpResponseModule=Object.freeze({source:"stdlib/http-response.gs",
  dependencies:Object.freeze(["stdlib/http.gs"])});
export const nativeHttpServerModule=Object.freeze({source:"stdlib/http-server.gs",
  dependencies:Object.freeze([nativeHttpResponseModule.source])});
const sourceModules=Object.freeze([...authenticationSourceModules,nativeHttpResponseModule,nativeHttpServerModule,...rasterImageSourceModules,...pngDecodeSourceModules,...compressionSourceModules,...wireSourceModules,...selfhostModules,integerArenaModule,...cryptoSourceModules,storageOwnershipModule,nativeSourceCompilerModule,nativeSourceCommandModule,...nativeRecordBootstrapModules,
  Object.freeze({source:"selfhost/arena-ops.gs"}),
  Object.freeze({source:"selfhost/source-dictionary.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),Object.freeze({source:"selfhost/word-polynomial.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/utf8.gs",dependencies:Object.freeze(["selfhost/arena-ops.gs"])}),
  Object.freeze({source:"selfhost/json.gs",dependencies:Object.freeze(["selfhost/utf8.gs"])}),
  Object.freeze({source:"selfhost/json-query.gs",dependencies:Object.freeze(["selfhost/json.gs"])}),
  Object.freeze({source:"selfhost/json-integer.gs",dependencies:Object.freeze(["selfhost/json.gs","selfhost/integer-limbs.gs"])}),
  Object.freeze({source:"selfhost/elf-scalar-check.gs"}),
  Object.freeze({source:"selfhost/elf-scalar-link.gs",dependencies:["selfhost/arena-ops.gs","selfhost/elf.gs","selfhost/elf-scalar-check.gs"]})]);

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
// The complete compiler project includes both command transports and their
// transitive source dependencies, even when a module has no JavaScript seed.
export const selfhostProjectTargets=Object.freeze([...selfhostModules,nativeSourceCompilerModule,nativeSourceCommandModule,...nativeRecordBootstrapModules]);
export function readSelfhostProjectModules(root=new URL("../",import.meta.url)){
  return readSelfhostModules(selfhostProjectTargets,root,sourceModules);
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
