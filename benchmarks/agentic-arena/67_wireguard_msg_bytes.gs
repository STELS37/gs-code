import std/math

// WireGuard transport data message bytes: hdr(16) + tag(16) + 16B-padded payload + opt pad.
fn solve(payload_len:int, opt_bytes:int) -> int =
  let padded = ((std_max(0, payload_len) + 15) / 16) * 16 in
  16 + 16 + padded + std_max(0, opt_bytes);
