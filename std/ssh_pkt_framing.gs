// std/ssh_pkt_framing.gs — RFC 4253 SSH Binary Packet Protocol Framing Contract (Pure-GS)
// Validates packet_length in [12..35000], padding_length in [4..255], and block-size alignment.

import std/hdr_status
fn ssh_min_pkt() -> int = 12;
fn ssh_max_pkt() -> int = 35000;

fn ssh_validate_packet(pkt_len: int, pad_len: int, block_size: int) -> int =
  pkt_len < ssh_min_pkt() || pkt_len > ssh_max_pkt() ? gs_hdr_err1() :
  (pad_len < 4 || pad_len > 255 || pad_len >= pkt_len ? gs_hdr_err2() :
  (block_size != 8 && block_size != 16 ? gs_hdr_err3() :
  (((4 + pkt_len) % block_size) != 0 ? gs_hdr_err3() : gs_hdr_ok())));
