import std/bindgen_c_ffi
import std/storage-rotate

// Pillar 5 ABI v2: C FFI pointer alignment + ring rotation wraparound.
fn solve(addr:int, cur:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (addr + 16 + std_srot_header_bytes()) : -1;
