import std/tls13_record_framing
import std/x509_tbs_layout

// Cross-module: TLS 1.3 record framing + X.509 TBSCertificate validity window guard.
fn solve(enc_len:int, serial_len:int) -> int =
  let pos = tls13rf_validate_record(23, 771, enc_len) == 0 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = tls13rf_validate_record(23, 770, enc_len) == -2 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (tls13rf_inner_plaintext_len(enc_len, 16) + 2 + serial_len) : -1;
