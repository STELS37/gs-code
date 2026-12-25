import std/stun_hdr

// RFC 5389/8489 STUN 20-byte header positive + fail-closed magic-cookie guard.
fn solve(msg_len:int, avail:int) -> int =
  let pos = stun_validate(1, msg_len, stun_magic_cookie(), avail) in
  let neg = stun_validate(1, msg_len, 0, avail) in
  (pos == 0 && neg == -2) ? (stun_hdr_len() + msg_len) : -1;
