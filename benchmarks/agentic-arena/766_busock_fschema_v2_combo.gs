import std/bindgen_unix_sock
import std/frame_envelope_schema

// Pillar 5 ABI v2 (766_busock_fschema_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && fschema_resp_cap() == a && fschema_hdr_cap() == b && fschema_region_count() == 4 in
  let neg = busock_path_len_ok(-1) == 0 && fschema_req_cap() != 16 in
  (pos && neg) ? (a + b + fschema_req_cap() + fschema_auth_cap()) : -1;
