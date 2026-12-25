import std/math

// RFC 4253 SSH binary packet framing: 8-byte aligned (len+padlen+payload+min_pad=4) + MAC.
fn solve(payload_len:int, mac_bytes:int) -> int =
  let framed = ((std_max(0, payload_len) + 16) / 8) * 8 in
  framed + std_max(0, mac_bytes);
