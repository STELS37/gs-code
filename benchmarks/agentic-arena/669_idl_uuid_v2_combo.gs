import std/idl_emitter
import std/uuid

// Pillar 5 Zero-MD: IDL target mask allowlist + RFC 4122/9562 UUID guard.
fn solve(full_mask:int, ver:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_uuid_version_valid(ver) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (full_mask + std_uuid_str_len() + ver) : -1;
