import std/math

// RFC 792 ICMP checksum 16-bit word count: ceil((8 + payload) / 2) + offset.
fn solve(payload_len:int, offset:int) -> int =
  let total = 8 + std_max(0, payload_len) in
  (total + 1) / 2 + std_max(0, offset);
