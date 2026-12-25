import std/chacha20_poly1305
import std/sqlite_ro_schema

// Pillar 5 ABI v2 (784_aead_sqls_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_aead_tag_len() == a && sqls_col_count() == b && sqls_type_trigger() == 4 in
  let neg = sqls_type_table() != 4 && std_aead_key_len() != 0 in
  (pos && neg) ? (a + b + std_aead_nonce_len() + sqls_type_index()) : -1;
