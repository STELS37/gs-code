import std/bindgen_unix_sock
import std/x509_tbs_layout

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + X.509 validity window.
fn solve(path_len:int, serial_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && x509_validate_tbs(2, serial_len, 100, 200, 32, true) == 0 in
  let neg = busock_flags_safe(0) == 0 && x509_validate_tbs(2, serial_len, 200, 100, 32, true) == -3 in
  (pos && neg) ? (path_len + busock_max_path_len() + 2 + serial_len) : -1;
