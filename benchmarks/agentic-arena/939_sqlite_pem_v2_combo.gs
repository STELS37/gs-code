import std/sqlite-ro
import std/pem

// Arena v2 expansion (939_sqlite_pem_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (std_sqlite_magic0() & 255) + std_pem_max_label_len() + std_pem_label_len_ok(a) + a + b;
