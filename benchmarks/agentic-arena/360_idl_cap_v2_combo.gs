import std/idl_emitter
import std/stateful_cap_token

// Pillar 5 Zero-MD: IDL target mask allowlist + capability attenuation guard.
fn solve(full_mask:int, parent_cap:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && scap_attenuate_ok(parent_cap, 3, 100, 90) == 0 in
  let neg = idl_target_mask_ok(0) == 0 && scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (full_mask + parent_cap + 3) : -1;
