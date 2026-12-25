import std/udp_hdr

// RFC 768 UDP 8-byte header positive + fail-closed truncated-buffer guard.
fn solve(dst_port:int, udp_len:int) -> int =
  let pos = udp_validate_hdr(5000, dst_port, udp_len, udp_len) in
  let neg = udp_validate_hdr(5000, dst_port, udp_len, 4) in
  (pos == 0 && neg == -3) ? (dst_port + udp_len) : -1;
