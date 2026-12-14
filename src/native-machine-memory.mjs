// Physical address-space declarations are separate from arithmetic semantics.
// Explicit device registers retain ordered, volatile access identities.
export function createMachineMemory({addressBits=32,regions,registers=[]}){
  if(!Number.isSafeInteger(addressBits)||addressBits<1||addressBits>53)throw new Error("Invalid physical address width");
  const limit=2**addressBits,integer=x=>Number.isSafeInteger(x)&&x>=0;
  const names=new Set();
  const rs=regions.map(r=>{
    if(typeof r.name!=="string"||!r.name||names.has(r.name)||!integer(r.base)||!integer(r.size)||!r.size||
      r.base+r.size>limit||!["ram","rom","device"].includes(r.kind)||typeof r.permissions!=="string"||!/^[rwx]+$/.test(r.permissions))
      throw new Error("Invalid physical region");
    names.add(r.name);return Object.freeze({...r,end:r.base+r.size});
  }).sort((a,b)=>a.base-b.base);
  if(rs.some((r,i)=>i&&r.base<rs[i-1].end))throw new Error("Overlapping physical regions");
  const regs=new Map(),regAddresses=new Map();
  for(const r of registers){
    if(typeof r.name!=="string"||!r.name||regs.has(r.name)||!integer(r.address)||![1,2,4,8].includes(r.bytes)||
      r.address%r.bytes||!["r","w","rw"].includes(r.permissions)||r.volatile!==true)
      throw new Error("Invalid device register");
    const region=rs.find(v=>r.address>=v.base&&r.address+r.bytes<=v.end);
    if(region?.kind!=="device"||[...r.permissions].some(p=>!region.permissions.includes(p))||
      [...regAddresses.values()].some(v=>r.address<v.address+v.bytes&&v.address<r.address+r.bytes))
      throw new Error("Invalid or overlapping device register");
    const register=Object.freeze({...r,region:region.name});regs.set(r.name,register);regAddresses.set(r.address,register);
  }
  function range(address,bytes,permission,alignment=1){
    if(!integer(address)||!integer(bytes)||!bytes||!integer(alignment)||!alignment||address%alignment||
      !["r","w","x"].includes(permission)||address+bytes>limit)
      throw new Error("Invalid physical access range");
    const region=rs.find(r=>address>=r.base&&address+bytes<=r.end);
    if(!region||!region.permissions.includes(permission))throw new Error("Unmapped or unauthorized physical access");
    return region;
  }
  function access(address,bytes,permission){
    if(![1,2,4,8].includes(bytes)||!["r","w"].includes(permission))throw new Error("Invalid physical access width or mode");
    const region=range(address,bytes,permission,bytes);
    if(region.kind==="device"){
      const register=regAddresses.get(address);
      if(!register||register.bytes!==bytes||!register.permissions.includes(permission))throw new Error("Invalid device register access");
      return Object.freeze({region:region.name,register:register.name,address,bytes,permission,volatile:true});
    }
    return Object.freeze({region:region.name,address,bytes,permission,volatile:false});
  }
  function device(name,permission){
    const r=regs.get(name);if(!r)throw new Error("Unknown device register "+name);
    return access(r.address,r.bytes,permission);
  }
  return Object.freeze({addressBits,regions:Object.freeze(rs),registers:Object.freeze([...regs.values()]),range,access,device});
}
// AN385 board memory model. Use the documented, implemented SRAM subset,
// not its larger alias/reserved windows. Firmware image starts at reset 0.
export const mps2An385=Object.freeze({id:"mps2-an385",target:"armv7m-thumb",vectorBase:0,vectorBytes:256,
  stackTop:0x20010000,stackBytes:4096,resultBase:0x20000000,
  memory:createMachineMemory({regions:[
    {name:"boot-sram",base:0,size:0x400000,kind:"ram",permissions:"rwx"},
    {name:"data-sram",base:0x20000000,size:0x400000,kind:"ram",permissions:"rw"},
    {name:"uart0",base:0x40004000,size:0x1000,kind:"device",permissions:"rw"}
  ],registers:[
    {name:"uart0.data",address:0x40004000,bytes:4,permissions:"rw",volatile:true},
    {name:"uart0.state",address:0x40004004,bytes:4,permissions:"r",volatile:true},
    {name:"uart0.control",address:0x40004008,bytes:4,permissions:"rw",volatile:true},
    {name:"uart0.bauddiv",address:0x40004010,bytes:4,permissions:"rw",volatile:true}
  ]})});
