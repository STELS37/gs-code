import std/nfs_rpc_hdr

// RFC 5531 ONC-RPC record header positive + fail-closed RPC version guard.
fn solve(msg_type:int, avail:int) -> int =
  let pos = nfs_rpc_validate(msg_type, 2, avail) in
  let neg = nfs_rpc_validate(msg_type, 1, avail) in
  (pos == 0 && neg == -2) ? (msg_type == 0 ? 24 : 16) : -1;
