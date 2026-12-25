import std/chacha20
import std/poly1305

// Cross-module: RFC 8439 ChaCha20-Poly1305 AEAD key/nonce/tag contract.
fn solve(klen:int, tlen:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && std_poly1305_params_ok(klen, tlen) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (klen + 12 + tlen) : -1;
