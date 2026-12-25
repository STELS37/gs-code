import std/ikev2_hdr

// RFC 7296 IKEv2 28-byte header positive + fail-closed version guard.
fn solve(msg_len:int, avail:int) -> int =
  let pos = ikev2_validate(32, 34, msg_len, avail) in
  let neg = ikev2_validate(16, 34, msg_len, avail) in
  (pos == 0 && neg == -1) ? msg_len : -1;
