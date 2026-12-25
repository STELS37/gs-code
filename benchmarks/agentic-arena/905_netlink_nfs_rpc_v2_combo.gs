import std/netlink_hdr
import std/nfs_rpc_hdr

// Arena v2 expansion (905_netlink_nfs_rpc_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  nl_align4(17) + nl_validate_hdr(a, 1, 64) + nfs_rpc_validate(0, 2, b) + a + b;
