import std/service_descriptor
import std/x509_tbs_layout

// Pillar 5 Zero-MD: GSD4 service descriptor + X.509 TBSCertificate validity.
fn solve(max_bytes:int, serial_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (max_bytes + 2 + serial_len) : -1;
