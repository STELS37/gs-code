import std/bindgen_unix_sock
import std/tls13_key_schedule

// Pillar 5 ABI v2 (764_busock_tls13ks_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && tls13ks_max_out() == a && tls13ks_prefix_len() == 6 in
  let neg = busock_path_len_ok(108) == 0 && tls13ks_ok() == 0 in
  (pos && neg) ? (a + b + tls13ks_max_label() + tls13ks_prefix_len()) : -1;
