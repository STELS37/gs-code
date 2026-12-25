import std/math

// Linux Netlink NLMSG_ALIGN(payload_len) + nlmsghdr size (4-byte alignment).
fn solve(payload_len:int, hdr_bytes:int) -> int =
  let aligned = ((std_max(0, payload_len) + 3) / 4) * 4 in
  aligned + std_max(0, hdr_bytes);
