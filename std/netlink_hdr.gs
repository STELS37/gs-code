// std/netlink_hdr.gs — Linux Netlink nlmsghdr (16-Byte) Framing Contract (Pure-GS)
// Validates nlmsg_len>=16, 4-byte aligned, fits avail bytes, and NLM_F_* flags bounded to u16.

import std/hdr_status
fn nl_hdr_len() -> int = 16;
fn nl_max_msg() -> int = 65536;

fn nl_align4(n: int) -> int = (n + 3) & -4;

fn nl_validate_hdr(nlmsg_len: int, nlmsg_flags: int, avail: int) -> int =
  nlmsg_flags < 0 || nlmsg_flags > 65535 ? gs_hdr_err4() :
  (nlmsg_len < nl_hdr_len() || nlmsg_len > nl_max_msg() ? gs_hdr_err1() :
  ((nlmsg_len & 3) != 0 ? gs_hdr_err2() :
  (avail < nlmsg_len ? gs_hdr_err3() : gs_hdr_ok())));
