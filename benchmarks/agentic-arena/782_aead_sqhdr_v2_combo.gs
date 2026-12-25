import std/chacha20_poly1305
import std/sqlite_ro_header

// Pillar 5 ABI v2 (782_aead_sqhdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_aead_key_len() == a && sqhdr_page_size_ok(b) == 1 && std_aead_tag_len() == 16 in
  let neg = sqhdr_page_size_ok(511) == 0 && std_aead_nonce_len() != 32 in
  (pos && neg) ? (a + b + std_aead_tag_len() + sqhdr_size_bytes()) : -1;
