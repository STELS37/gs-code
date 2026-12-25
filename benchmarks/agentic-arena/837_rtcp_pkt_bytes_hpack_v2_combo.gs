import std/rtcp_hdr
import std/http2_hpack_static

// Arena v2 expansion (837_rtcp_pkt_bytes_hpack_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = rtcp_pkt_bytes(3) == a && hpack_entry_size(4, 4, 4096) == b in
  let neg = rtcp_validate(128, 205, 3, 16) == -2 && hpack_entry_size(-1, 4, 4096) == -2 in
  (pos && neg) ? (a + b + 6) : -1;
