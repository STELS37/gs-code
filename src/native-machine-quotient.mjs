// A proved integer result Q=N/D need not execute division. Split D into
// 2^s * odd, multiply the numerator by the inverse of odd modulo 2^W,
// then shift s bits. The range proof ensures the remaining W-s bits
// encode the exact signed/unsigned Q. This also works when N itself
// overflows the selected machine word.
export function machineScale(scale,width){
  if(typeof scale!=="bigint"||scale<=0n)throw new Error("Invalid exact quotient scale");
  let odd=scale,shift=0;
  while(odd%2n===0n){odd/=2n;shift++;}
  if(shift>=width)throw new Error("Exact quotient exceeds machine word");
  return {odd,shift,bits:width-shift};
}
export function machineQuotientRange([lo,hi],scale){
  const floor=n=>n/scale-(n<0n&&n%scale!==0n?1n:0n);
  return [-floor(-lo),floor(hi)];
}
export function machineInverseOdd(odd,width){
  // Hensel lifting: each Newton step doubles correct low bits.
  let inverse=1n;
  for(let bits=1;bits<width;bits*=2)
    inverse=BigInt.asUintN(width,inverse*(2n-odd*inverse));
  return BigInt.asIntN(width,inverse);
}
// Signed input x belongs to a residue class iff its biased unsigned
// representation y=x+2^(W-1) belongs to the shifted class. For odd d,
// modular multiplication is a permutation: y=r+d*k in the unsigned
// interval exactly when inverse(d)*(y-r) mod 2^W <= floor((2^W-1-r)/d).
// Powers of two instead use the exact low bits.
export function machineResidueClass(modulus,residue,width){
  const size=1n<<BigInt(width),mod=(x,d)=>(x%d+d)%d;
  if(modulus<2n||modulus>=size||residue<0n||residue>=modulus)throw new Error("Invalid machine residue class");
  if((modulus&(modulus-1n))===0n)return {mask:modulus-1n,limit:residue};
  if(modulus%2n===0n)throw new Error("Expected coprime residue factors");
  const bias=size/2n,r=mod(residue+bias,modulus);
  return {offset:BigInt.asIntN(width,bias-r),inverse:machineInverseOdd(modulus,width),limit:(size-1n-r)/modulus};
}
// One common signed image serves every residue of the same odd modulus.
// For y=x+B, the unsigned image of y=r'+p*k is inv(p)*r'+k
// (mod 2^W). The class for r'=0 includes zero, hence bijectivity
// rules out any other interval wrapping through zero. The checked
// endpoint also provides a direct certificate for the chosen class.
export function machineResidueImage(modulus,residue,width){
  const size=1n<<BigInt(width),bias=size/2n;
  if(modulus<3n||modulus>=size||modulus%2n===0n||residue<0n||residue>=modulus)
    throw new Error("Invalid odd machine residue image");
  const coefficient=machineInverseOdd(modulus,width),shifted=(residue+bias)%modulus,
    lo=BigInt.asUintN(width,coefficient*shifted),hi=lo+(size-1n-shifted)/modulus+1n;
  if(BigInt.asUintN(width,coefficient*modulus)!==1n||hi>size)
    throw new Error("Invalid machine residue interval certificate");
  return {coefficient,constant:BigInt.asIntN(width,coefficient*bias+bias),lo:lo-bias,hi:hi-bias};
}
export function quotientArithmeticRoot(root,scale,width){
  const {odd}=machineScale(scale,width),inverse=machineInverseOdd(odd,width);
  return inverse===1n?root:{op:"mul",type:"int",args:[root,{op:"literal",type:"int",value:String(inverse)}]};
}
// Append exact-quotient finalization to a verified arithmetic candidate.
// Its existing ABI epilogue has already restored all private stack space.
export function finishMachineQuotient(candidate,target,width,interpretation,scale){
  if(scale===1n)return candidate;
  const {shift}=machineScale(scale,width),signed=interpretation==="signed",bytes=Buffer.from(candidate.bytes);
  let ret,tail=Buffer.alloc(0),instructions=0;
  if(target==="x86_64-sysv"){
    ret=Buffer.from([0xc3]);
    if(shift){
      tail=Buffer.from([...(width===64?[0x48]:[]),0xc1,signed?0xf8:0xe8,shift]);instructions++;
    }
    if(width===32&&signed){tail=Buffer.concat([tail,Buffer.from([0x48,0x63,0xc0])]);instructions++;}
  }else if(target==="armv7m-thumb"){
    ret=Buffer.from([0x70,0x47]);
    if(shift){tail=Buffer.alloc(2);tail.writeUInt16LE((signed?0x1000:0x0800)|(shift<<6));instructions++;}
  }else if(target==="riscv32-ilp32"){
    ret=Buffer.from([0x67,0x80,0,0]);
    if(shift){tail=Buffer.alloc(4);tail.writeUInt32LE(((signed?0x40000000:0)|(shift<<20)|0x55513)>>>0);instructions++;}
  }else throw new Error("Unknown quotient target");
  if(!bytes.subarray(-ret.length).equals(ret))throw new Error("Invalid arithmetic return");
  return {...candidate,bytes:Buffer.concat([bytes.subarray(0,-ret.length),tail,ret]),
    instructions:candidate.instructions+instructions,cost:candidate.cost+instructions};
}
