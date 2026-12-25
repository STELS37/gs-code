import std/char-class
import std/crc32_ieee
import std/zigzag
import std/utf16
import std/sha1
import std/hmac_sha1
import std/totp

// Arena v2 expansion (860_zero_use_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_cc_is_key_char(97) == 1 && crc32_ieee_len_ok(b) == 1 && zigzag32_encode(a) == 24 && utf16_ok_code() == 0 && std_sha1_digest_bytes() == 20 && std_hmac_sha1_digest_size() == 20 && std_totp_min_digits() == 6 in
  ok ? (zigzag32_encode(a) + b + std_sha1_digest_bytes() + std_totp_default_step()) : -1;
