// std/netlink_hdr.gs — Linux Netlink nlmsghdr (16-Byte) Framing Contract (Pure-GS)
// Validates nlmsg_len>=16, 4-byte aligned, fits avail bytes, and NLM_F_* flags bounded to u16.

fn nl_hdr_len() -> int = 16;
fn nl_max_msg() -> int = 65536;
fn nl_ok() -> int = 0;
fn nl_err_len() -> int = -1;
fn nl_err_align() -> int = -2;
fn nl_err_trunc() -> int = -3;
fn nl_err_flags() -> int = -4;

fn nl_align4(n: int) -> int = (n + 3) & -4;

fn nl_validate_hdr(nlmsg_len: int, nlmsg_flags: int, avail: int) -> int =
  nlmsg_flags < 0 || nlmsg_flags > 65535 ? nl_err_flags() :
  (nlmsg_len < nl_hdr_len() || nlmsg_len > nl_max_msg() ? nl_err_len() :
  ((nlmsg_len & 3) != 0 ? nl_err_align() :
  (avail < nlmsg_len ? nl_err_trunc() : nl_ok())));
