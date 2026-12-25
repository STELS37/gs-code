import std/frame-abi
import std/frame_envelope_schema

// Pillar 5 ABI v2: Frame ABI v1 header + GSE4 wire envelope budget.
fn solve(hdr_words:int, payload:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = fabi_err_bad_magic() == 1 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + fschema_wire_bytes(payload, 8)) : -1;
