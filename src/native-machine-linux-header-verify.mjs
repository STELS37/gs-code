// Independent ELF64 header decoder shared by all Linux executable routes.
const invalid=reason=>{throw new Error("GS Linux executable: "+reason);};
const base=0x400000,entry=176;
export function checkNativeLinuxElfHeader(b){
  if(b.length<=entry)invalid("truncated image");
  const ident=Buffer.from("7f454c46020101000000000000000000","hex");
  if(!b.subarray(0,16).equals(ident))invalid("ELF identification");
  const field=(at,width,value)=>{
    const actual=width===8?b.readBigUInt64LE(at):BigInt(b.readUIntLE(at,width));
    if(actual!==BigInt(value))invalid("ELF field at "+at);
  };
  for(const [at,w,v] of [[16,2,2],[18,2,62],[20,4,1],[24,8,base+entry],[32,8,64],[40,8,0],
    [48,4,0],[52,2,64],[54,2,56],[56,2,2],[58,2,0],[60,2,0],[62,2,0],
    [64,4,1],[68,4,5],[72,8,0],[80,8,base],[88,8,base],[96,8,b.length],[104,8,b.length],[112,8,4096],
    [120,4,0x6474e551],[124,4,6],[128,8,0],[136,8,0],[144,8,0],[152,8,0],[160,8,0],[168,8,16]])field(at,w,v);
}

// Decode the actual bootstrap instructions and cBPF control flow. The
// expected policy is independently reconstructed from the protocol's
// effects, not from the GS emitter or a supplied manifest.
export function checkNativeLinuxEffectBoundary(b,{read=true,memory=false,required=false,effectRules}={}){
  if(b[entry]!==0xb8){
    if(required)invalid("required Linux effect boundary missing");
    return {bodyOffset:entry,isolation:undefined};
  }
  let p=entry;
  function take(...bytes){
    if(!b.subarray(p,p+bytes.length).equals(Buffer.from(bytes)))invalid("effect bootstrap instruction at "+p);
    p+=bytes.length;
  }
  function rel(...op){
    take(...op);
    if(p+4>b.length)invalid("truncated effect relocation");
    const v=b.readInt32LE(p);p+=4;return p+v;
  }
  // prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0); fail closed.
  take(0xb8,157,0,0,0,0xbf,38,0,0,0,0xbe,1,0,0,0,
    0x31,0xd2,0x45,0x31,0xd2,0x45,0x31,0xc0,0x0f,0x05,0x48,0x85,0xc0);
  const firstFail=rel(0x0f,0x85);
  take(0x48,0x83,0xec,16,0x66,0xc7,0x04,0x24);
  if(p+2>b.length)invalid("effect filter size");
  const count=b.readUInt16LE(p);p+=2;
  const filterAt=rel(0x48,0x8d,0x05);
  take(0x48,0x89,0x44,0x24,8);
  // seccomp(SECCOMP_SET_MODE_FILTER,0,&sock_fprog)
  take(0xb8,61,1,0,0,0xbf,1,0,0,0,0x31,0xf6,0x48,0x89,0xe2,0x0f,0x05,0x48,0x85,0xc0);
  const secondFail=rel(0x0f,0x85);
  take(0x48,0x83,0xc4,16);
  const bodyOffset=rel(0xe9);
  if(firstFail!==p||secondFail!==p)invalid("effect bootstrap failure branch");
  take(0xbf,5,0,0,0,0xb8,60,0,0,0,0x0f,0x05,0x0f,0x0b);
  if(filterAt!==p||p+count*8!==bodyOffset||bodyOffset>=b.length)invalid("effect filter or body layout");
  const kill=0x80000000,allow=0x7fff0000;
  const rules=effectRules??[
    ...(read?[{number:0,name:"read",args:[[0,0n]]}]:[]),
    {number:1,name:"write",args:[[0,1n]]},
    ...(memory?[{number:9,name:"mmap",args:[[0,0n],[2,3n],[3,34n],[4,-1n],[5,0n]]}]:[]),
    {number:60,name:"exit",args:[]}
  ];
  const expected=[];
  function equal(offset,value){
    expected.push([0x20,0,0,offset],[0x15,1,0,value],[0x06,0,0,kill]);
  }
  equal(4,0xc000003e);expected.push([0x20,0,0,0]);
  for(const rule of rules){
    const alternatives=rule.alternatives??[rule.args],
      lengths=alternatives.map((args,i)=>args.length*(i===alternatives.length-1?6:4)+1);
    expected.push([0x15,0,lengths.reduce((a,b)=>a+b,0),rule.number]);
    for(let i=0;i<alternatives.length;i++){
      const args=alternatives[i],last=i===alternatives.length-1;
      let remaining=lengths[i];
      for(const [index,value] of args){
        const u=BigInt.asUintN(64,value),at=16+8*index;
        for(const [offset,word] of [[at,Number(u&0xffffffffn)],[at+4,Number(u>>32n)]]){
          if(last)equal(offset,word);
          else{
            // A nonfinal alternative tries the next complete geometry;
            // the final alternative must reject a mismatching argument.
            remaining-=2;expected.push([0x20,0,0,offset],[0x15,0,remaining,word]);
          }
        }
      }
      expected.push([0x06,0,0,allow]);
    }
  }
  expected.push([0x06,0,0,kill]);
  if(count!==expected.length)invalid("effect filter instruction count");
  for(const [op,jt,jf,k] of expected){
    if(b.readUInt16LE(p)!==op||b[p+2]!==jt||b[p+3]!==jf||b.readUInt32LE(p+4)!==k)
      invalid("effect filter instruction at "+p);
    p+=8;
  }
  return {bodyOffset,isolation:{kind:"linux-seccomp-bpf",architecture:"x86_64",noNewPrivileges:true,
    failureExitCode:5,filterOffset:filterAt,filterInstructions:count,bodyOffset,
    setupSystemCalls:["prctl","seccomp"],defaultAction:"kill-process",
    allowed:rules.map(r=>({number:r.number,name:r.name,
      ...(r.alternatives?{alternatives:r.alternatives.map(args=>args.map(([index,value])=>({index,value:String(value)})))}:
        {arguments:r.args.map(([index,value])=>({index,value:String(value)}))})}))}};
}
