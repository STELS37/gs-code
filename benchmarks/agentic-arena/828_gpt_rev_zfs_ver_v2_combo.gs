import std/gpt_hdr_check
import std/zfs_uber_hdr

// Arena v2 expansion (828_gpt_rev_zfs_ver_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gpt_hdr_validate(541673029, 1414676816, 65536, a, 4096, a) == 0 && zfs_uber_validate(12235020, 1, 9, b) == 0 in
  let neg = gpt_hdr_validate(541673029, 1414676816, 65535, 92, 4096, 92) == -4 && zfs_uber_validate(12235020, 1, 0, 128) == -4 in
  (pos && neg) ? (a + b + 6) : -1;
