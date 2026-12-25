import std/http2_frame
import std/tls13_record_framing

// Cross-module: HTTP/2 frame header limit + TLS 1.3 record framing/legacy_ver guard.
fn solve(h2_len:int, enc_len:int) -> int =
  let pos = h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = h2f_validate_header(20000, 0, 0, 1, 16384) == -1 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (h2_len + h2f_header_len() + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
