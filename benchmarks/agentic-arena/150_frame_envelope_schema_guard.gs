import std/frame_envelope_schema

// Zero-MD Pillar 5: GSE4 frame envelope schema bounds + forbidden cap bit guard.
fn solve(req_len:int, auth_len:int) -> int =
  let pos = fschema_wire_bytes(req_len, auth_len) in
  let neg = fschema_wire_bytes(req_len, 2) in
  let cap_neg = fschema_cap_mask_ok(32) in
  (pos > 0 && neg == -1 && cap_neg == 0) ? pos : -1;
