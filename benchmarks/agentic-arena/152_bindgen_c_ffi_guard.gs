import std/bindgen_c_ffi

// Zero-MD Pillar 5: C FFI word alignment + GSE4 region geometry invariant.
fn solve(addr:int, hdr_cap:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, hdr_cap, 64, 16) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && bcffi_errno_map(0) == 0 in
  (pos && neg) ? (addr + hdr_cap) : -1;
