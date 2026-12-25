import std/tls13_key_schedule
import std/sqlite_ro_header

// Pillar 5 ABI v2 (785_tls13ks_sqhdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = tls13ks_prefix_len() == a && sqhdr_page_size_ok(b) == 1 && tls13ks_max_out() == 64 in
  let neg = sqhdr_err_format() != 0 && tls13ks_max_label() != 0 in
  (pos && neg) ? (a + b + tls13ks_max_out() + sqhdr_size_bytes()) : -1;
