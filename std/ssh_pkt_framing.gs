// std/ssh_pkt_framing.gs — RFC 4253 SSH Binary Packet Protocol Framing Contract (Pure-GS)
// Validates packet_length in [12..35000], padding_length in [4..255], and block-size alignment.

fn ssh_min_pkt() -> int = 12;
fn ssh_max_pkt() -> int = 35000;
fn ssh_ok() -> int = 0;
fn ssh_err_len() -> int = -1;
fn ssh_err_pad() -> int = -2;
fn ssh_err_align() -> int = -3;

fn ssh_validate_packet(pkt_len: int, pad_len: int, block_size: int) -> int =
  pkt_len < ssh_min_pkt() || pkt_len > ssh_max_pkt() ? ssh_err_len() :
  (pad_len < 4 || pad_len > 255 || pad_len >= pkt_len ? ssh_err_pad() :
  (block_size != 8 && block_size != 16 ? ssh_err_align() :
  (((4 + pkt_len) % block_size) != 0 ? ssh_err_align() : ssh_ok())));
