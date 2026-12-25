import std/bindgen_c_ffi
import std/tls13_record_framing

// Pillar 5 ABI v2: C FFI pointer alignment + TLS 1.3 record framing guard.
fn solve(addr:int, enc_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (addr + 16 + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
