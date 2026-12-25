import std/sctp_common_hdr
import std/ssh_pkt_framing

// Arena v2 expansion (946_sctp_com_ssh_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  sctp_hdr_len() + ssh_max_pkt() + a + b;
