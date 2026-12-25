import std/adler32
import std/poly1305

// Crypto/Checksum: Adler-32 RFC 1950 modulus + RFC 8439 Poly1305 tag guard.
fn solve(mod_val:int, klen:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (mod_val + std_adler32_init() + klen + 16) : -1;
