import std/pptp_ctl_hdr
import std/tlv_ber

// Arena v2 milestone (986_pptp_tlv_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (pptp_magic() & 255) + ber_ok() + a + b;
