import std/tls13_record_framing
import std/tls13_key_schedule

// Cross-module: TLS 1.3 record plaintext + HkdfLabel wire bytes.
fn solve(enc_len:int, pad_len:int) -> int =
  let pt = tls13rf_inner_plaintext_len(enc_len, pad_len) in
  let lb = tls13ks_label_wire_bytes(12, 32, 32) in
  (pt > 0 && lb > 0) ? (pt + lb) : -1;
