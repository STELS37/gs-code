import std/hmac
import std/hkdf_sha512

// Cross-module: HMAC-SHA256 RFC 2104 ipad/opad + HKDF-SHA512 OKM bound guard.
fn solve(bs:int, okm:int) -> int =
  let pos = std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 && std_hmac_opad_byte() == 92 && std_hkdf_sha512_okm_len_ok(okm) == 1 in
  let neg = std_hkdf_sha512_okm_len_ok(20000) == 0 in
  (pos && neg) ? (bs + std_hmac_sha256_digest_size() + okm + std_hkdf_sha512_blocks_needed(okm)) : -1;
