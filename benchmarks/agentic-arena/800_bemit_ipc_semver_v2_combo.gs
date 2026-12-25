import std/bindgen_emit_ipc
import std/semver

// Pillar 5 ABI v2 (800_bemit_ipc_semver_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_semver_cmp_core(a, 0, 0, 750, 0, 0) == b && std_semver_err_ok() == 0 in
  let neg = std_semver_cmp_core(750, 0, 0, 800, 0, 0) != 1 && std_semver_err_leading_zero() != 0 in
  (pos && neg) ? (a + b + std_semver_err_format() + std_semver_err_leading_zero() + std_semver_err_overflow()) : -1;
