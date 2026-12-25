// Physical projections of one source-owned image implementation.
export const rasterImageModule=Object.freeze({source:"stdlib/raster-image.gs",dependencies:Object.freeze(["selfhost/raster-pixels.gs"])});
export const rasterImageSourceModules=Object.freeze([Object.freeze({source:"selfhost/raster-pixels.gs"}),rasterImageModule]);
export const rasterImageDomains=Object.freeze({
  sw:Object.freeze([0,1073741823]),sh:Object.freeze([0,1073741823]),
  dw:Object.freeze([0,1073741823]),dh:Object.freeze([0,1073741823]),
  tw:Object.freeze([0,1073741823]),th:Object.freeze([0,1073741823]),
  base:Object.freeze([0,1073741823]),cx:Object.freeze([0,1073741823]),cy:Object.freeze([0,1073741823]),
  cw:Object.freeze([0,1073741823]),ch:Object.freeze([0,1073741823]),orientation:Object.freeze([0,8]),filter:Object.freeze([0,1]),
  left:Object.freeze([-2147483648,2147483647]),top:Object.freeze([-2147483648,2147483647]),opacity:Object.freeze([0,255])
});
const span=Object.freeze({statusWord:0,startWord:1,lengthWord:2,successValue:1});
const domains=(...names)=>Object.freeze(Object.fromEntries(names.map(name=>[name,rasterImageDomains[name]])));
export const rasterImageExecutableTargets=Object.freeze([
  ["transform","image_transform",{}],
  ["resize","image_resize",domains("sw","sh","tw","th","orientation","filter")],
  ["composite","image_composite",domains("sw","sh","dw","dh","left","top","opacity")]
].map(([name,linuxEntry,entryDomains])=>Object.freeze({...rasterImageModule,
  name:"native-image-"+name+"-linux",linuxEntry,
  linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,preciseDomains:true,entryDomains,outputSpan:span})})));
export const rasterImageBootstrapTargets=Object.freeze([
  Object.freeze({...rasterImageModule,output:"../../scripts/legacy-archive/generated/native-raster-image.mjs",target:"record-buffer",
    recordEntries:Object.freeze(["image_transform","image_transform_values","image_resize","image_composite"]),recordKind:"u32",recordWordABI:true,
    recordPreciseDomains:true,recordDomains:rasterImageDomains}),
  ...rasterImageExecutableTargets.flatMap(({name,...target})=>[
    Object.freeze({...target,output:"generated/"+name+".elf",target:"linux-image",binary:true}),
    Object.freeze({...target,output:"generated/"+name+".mjs",target:"linux-receipt"})
  ])
]);
