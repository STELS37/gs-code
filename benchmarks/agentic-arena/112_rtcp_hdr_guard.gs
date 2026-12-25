import std/rtcp_hdr

// RFC 3550 RTCP common header positive + fail-closed payload-type guard.
fn solve(pt:int, len_words:int) -> int =
  let pos = rtcp_validate(128, pt, len_words, 64) in
  let neg = rtcp_validate(128, 199, len_words, 64) in
  (pos == 0 && neg == -2) ? (rtcp_pkt_bytes(len_words) + pt) : -1;
