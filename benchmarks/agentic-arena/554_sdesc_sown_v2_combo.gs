import std/service_descriptor
import std/storage-ownership

// Pillar 5 Zero-MD: GSD4 service descriptor + storage ownership release guard.
fn solve(max_bytes:int, refc:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_owner_can_release(refc) == 1 in
  let neg = std_owner_can_release(0) == 0 in
  (pos && neg) ? (max_bytes + refc) : -1;
