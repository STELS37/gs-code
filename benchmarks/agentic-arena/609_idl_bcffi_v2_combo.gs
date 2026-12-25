import std/idl_emitter
import std/bindgen_c_ffi

// Pillar 5 Zero-MD: IDL target mask allowlist + C FFI pointer alignment.
fn solve(full_mask:int, addr:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (full_mask + addr + 16) : -1;
