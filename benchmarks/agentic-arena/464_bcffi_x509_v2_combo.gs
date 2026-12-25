import std/bindgen_c_ffi
import std/x509_tbs_layout

// Pillar 5 ABI v2: C FFI pointer alignment + X.509 TBSCertificate window.
fn solve(addr:int, serial_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (addr + 16 + 2 + serial_len) : -1;
