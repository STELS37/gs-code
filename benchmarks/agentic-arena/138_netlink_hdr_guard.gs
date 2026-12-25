import std/netlink_hdr

// Linux Netlink nlmsghdr positive + fail-closed unaligned-length guard.
fn solve(nlmsg_len:int, avail:int) -> int =
  let pos = nl_validate_hdr(nlmsg_len, 1, avail) in
  let neg = nl_validate_hdr(34, 1, avail) in
  (pos == 0 && neg == -2) ? (nlmsg_len + avail) : -1;
