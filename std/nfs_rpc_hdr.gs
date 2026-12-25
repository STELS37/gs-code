// std/nfs_rpc_hdr.gs — RFC 5531 ONC-RPC Record Header Contract (Pure-GS)
// Validates msg_type in {0=CALL,1=REPLY}, rpc_ver==2 (for CALL), avail >= 24 (CALL) or 16 (REPLY).

import std/hdr_status
fn nfs_rpc_validate(msg_type: int, rpc_ver: int, avail: int) -> int =
  (msg_type != 0 && msg_type != 1) ? gs_hdr_err1() :
  ((msg_type == 0 && rpc_ver != 2) ? gs_hdr_err2() :
  (avail < (msg_type == 0 ? 24 : 16) ? gs_hdr_err3() : gs_hdr_ok()));
