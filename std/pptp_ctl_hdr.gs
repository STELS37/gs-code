// std/pptp_ctl_hdr.gs — RFC 2637 PPTP 12-Byte Control Header Contract (Pure-GS)
// Validates msg_type==1 (control), magic_cookie==0x1A2B3C4D (439041101),
// ctl_type in 1..15, and length >= 12 (<= avail).

fn pptp_magic() -> int = 439041101;
fn pptp_min_len() -> int = 12;
fn pptp_ok() -> int = 0;
fn pptp_err_len() -> int = -1;
fn pptp_err_type() -> int = -2;
fn pptp_err_magic() -> int = -3;
fn pptp_err_ctl() -> int = -4;

fn pptp_validate(pkt_len: int, msg_type: int, magic: int, ctl_type: int, avail: int) -> int =
  (pkt_len < pptp_min_len() || pkt_len > avail) ? pptp_err_len() :
  (msg_type != 1 ? pptp_err_type() :
  (magic != pptp_magic() ? pptp_err_magic() :
  ((ctl_type < 1 || ctl_type > 15) ? pptp_err_ctl() : pptp_ok())));
