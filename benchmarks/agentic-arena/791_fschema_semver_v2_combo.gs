import std/frame_envelope_schema
import std/semver

// Pillar 5 ABI v2 (791_fschema_semver_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_resp_cap() == a && std_semver_cmp_core(b, 0, 0, 1, 9, 9) == 1 && std_semver_err_ok() == 0 in
  let neg = std_semver_cmp_core(1, 0, 0, 2, 0, 0) != 1 && std_semver_err_format() != 0 in
  (pos && neg) ? (a + b + fschema_region_count() + std_semver_err_overflow()) : -1;
