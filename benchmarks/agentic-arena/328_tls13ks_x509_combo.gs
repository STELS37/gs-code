import std/tls13_key_schedule
import std/x509_tbs_layout

// Protocol FSM: TLS 1.3 HKDF label bytes + X.509 TBSCertificate validity window.
fn solve(label_len:int, ctx_len:int) -> int =
  let pos = tls13ks_label_wire_bytes(label_len, ctx_len, 32) in
  let neg = tls13ks_label_wire_bytes(label_len, ctx_len, 65) in
  let cert = x509_validate_tbs(2, 16, 100, 200, 32, true) == 0 && x509_validate_tbs(2, 16, 200, 100, 32, true) == -3 in
  (pos > 0 && neg == -3 && cert) ? (pos + 2 + 16) : -1;
