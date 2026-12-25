import std/bindgen_unix_sock
import std/frame_envelope_schema

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + GSE4 wire envelope budget.
fn solve(path_len:int, payload:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = busock_flags_safe(0) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + fschema_wire_bytes(payload, 8)) : -1;
