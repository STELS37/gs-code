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
