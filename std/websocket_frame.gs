import std/websocket
// std/websocket_frame.gs — RFC 6455 WebSocket Frame Header & Masking Contract (Pure-GS)
// Enforces RSV==0, valid opcode, control frame payload<=125 & FIN==1, client->server MUST mask.

fn wsf_ok() -> int = 0;
fn wsf_err_rsv() -> int = -1;
fn wsf_err_opcode() -> int = -2;
fn wsf_err_ctrl() -> int = -3;
fn wsf_err_mask() -> int = -4;
fn wsf_err_len() -> int = -5;

fn wsf_is_control(opcode: int) -> bool = opcode >= 8;
fn wsf_valid_opcode(opcode: int) -> bool =
  opcode == 0 || opcode == 1 || opcode == 2 || opcode == 8 || opcode == 9 || opcode == 10;

fn wsf_validate_header(fin: int, rsv: int, opcode: int, masked: int,
                       payload_len: int, from_client: bool, max_payload: int) -> int =
  rsv != 0 ? wsf_err_rsv() :
  (!wsf_valid_opcode(opcode) ? wsf_err_opcode() :
  (wsf_is_control(opcode) && (fin == 0 || payload_len > 125) ? wsf_err_ctrl() :
  (from_client && masked == 0 ? wsf_err_mask() :
  (!from_client && masked != 0 ? wsf_err_mask() :
  (payload_len < 0 || payload_len > max_payload ? wsf_err_len() : wsf_ok())))));

fn wsf_wire_header_len(payload_len: int, masked: int) -> int =
  payload_len < 0 ? wsf_err_len() :
  2 + (payload_len <= 125 ? 0 : (payload_len <= 65535 ? 2 : 8)) + (masked != 0 ? 4 : 0);
