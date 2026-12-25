import std/frame-abi
import std/frame_envelope_schema

// Cross-module: Frame ABI v1 header words + GSE4 wire envelope byte budget.
fn solve(hdr_words:int, payload:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && fabi_ok() == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = fabi_err_bad_magic() == 1 && fabi_err_bad_version() == 2 in
  (pos && neg) ? (hdr_words * 10 + fabi_version() + fschema_wire_bytes(payload, 8)) : -1;
