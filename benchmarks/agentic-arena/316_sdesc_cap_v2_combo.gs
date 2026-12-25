import std/service_descriptor
import std/stateful_cap_token

// Pillar 5 Zero-MD: GSD4 service descriptor + capability token attenuation.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, 1000, 255) == 0 && scap_attenuate_ok(parent_cap, child_cap, 100, 90) == 0 in
  let neg = scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (1000 + parent_cap + child_cap) : -1;
