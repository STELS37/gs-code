import std/bindgen_emit_ipc
import std/uuid

// Pillar 5 ABI v2 (798_bemit_ipc_uuid_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_uuid_version_valid(a) == 1 && std_uuid_str_len() == b in
  let neg = std_uuid_version_valid(0) == 0 && std_uuid_str_len() != 32 in
  (pos && neg) ? (a + b + 12) : -1;
