import std/idl_emitter
import std/x509_tbs_layout

// Pillar 5 Zero-MD: IDL target mask allowlist + X.509 TBSCertificate window.
fn solve(full_mask:int, serial_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = idl_target_mask_ok(16) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (full_mask + 2 + serial_len) : -1;
