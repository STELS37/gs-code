import std/hkdf_sha512
import std/sqlite_ro_schema

// Pillar 5 ABI v2 (778_hkdf512_sqls_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_hkdf_sha512_okm_len_ok(a) == 1 && sqls_col_count() == b && sqls_type_table() == 1 in
  let neg = std_hkdf_sha512_okm_len_ok(17000) == 0 && sqls_type_trigger() != 1 in
  (pos && neg) ? (a + b + std_hkdf_sha512_blocks_needed(a) + sqls_type_view()) : -1;
