import std/bindgen_http_json
import std/tls13_key_schedule

// Pillar 5 ABI v2 (775_bhttp_tls13ks_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bhttp_content_len_ok(a) == 1 && tls13ks_prefix_len() == b && tls13ks_ok() == 0 in
  let neg = bhttp_content_len_ok(-5) == 0 && tls13ks_max_out() != 32 in
  (pos && neg) ? (a + b + tls13ks_max_label() + bhttp_target_id()) : -1;
