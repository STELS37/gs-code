// Canonical GS Standard Library: std/pbkdf2 (ABI v1)
// RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 contract facade reusing std/hmac & src/stdlib/pbkdf2.gs.
import std/sha256
import std/hmac

fn std_pbkdf2_header_words() -> int = 224;

fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, out_len:int) -> int =
  let pw = ((std_max(0, password_bytes) + 3) / 4) in
  let sw = ((std_max(0, salt_bytes) + 3) / 4) in
  let ow = ((std_max(0, out_len) + 3) / 4) in
  std_pbkdf2_header_words() + pw + sw + ow;

fn std_pbkdf2_sha256_hash_len() -> int = 32;

fn std_pbkdf2_params_ok(iterations:int, out_len:int) -> int =
  (iterations > 0 && out_len > 0 && out_len <= 1048576) ? 1 : 0;

fn std_pbkdf2_blocks_needed(out_len:int) -> int =
  out_len > 0 ? ((out_len + 31) / 32) : 0;
