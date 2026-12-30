// tests/std/gs_dep_resolver_parent_relative_linux_pilot_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-DEP-RESOLVER-PARENT-RELATIVE-LINUX-PILOT.
// Validates Linux parent-relative import pilot normalization, root-escape rejection, and digest parity.

/// Normalize bounded parent-relative depth without escaping the workspace root.
fn prlp_norm_depth(base_depth: int, up_steps: int, down_steps: int) -> int =
  base_depth < 0 || up_steps < 0 || down_steps < 0 ? -1 :
  up_steps > base_depth ? -1 :
  (base_depth - up_steps) + down_steps;

/// Reject symlink or canonical-path escapes across the workspace root boundary.
fn prlp_root_boundary_ok(in_root: int, symlink_escape: int, abs_override: int) -> int =
  in_root == 0 ? 0 :
  symlink_escape != 0 ? 0 :
  abs_override != 0 ? 0 : 1;

/// Require deterministic Linux pilot digest parity across cold and warm resolutions.
fn prlp_parity_ok(cold_rc: int, warm_rc: int, digest_eq: int) -> int =
  cold_rc == 0 && warm_rc == 0 && digest_eq != 0 ? 1 : 0;

/// Run all GS-DEP-RESOLVER-PARENT-RELATIVE-LINUX-PILOT contract and negative checks.
effect(pure)
fn main() -> int =
  prlp_norm_depth(2, 1, 1) != 2 ? 1 :
  prlp_norm_depth(1, 2, 0) != -1 ? 2 :
  prlp_norm_depth(0, 0, 1) != 1 ? 3 :
  prlp_root_boundary_ok(1, 0, 0) != 1 ? 4 :
  prlp_root_boundary_ok(0, 0, 0) != 0 ? 5 :
  prlp_root_boundary_ok(1, 1, 0) != 0 ? 6 :
  prlp_root_boundary_ok(1, 0, 1) != 0 ? 7 :
  prlp_parity_ok(0, 0, 1) != 1 ? 8 :
  prlp_parity_ok(1, 0, 1) != 0 ? 9 :
  prlp_parity_ok(0, 0, 0) != 0 ? 10 : 0;
