// std/wireguard_msg_hdr.gs — WireGuard Transport/Handshake Header & Replay Contract (Pure-GS)
// Type 1 (init==148B), Type 2 (resp==92B), Type 3 (cookie==64B), Type 4 (data>=32B, 16B-aligned payload).

fn wg_ok() -> int = 0;
fn wg_err_type() -> int = -1;
fn wg_err_reserved() -> int = -2;
fn wg_err_len() -> int = -3;
fn wg_err_replay() -> int = -4;

fn wg_validate_header(msg_type: int, reserved: int, pkt_len: int) -> int =
  reserved != 0 ? wg_err_reserved() :
  (msg_type == 1 ? (pkt_len == 148 ? wg_ok() : wg_err_len()) :
  (msg_type == 2 ? (pkt_len == 92 ? wg_ok() : wg_err_len()) :
  (msg_type == 3 ? (pkt_len == 64 ? wg_ok() : wg_err_len()) :
  (msg_type == 4 ? (pkt_len >= 32 && ((pkt_len - 32) % 16) == 0 ? wg_ok() : wg_err_len()) : wg_err_type()))));

fn wg_check_replay_window(counter: int, max_seen: int, window_size: int) -> int =
  counter < 0 ? wg_err_replay() :
  (counter > max_seen ? wg_ok() :
  (max_seen - counter >= window_size ? wg_err_replay() : wg_ok()));
