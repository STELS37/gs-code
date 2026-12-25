import std/bindgen_emit_ipc
import std/semver

// Arena v2 expansion (810_bemit_ipc_ident_char_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_semver_is_ident_char(a) == b in
  let neg = std_semver_is_ident_char(32) == 0 && std_semver_is_ident_char(47) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
