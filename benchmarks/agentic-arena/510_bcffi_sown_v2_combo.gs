import std/bindgen_c_ffi
import std/storage-ownership

// Pillar 5 ABI v2: C FFI pointer alignment + storage ownership release guard.
fn solve(addr:int, refc:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_owner_can_release(refc) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_owner_can_release(0) == 0 in
  (pos && neg) ? (addr + 16 + refc) : -1;
