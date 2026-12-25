import std/adler32
import std/hmac

// Crypto/Checksum: Adler-32 RFC 1950 modulus + HMAC-SHA256 RFC 2104 constants.
fn solve(mod_val:int, bs:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  pos ? (mod_val + std_adler32_init() + bs + std_hmac_sha256_digest_size()) : -1;
