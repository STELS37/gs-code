// std/wireguard_msg_hdr.gs — WireGuard Transport/Handshake Header Contract (Pure-GS)
// Validates message type (1=Init 148B, 2=Resp 92B, 3=Cookie 64B, 4=Transport >=32B)
// and 3 reserved zero bytes (rsv_zero==1).

import std/hdr_status
fn wg_min_len(msg_type: int) -> int =
  msg_type == 1 ? 148 : (msg_type == 2 ? 92 : (msg_type == 3 ? 64 : (msg_type == 4 ? 32 : -1)));

fn wg_validate(msg_type: int, rsv_zero: int, avail: int) -> int =
  let need = wg_min_len(msg_type) in
  need < 0 ? gs_hdr_err1() :
  (rsv_zero != 1 ? gs_hdr_err2() :
  (avail < need ? gs_hdr_err3() : gs_hdr_ok()));
