import std/service_descriptor
import std/tls13_record_framing

// Pillar 5 Zero-MD: GSD4 service descriptor + TLS 1.3 record framing guard.
fn solve(max_bytes:int, enc_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (max_bytes + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
