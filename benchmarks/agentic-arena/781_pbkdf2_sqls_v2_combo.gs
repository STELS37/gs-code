import std/pbkdf2
import std/sqlite_ro_schema

// Pillar 5 ABI v2 (781_pbkdf2_sqls_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_pbkdf2_params_ok(a, 32) == 1 && sqls_col_count() == b && sqls_type_index() == 2 in
  let neg = std_pbkdf2_params_ok(-1, 32) == 0 && sqls_type_view() != 2 in
  (pos && neg) ? (a + b + std_pbkdf2_header_words() + sqls_type_trigger()) : -1;
