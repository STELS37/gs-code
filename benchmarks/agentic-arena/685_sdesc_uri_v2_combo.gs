import std/service_descriptor
import std/uri

// Pillar 5 Zero-MD: GSD4 service descriptor + URI byte safety bound.
fn solve(max_bytes:int, max_uri:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (max_bytes + max_uri) : -1;
