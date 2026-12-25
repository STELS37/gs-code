import std/service_descriptor
import std/poly1305

// Pillar 5 Zero-MD: GSD4 service descriptor + RFC 8439 Poly1305 tag guard.
fn solve(max_bytes:int, klen:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (max_bytes + klen + 16) : -1;
