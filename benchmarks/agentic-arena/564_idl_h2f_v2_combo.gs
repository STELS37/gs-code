import std/idl_emitter
import std/http2_frame

// Pillar 5 Zero-MD: IDL target mask allowlist + HTTP/2 9-byte frame header.
fn solve(full_mask:int, h2_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = idl_target_mask_ok(0) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (full_mask + h2_len + h2f_header_len()) : -1;
