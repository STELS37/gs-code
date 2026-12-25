import std/bindgen_c_ffi
import std/bindgen_wasm

// Pillar 5 ABI v2: C FFI pointer alignment + WASM linear memory alignment.
fn solve(addr:int, mem_bytes:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (addr + 16 + mem_bytes) : -1;
