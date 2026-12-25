import std/bindgen_unix_sock
import std/tls13_record_framing

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + TLS 1.3 record framing.
fn solve(path_len:int, enc_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = busock_flags_safe(0) == 0 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (path_len + busock_max_path_len() + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
