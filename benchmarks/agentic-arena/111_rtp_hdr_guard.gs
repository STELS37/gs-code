import std/rtp_hdr

// RFC 3550 RTP 12-byte fixed header positive + fail-closed payload-type guard.
fn solve(b0:int, pt:int) -> int =
  let pos = rtp_validate(b0, pt, 64) in
  let neg = rtp_validate(b0, 128, 64) in
  (pos == 0 && neg == -2) ? (rtp_hdr_len(b0) + pt) : -1;
