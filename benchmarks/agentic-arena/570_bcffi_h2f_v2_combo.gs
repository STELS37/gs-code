import std/bindgen_c_ffi
import std/http2_frame

// Pillar 5 ABI v2: C FFI pointer alignment + HTTP/2 9-byte frame header.
fn solve(addr:int, h2_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (addr + 16 + h2_len + h2f_header_len()) : -1;
