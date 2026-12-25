// std/pptp_ctl_hdr.gs — RFC 2637 PPTP 12-Byte Control Header Contract (Pure-GS)
// Validates msg_type==1 (control), magic_cookie==0x1A2B3C4D (439041101),
// ctl_type in 1..15, and length >= 12 (<= avail).

import std/hdr_status
fn pptp_magic() -> int = 439041101;
fn pptp_min_len() -> int = 12;

fn pptp_validate(pkt_len: int, msg_type: int, magic: int, ctl_type: int, avail: int) -> int =
  (pkt_len < pptp_min_len() || pkt_len > avail) ? gs_hdr_err1() :
  (msg_type != 1 ? gs_hdr_err2() :
  (magic != pptp_magic() ? gs_hdr_err3() :
  ((ctl_type < 1 || ctl_type > 15) ? gs_hdr_err4() : gs_hdr_ok())));
