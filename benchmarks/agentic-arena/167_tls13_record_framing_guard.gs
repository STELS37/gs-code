import std/tls13_record_framing

// RFC 8446 TLS 1.3 record framing positive + bad legacy_ver guard.
fn solve(enc_len:int, pad_len:int) -> int =
  let pos = tls13rf_validate_record(23, 771, enc_len) in
  let neg = tls13rf_validate_record(23, 770, enc_len) in
  (pos == 0 && neg == -2) ? tls13rf_inner_plaintext_len(enc_len, pad_len) : -1;
