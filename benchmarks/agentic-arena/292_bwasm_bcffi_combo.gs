import std/bindgen_wasm
import std/bindgen_c_ffi

// Cross-module: WASM linear memory page alignment + C FFI pointer alignment guard.
fn solve(mem_bytes:int, addr:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (mem_bytes + addr + 16) : -1;
