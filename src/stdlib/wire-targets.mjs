// Source identity and native targets use the existing GS bootstrap registry.
// No wire-format algorithms are implemented in this build metadata.
export const wireModule=Object.freeze({source:"stdlib/wire.gs"});
export const httpModule=Object.freeze({source:"stdlib/http.gs",dependencies:Object.freeze([wireModule.source])});
export const wireSourceModules=Object.freeze([wireModule,httpModule]);
const bytes=Object.freeze({statusWord:0,startWord:1,lengthWord:2,successValue:1});
const metadata=Object.freeze({statusWord:30,startWord:29,lengthWord:31,successValue:1});
const requestDomains=Object.freeze({n:Object.freeze([0,4294967295])});
export const wireExecutableTargets=Object.freeze([
  Object.freeze({...wireModule,name:"native-wire-linux",linuxEntry:"wire_transform",
    linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,
      entryDomains:Object.freeze({...requestDomains,operation:Object.freeze([0,5]),mode:Object.freeze([0,3])}),outputSpan:bytes})}),
  Object.freeze({...httpModule,name:"native-http-request-linux",linuxEntry:"http_request",
    linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,entryDomains:requestDomains,outputSpan:metadata})}),
  Object.freeze({...httpModule,name:"native-http-feed-linux",linuxEntry:"http_feed",
    linuxOptions:Object.freeze({kind:"u32",entryDomains:requestDomains,outputSpan:metadata})}),
  Object.freeze({...httpModule,name:"native-http-body-linux",linuxEntry:"http_body",
    linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,outputSpan:bytes})})
]);
export const wireBootstrapTargets=Object.freeze(wireExecutableTargets.flatMap(({name,...target})=>[
  Object.freeze({...target,output:"generated/"+name+".elf",target:"linux-image",binary:true}),
  Object.freeze({...target,output:"generated/"+name+".mjs",target:"linux-receipt"})
]));
