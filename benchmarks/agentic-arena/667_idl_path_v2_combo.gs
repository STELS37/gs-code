import std/idl_emitter
import std/path

// Pillar 5 Zero-MD: IDL target mask allowlist + path separator/crossing guard.
fn solve(full_mask:int, sep:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (full_mask + sep + 1) : -1;
