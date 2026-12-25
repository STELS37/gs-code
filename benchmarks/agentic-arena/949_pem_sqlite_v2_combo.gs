import std/pem
import std/sqlite-ro

// Arena v2 expansion (949_pem_sqlite_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_pem_max_label_len() + std_pem_label_len_ok(a) + (std_sqlite_magic0() & 255) + a + b;
