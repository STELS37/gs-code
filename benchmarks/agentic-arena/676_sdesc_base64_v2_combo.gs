import std/service_descriptor
import std/base64

// Pillar 5 Zero-MD: GSD4 service descriptor + RFC 4648 base64 length guard.
fn solve(max_bytes:int, n64:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_base64_sextet_std(65) == 0 in
  let neg = std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (max_bytes + std_base64_enc_len(n64, 1)) : -1;
