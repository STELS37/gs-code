import std/pbkdf2
import std/sqlite_ro_header

// Pillar 5 ABI v2 (779_pbkdf2_sqhdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_pbkdf2_params_ok(a, 32) == 1 && sqhdr_page_size_ok(b) == 1 && sqhdr_ok() == 0 in
  let neg = std_pbkdf2_params_ok(0, 32) == 0 && sqhdr_err_magic() != 0 in
  (pos && neg) ? (a + b + std_pbkdf2_sha256_hash_len() + sqhdr_size_bytes()) : -1;
