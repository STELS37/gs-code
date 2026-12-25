import std/adler32
import std/chacha20

// Crypto/Checksum: Adler-32 RFC 1950 modulus + RFC 8439 ChaCha20 param guard.
fn solve(mod_val:int, klen:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (mod_val + std_adler32_init() + klen + std_chacha20_rounds()) : -1;
