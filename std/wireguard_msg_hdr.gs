// std/wireguard_msg_hdr.gs — WireGuard Transport/Handshake Header Contract (Pure-GS)
// Validates message type (1=Init 148B, 2=Resp 92B, 3=Cookie 64B, 4=Transport >=32B)
// and 3 reserved zero bytes (rsv_zero==1).

fn wg_ok() -> int = 0;
fn wg_err_type() -> int = -1;
fn wg_err_rsv() -> int = -2;
fn wg_err_len() -> int = -3;

fn wg_min_len(msg_type: int) -> int =
  msg_type == 1 ? 148 : (msg_type == 2 ? 92 : (msg_type == 3 ? 64 : (msg_type == 4 ? 32 : -1)));

fn wg_validate(msg_type: int, rsv_zero: int, avail: int) -> int =
  let need = wg_min_len(msg_type) in
  need < 0 ? wg_err_type() :
  (rsv_zero != 1 ? wg_err_rsv() :
  (avail < need ? wg_err_len() : wg_ok()));
