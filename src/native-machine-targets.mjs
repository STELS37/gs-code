// ABI/ISA facts shared by extraction, independent verification, placement
// and agent discovery. No compiler or proof engine dependency.
export const machineArguments=Object.freeze([7,6,2,1,8,9]);
export const machineRegisters=Object.freeze([0,1,2,6,7,8,9,10,11]);
const rvArguments=Object.freeze([10,11,12,13,14,15,16,17]);
const rvRegisters=Object.freeze([...rvArguments,5,6,7,28,29,30,31]);
export const machineTargets=Object.freeze({
  "x86_64-sysv":Object.freeze({id:"x86_64-sysv",arguments:machineArguments,registers:machineRegisters,
    resultRegister:0,abiWidth:64,addressWidth:64,codeAlignment:1,stackAlignment:16,entryStackOffset:8,returnAddressBytes:8,
    maxStackBytes:0x7ffffff0,abi:"sysv-amd64-signed-i64-arguments/conditional-on-gs-requires"}),
  "armv7m-thumb":Object.freeze({id:"armv7m-thumb",arguments:Object.freeze([0,1,2,3]),registers:Object.freeze([0,1,2,3,12]),
    resultRegister:0,abiWidth:32,addressWidth:32,codeAlignment:2,stackAlignment:8,entryStackOffset:0,returnAddressBytes:0,
    maxStackBytes:4096,abi:"aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires"}),
  "riscv32-ilp32":Object.freeze({id:"riscv32-ilp32",arguments:rvArguments,registers:rvRegisters,
    resultRegister:10,abiWidth:32,addressWidth:32,codeAlignment:4,stackAlignment:16,entryStackOffset:0,returnAddressBytes:0,
    maxStackBytes:2032,abi:"riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires"})
});
export function machineTarget(id="x86_64-sysv"){
  if(!Object.hasOwn(machineTargets,id))throw new Error("Unknown machine target "+id);
  return machineTargets[id];
}
export function machineAssembly(target,symbol,bytes){
  const arm=target==="armv7m-thumb",rv=target==="riscv32-ilp32";
  return [...(arm?[".syntax unified",".thumb",".cpu cortex-m3"]:rv?['.option norvc','.attribute arch, "rv32im"']:[]),
    ".text",".globl "+symbol,".type "+symbol+(arm?", %function":", @function"),...(arm?[".thumb_func"]:rv?[".balign 4"]:[]),symbol+":",
    ...Array.from({length:Math.ceil(bytes.length/16)},(_,i)=>"  .byte "+Array.from(bytes.slice(i*16,i*16+16),b=>"0x"+b.toString(16).padStart(2,"0")).join(", ")),
    ".size "+symbol+", .-"+symbol,...(arm?[]:['.section .note.GNU-stack,"",@progbits']),""].join("\n");
}
