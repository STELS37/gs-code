import std/idl_emitter
import std/bindgen_c_ffi

// Cross-module: IDL target mask allowlist + C FFI pointer alignment invariant.
fn solve(addr:int, hdr_cap:int) -> int =
  let pos = idl_target_mask_ok(1) == 1 && bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, hdr_cap, 64, 16) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && idl_target_mask_ok(16) == 0 && bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + hdr_cap) : -1;
