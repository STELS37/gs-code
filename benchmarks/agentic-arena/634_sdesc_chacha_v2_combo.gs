import std/service_descriptor
import std/chacha20

// Pillar 5 Zero-MD: GSD4 service descriptor + RFC 8439 ChaCha20 param guard.
fn solve(max_bytes:int, klen:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (max_bytes + klen + std_chacha20_rounds()) : -1;
