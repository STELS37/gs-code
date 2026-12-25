import std/chacha20_poly1305
import std/sqlite_ro_btree

// Pillar 5 ABI v2 (783_aead_sqbt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_aead_nonce_len() == a && sqbt_page_type_ok(b) == 1 && sqbt_hdr_bytes(b) == 8 in
  let neg = sqbt_page_type_ok(1) == 0 && sqbt_err_bounds() != 0 in
  (pos && neg) ? (a + b + std_aead_key_len() + sqbt_hdr_bytes(b)) : -1;
