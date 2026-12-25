import std/hdr_status
import std/bindgen_emit_ipc
import std/semver

// Arena v2 expansion (817_hdr_bemit_ipc_semver_errs_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_semver_err_leading_zero() == a && std_semver_err_overflow() == b in
  let neg = std_semver_err_ok() == gs_hdr_ok() && std_semver_err_format() == 1 && gs_hdr_err1() == -1 in
  (pos && neg) ? (a + b + 6) : -1;
