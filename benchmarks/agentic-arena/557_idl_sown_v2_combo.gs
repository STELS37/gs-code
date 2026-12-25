import std/idl_emitter
import std/storage-ownership

// Pillar 5 Zero-MD: IDL target mask allowlist + storage ownership release guard.
fn solve(full_mask:int, refc:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_owner_can_release(refc) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_owner_can_release(0) == 0 in
  (pos && neg) ? (full_mask + refc) : -1;
