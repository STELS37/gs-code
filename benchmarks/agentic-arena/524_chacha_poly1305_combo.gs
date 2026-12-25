import std/chacha20
import std/poly1305

// Crypto: RFC 8439 ChaCha20 + Poly1305 AEAD param guards.
fn solve(klen1:int, klen2:int) -> int =
  let pos = std_chacha20_params_ok(klen1, 12, 0) == 1 && std_poly1305_params_ok(klen2, 16) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 && std_poly1305_params_ok(klen2, 8) == 0 in
  (pos && neg) ? (klen1 + std_chacha20_rounds() + klen2 + 16) : -1;
