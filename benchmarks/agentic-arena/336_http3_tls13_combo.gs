import std/http3_frame
import std/tls13_record_framing

// Protocol: HTTP/3 forbidden PRIORITY check + TLS 1.3 record framing guard.
fn solve(h3_len:int, enc_len:int) -> int =
  let pos = h3f_validate_frame(0, h3_len, false, 4096) == 0 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = h3f_validate_frame(2, h3_len, false, 4096) == -1 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (h3_len + 4096 + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
