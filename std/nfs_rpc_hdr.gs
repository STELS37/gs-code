// std/nfs_rpc_hdr.gs — RFC 5531 ONC-RPC Record Header Contract (Pure-GS)
// Validates msg_type in {0=CALL,1=REPLY}, rpc_ver==2 (for CALL), avail >= 24 (CALL) or 16 (REPLY).

fn nfs_rpc_ok() -> int = 0;
fn nfs_rpc_err_type() -> int = -1;
fn nfs_rpc_err_ver() -> int = -2;
fn nfs_rpc_err_len() -> int = -3;

fn nfs_rpc_validate(msg_type: int, rpc_ver: int, avail: int) -> int =
  (msg_type != 0 && msg_type != 1) ? nfs_rpc_err_type() :
  ((msg_type == 0 && rpc_ver != 2) ? nfs_rpc_err_ver() :
  (avail < (msg_type == 0 ? 24 : 16) ? nfs_rpc_err_len() : nfs_rpc_ok()));
