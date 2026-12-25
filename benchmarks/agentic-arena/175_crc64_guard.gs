import std/crc64

// CRC-64 width + message length positive/negative boundary guard.
fn solve(width:int, msg_len:int) -> int =
  let pos = std_crc64_width_bits() == width && std_crc64_len_ok(msg_len) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (width + msg_len) : -1;
