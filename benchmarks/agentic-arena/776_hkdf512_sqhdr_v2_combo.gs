import std/hkdf_sha512
import std/sqlite_ro_header

// Pillar 5 ABI v2 (776_hkdf512_sqhdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_hkdf_sha512_okm_len_ok(a) == 1 && sqhdr_page_size_ok(b) == 1 && sqhdr_size_bytes() == 100 in
  let neg = std_hkdf_sha512_okm_len_ok(16321) == 0 && sqhdr_page_size_ok(100) == 0 in
  (pos && neg) ? (a + std_hkdf_sha512_blocks_needed(a) + sqhdr_size_bytes() + b) : -1;
