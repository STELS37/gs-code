import std/idl_emitter
import std/semver

// Pillar 5 Zero-MD: IDL target mask allowlist + SemVer 2.0.0 comparison.
fn solve(full_mask:int, maj1:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (full_mask + maj1 * 10 + 1) : -1;
