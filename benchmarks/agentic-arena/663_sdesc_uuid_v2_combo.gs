import std/service_descriptor
import std/uuid

// Pillar 5 Zero-MD: GSD4 service descriptor + RFC 4122/9562 UUID guard.
fn solve(max_bytes:int, ver:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_uuid_version_valid(ver) == 1 in
  let neg = std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (max_bytes + std_uuid_str_len() + ver) : -1;
