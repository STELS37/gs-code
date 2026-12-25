// Canonical dependency and physical projections for GS-owned PNG decoding.
import {compressionModule} from "./compression-targets.mjs";
export const pngDecodeModule=Object.freeze({source:"stdlib/png-decode.gs",dependencies:Object.freeze([compressionModule.source])});
export const pngDecodeSourceModules=Object.freeze([pngDecodeModule]);
export const pngDecodeDomains=Object.freeze({
  n:Object.freeze([0,4294967295]),start:Object.freeze([0,4294967295]),
  outputDepth:Object.freeze([8,16]),format:Object.freeze([0,2])
});
const span=Object.freeze({statusWord:0,startWord:1,lengthWord:2,successValue:1});
export const pngDecodeExecutableTargets=Object.freeze([
  ["inspect","pngd_inspect",false,["n"]],["extract","pngd_extract",false,["n"]],
  ["plan","pngd_plan",false,["outputDepth"]],["finish","pngd_finish",true,["outputDepth"]]
].map(([name,linuxEntry,pixels,parameters])=>Object.freeze({...pngDecodeModule,
  name:"native-png-"+name+"-linux",linuxEntry,
  linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,
    entryDomains:Object.freeze(Object.fromEntries(parameters.map(p=>[p,pngDecodeDomains[p]]))),
    ...(pixels?{outputSpan:span}:{})})})));
export const pngDecodeBootstrapTargets=Object.freeze([
  Object.freeze({...pngDecodeModule,output:"../../scripts/legacy-archive/generated/native-png-decode.mjs",target:"record-buffer",
    recordEntries:Object.freeze(["pngd_inspect","pngd_extract","pngd_plan","pngd_expand","pngd_expand_at","pngd_finish","compression_inflate"]),
    recordKind:"u32",recordWordABI:true,recordDomains:pngDecodeDomains}),
  ...pngDecodeExecutableTargets.flatMap(({name,...target})=>[
    Object.freeze({...target,output:"generated/"+name+".elf",target:"linux-image",binary:true}),
    Object.freeze({...target,output:"generated/"+name+".mjs",target:"linux-receipt"})
  ])
]);
