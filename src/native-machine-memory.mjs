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
// Ordered, byte-addressed value provenance for ordinary exclusive memory.
// Values are symbolic SSA identities, not sampled machine values. The
// retained access list preserves the actual volatile operations. Only a
// read whose complete byte sequence is already represented by the same
// value can be replaced. Overlaps, barriers and device accesses break the
// appropriate knowledge; no writes are removed by this pass.
export function planMachineMemoryFlow(memory,operations,{exclusive=[]}={}){
  const privateRanges=exclusive.map(({address,bytes})=>{
    const region=memory.range(address,bytes,"r");
    if(region.kind!=="ram")throw new Error("Expected exclusive RAM range");
    memory.range(address,bytes,"w");
    return {address,end:address+bytes};
  });
  const known=new Map(),nodes=[],retained=[],forwarded=[];
  const owned=(address,bytes)=>privateRanges.some(r=>address>=r.address&&address+bytes<=r.end);
  function remember(address,bytes,source,value){
    for(let i=0;i<bytes;i++)known.set(address+i,{source,value,bytes,index:i});
  }
  for(let index=0;index<operations.length;index++){
    const op=operations[index];
    if(op?.kind==="barrier"){
      known.clear();nodes.push({index,kind:"barrier"});retained.push(index);continue;
    }
    if(!op||!["read","write"].includes(op.kind))throw new Error("Invalid memory effect operation");
    const {address,bytes}=op,mode=op.kind==="read"?"r":"w",access=memory.access(address,bytes,mode);
    if(op.kind==="write"&&(typeof op.value!=="string"||!op.value))throw new Error("Expected symbolic memory value identity");
    const value=op.kind==="write"?{kind:"input",id:op.value}:{kind:"read",index};
    const node={index,kind:op.kind,...access,value};
    if(access.volatile){
      known.clear();nodes.push(node);retained.push(index);continue;
    }
    if(!owned(address,bytes)){
      // An access crossing a declared exclusive boundary is conservatively
      // treated as unknown, including any bytes overlapping known memory.
      for(let i=0;i<bytes;i++)known.delete(address+i);
      nodes.push(node);retained.push(index);continue;
    }
    if(op.kind==="write"){
      remember(address,bytes,index,value);
    }else{
      const first=known.get(address);
      if(first&&first.bytes===bytes&&Array.from({length:bytes},(_,i)=>{
        const fragment=known.get(address+i);
        return fragment?.source===first.source&&fragment.index===i;
      }).every(Boolean)){
        node.value=first.value;node.valueFrom=first.source;
        forwarded.push(index);nodes.push(node);continue;
      }
      remember(address,bytes,index,value);
    }
    nodes.push(node);retained.push(index);
  }
  return {nodes,retained,forwarded};
}

// Independent symbolic semantics of a function-private stack frame.
// Decoders supply actual decoded SP adjustments and word access offsets,
// never allocator locations or asserted contents.
export function createMachineStackState({wordBytes,alignment,maxBytes,reject}){
  const fail=reject??(reason=>{throw new Error("Invalid machine stack: "+reason);});
  const values=new Map();
  let stackBytes=0,released=0,stackReads=0,stackWrites=0,phase="prologue";
  const validAmount=n=>Number.isSafeInteger(n)&&n>0&&n%alignment===0;
  function access(offset){
    if(phase!=="body"||!Number.isSafeInteger(offset)||offset<0||offset%wordBytes||
      offset+wordBytes>stackBytes)fail("stack access outside aligned private frame");
  }
  return Object.freeze({
    allocate(amount){
      if(phase!=="prologue")fail("stack allocation after prologue");
      if(!validAmount(amount)||stackBytes+amount>maxBytes)fail("stack allocation size or alignment");
      stackBytes+=amount;
    },
    beginBody(){if(phase==="epilogue")fail("operation after stack release");phase="body";},
    release(amount){
      if(!validAmount(amount)||released+amount>stackBytes)fail("stack release size or alignment");
      phase="epilogue";released+=amount;
    },
    read(offset){
      access(offset);
      if(!values.has(offset))fail("uninitialized stack read");
      stackReads++;return values.get(offset);
    },
    write(offset,value){access(offset);values.set(offset,value);stackWrites++;},
    finish(){
      if(released!==stackBytes)fail("unbalanced stack frame");
      return {stackBytes,stackReads,stackWrites};
    }
  });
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
