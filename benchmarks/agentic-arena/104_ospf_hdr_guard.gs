import std/ospf_hdr

// RFC 2328 OSPFv2 24-byte header positive + fail-closed msg-type guard.
fn solve(msg_type:int, pkt_len:int) -> int =
  let pos = ospf_validate(2, msg_type, pkt_len, 0, pkt_len) in
  let neg = ospf_validate(2, 9, pkt_len, 0, pkt_len) in
  (pos == 0 && neg == -2) ? (ospf_hdr_len() + pkt_len) : -1;
