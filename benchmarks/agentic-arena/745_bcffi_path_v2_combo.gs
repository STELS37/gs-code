import std/bindgen_c_ffi
import std/path

// Pillar 5 ABI v2: C FFI pointer alignment + path separator/crossing guard.
fn solve(addr:int, sep:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (addr + 16 + sep + 1) : -1;
