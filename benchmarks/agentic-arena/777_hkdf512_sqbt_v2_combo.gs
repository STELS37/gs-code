import std/hkdf_sha512
import std/sqlite_ro_btree

// Pillar 5 ABI v2 (777_hkdf512_sqbt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_hkdf_sha512_hash_len() == a && sqbt_page_type_ok(b) == 1 && sqbt_hdr_bytes(b) == 8 in
  let neg = std_hkdf_sha512_okm_len_ok(-1) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (a + b + sqbt_hdr_bytes(b) + std_hkdf_sha512_blocks_needed(a)) : -1;
