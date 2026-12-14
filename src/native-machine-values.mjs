// Fixed-width machine values are distinct from GS mathematical integers.
// Operations use SMT-LIB bit-vector shift/overflow semantics.
export function machineWord(width){
  if(!Number.isSafeInteger(width)||width<1||width>65536)throw new Error("Invalid machine word width");
  const w=BigInt(width),modulus=1n<<w,mask=modulus-1n,sign=modulus>>1n;
  const unsigned=x=>BigInt(x)&mask;
  const signed=x=>{const n=unsigned(x);return n>=sign?n-modulus:n;};
  const count=x=>unsigned(x);
  const resize=(target,extend)=>{if(extend?target<width:target>width)throw new Error("Invalid machine conversion width");return machineWord(target);};
  return Object.freeze({width,modulus,mask,unsigned,signed,
    fitsUnsigned:x=>BigInt(x)>=0n&&BigInt(x)<=mask,
    fitsSigned:x=>BigInt(x)>=-sign&&BigInt(x)<sign,
    add:(a,b)=>unsigned(unsigned(a)+unsigned(b)),
    sub:(a,b)=>unsigned(unsigned(a)-unsigned(b)),
    mul:(a,b)=>unsigned(unsigned(a)*unsigned(b)),
    neg:a=>unsigned(-unsigned(a)),
    not:a=>unsigned(~unsigned(a)),
    and:(a,b)=>unsigned(unsigned(a)&unsigned(b)),
    or:(a,b)=>unsigned(unsigned(a)|unsigned(b)),
    xor:(a,b)=>unsigned(unsigned(a)^unsigned(b)),
    shl:(a,b)=>count(b)>=w?0n:unsigned(unsigned(a)<<count(b)),
    lshr:(a,b)=>count(b)>=w?0n:unsigned(a)>>count(b),
    ashr:(a,b)=>count(b)>=w?(signed(a)<0n?mask:0n):unsigned(signed(a)>>count(b)),
    ult:(a,b)=>unsigned(a)<unsigned(b),
    slt:(a,b)=>signed(a)<signed(b),
    zeroExtend:(a,target)=>resize(target,true).unsigned(unsigned(a)),
    signExtend:(a,target)=>resize(target,true).unsigned(signed(a)),
    truncate:(a,target)=>resize(target,false).unsigned(unsigned(a))
  });
}
