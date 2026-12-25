import std/frame-abi
import std/bindgen_c_ffi

// Pillar 5 ABI v2: Frame ABI v1 header words + C FFI pointer alignment contract.
fn solve(hdr_words:int, addr:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 in
  let neg = fabi_err_bad_magic() == 1 && bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + addr + 16) : -1;
