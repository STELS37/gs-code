import std/pbkdf2
import std/sqlite_ro_btree

// Pillar 5 ABI v2 (780_pbkdf2_sqbt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_pbkdf2_params_ok(a, 64) == 1 && sqbt_page_type_ok(b) == 1 && sqbt_ok() == 0 in
  let neg = std_pbkdf2_params_ok(a, -1) == 0 && sqbt_page_type_ok(0) == 0 in
  (pos && neg) ? (a + b + std_pbkdf2_blocks_needed(64) + sqbt_hdr_bytes(b)) : -1;
