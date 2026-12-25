import std/stateful_cap_token

// Zero-MD Pillar 5: capability attenuation monotonicity + forbidden escalation guard.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = scap_attenuate_ok(parent_cap, child_cap, 100, 80) in
  let neg = scap_attenuate_ok(parent_cap, 15, 100, 80) in
  (pos == 0 && neg == -1) ? (parent_cap + child_cap) : -1;
