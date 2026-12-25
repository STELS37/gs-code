import std/bindgen_c_ffi
import std/uuid

// Pillar 5 ABI v2: C FFI pointer alignment + RFC 4122/9562 UUID guard.
fn solve(addr:int, ver:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_uuid_version_valid(ver) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (addr + 16 + std_uuid_str_len() + ver) : -1;
