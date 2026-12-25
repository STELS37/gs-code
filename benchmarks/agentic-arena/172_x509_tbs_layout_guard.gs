import std/x509_tbs_layout

// X.509 TBSCertificate positive + inverted validity window fail-closed guard.
fn solve(ver:int, serial_len:int) -> int =
  let pos = x509_validate_tbs(ver, serial_len, 100, 200, 32, true) in
  let neg = x509_validate_tbs(ver, serial_len, 200, 100, 32, true) in
  (pos == 0 && neg == -3) ? (ver + serial_len) : -1;
