import std/pptp_ctl_hdr

// RFC 2637 PPTP control header positive + fail-closed magic-cookie guard.
fn solve(ctl_type:int, pkt_len:int) -> int =
  let pos = pptp_validate(pkt_len, 1, pptp_magic(), ctl_type, pkt_len) in
  let neg = pptp_validate(pkt_len, 1, 0, ctl_type, pkt_len) in
  (pos == 0 && neg == -3) ? (pkt_len + ctl_type) : -1;
