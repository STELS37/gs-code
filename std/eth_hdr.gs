// std/eth_hdr.gs — IEEE 802.3 Ethernet II (14-Byte) Frame Header Contract (Pure-GS)
// Validates min frame>=14, EtherType>=0x0600 (1536) or 802.3 length<=1500, rejects gap 1501..1535.

import std/hdr_status
fn eth_hdr_len() -> int = 14;

fn eth_validate_hdr(ethertype: int, frame_len: int, src_is_mcast: bool) -> int =
  frame_len < eth_hdr_len() ? gs_hdr_err1() :
  (src_is_mcast ? gs_hdr_err3() :
  (ethertype < 0 || ethertype > 65535 || (ethertype > 1500 && ethertype < 1536) ? gs_hdr_err2() : gs_hdr_ok()));
