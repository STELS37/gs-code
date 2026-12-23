// Shared bounded wire geometry. Intentionally has no compiler/prover imports:
// loading either checker must not depend on cyclic ESM initialization order.
export const linearCheckerLimits=Object.freeze({coefficient:2147483647n,width:1024,
  rows:65536,rowCells:262144,maxWork:2000000,defaultWork:200000,memoryPages:128});

export function encodeLinearCheckerRequest(input,workspaceCells){
  if(!(input instanceof Int32Array)||!Number.isSafeInteger(workspaceCells)||workspaceCells<0)
    throw new TypeError("Expected signed cells and a nonnegative workspace length");
  const frame=Buffer.alloc(16+input.length*4);
  frame.writeBigUInt64LE(BigInt(workspaceCells));frame.writeBigUInt64LE(BigInt(input.length),8);
  input.forEach((value,i)=>frame.writeInt32LE(value,16+i*4));return frame;
}
