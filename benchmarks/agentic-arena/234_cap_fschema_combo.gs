import std/stateful_cap_token
import std/frame_envelope_schema

// Cross-module: capability attenuation + GSE4 wire byte budget.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = scap_attenuate_ok(parent_cap, child_cap, 100, 90) == 0 && fschema_cap_mask_ok(child_cap) == 1 in
  let neg = scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (fschema_wire_bytes(16, 8) + parent_cap + child_cap) : -1;
