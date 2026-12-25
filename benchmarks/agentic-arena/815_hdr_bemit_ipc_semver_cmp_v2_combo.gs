import std/hdr_status
import std/bindgen_emit_ipc
import std/semver

// Arena v2 expansion (815_hdr_bemit_ipc_semver_cmp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && gs_hdr_ok() == 0 && std_semver_cmp_core(a, 0, 0, b, 9, 9) == 1 in
  let neg = std_semver_cmp_core(1, 0, 0, 1, 0, 0) == 0 && std_semver_cmp_core(1, 0, 0, 2, 0, 0) == -1 in
  (pos && neg) ? (a + b + 6) : -1;
