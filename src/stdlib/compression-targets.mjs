// Canonical source dependencies and bootstrap projections, not host codecs.
export const compressionModule=Object.freeze({source:"stdlib/compression.gs"});
export const pngModule=Object.freeze({source:"stdlib/png.gs",dependencies:Object.freeze([compressionModule.source])});
export const compressionSourceModules=Object.freeze([compressionModule,pngModule]);
export const compressionDomains=Object.freeze({n:Object.freeze([0,4294967295]),operation:Object.freeze([0,2]),format:Object.freeze([0,2])});
export const pngDomains=Object.freeze({width:Object.freeze([1,1073741823]),height:Object.freeze([1,1073741823])});
const span=Object.freeze({statusWord:0,startWord:1,lengthWord:2,successValue:1});
export const compressionRegionOptions=Object.freeze({kind:"u32",zeroOwned:true,entryDomains:compressionDomains,outputSpan:span});
export const pngRegionOptions=Object.freeze({kind:"u32",zeroOwned:true,entryDomains:pngDomains,outputSpan:span});
const images=[
  {...compressionModule,name:"native-compression-linux",linuxEntry:"compression_transform",linuxOptions:compressionRegionOptions},
  {...pngModule,name:"native-png-linux",linuxEntry:"png_encode",linuxOptions:pngRegionOptions}
];
export const compressionBootstrapTargets=Object.freeze([
  Object.freeze({...pngModule,output:"../../scripts/legacy-archive/generated/native-png.mjs",target:"record-buffer",
    recordEntries:Object.freeze(["png_encode"]),recordKind:"u32",recordWordABI:true,recordDomains:pngDomains}),
  ...images.flatMap(({name,...target})=>[
    Object.freeze({...target,output:"generated/"+name+".elf",target:"linux-image",binary:true}),
    Object.freeze({...target,output:"generated/"+name+".mjs",target:"linux-receipt"})
  ])
]);
