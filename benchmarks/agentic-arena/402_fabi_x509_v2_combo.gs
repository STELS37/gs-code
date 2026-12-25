import std/frame-abi
import std/x509_tbs_layout

// Pillar 5 ABI v2: Frame ABI v1 header + X.509 TBSCertificate validity window.
fn solve(hdr_words:int, serial_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = fabi_err_bad_version() == 2 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (hdr_words * 10 + 1 + 2 + serial_len) : -1;
