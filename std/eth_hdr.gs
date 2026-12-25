// std/eth_hdr.gs — IEEE 802.3 Ethernet II (14-Byte) Frame Header Contract (Pure-GS)
// Validates min frame>=14, EtherType>=0x0600 (1536) or 802.3 length<=1500, rejects gap 1501..1535.

fn eth_hdr_len() -> int = 14;
fn eth_ok() -> int = 0;
fn eth_err_len() -> int = -1;
fn eth_err_type() -> int = -2;
fn eth_err_mcast() -> int = -3;

fn eth_validate_hdr(ethertype: int, frame_len: int, src_is_mcast: bool) -> int =
  frame_len < eth_hdr_len() ? eth_err_len() :
  (src_is_mcast ? eth_err_mcast() :
  (ethertype < 0 || ethertype > 65535 || (ethertype > 1500 && ethertype < 1536) ? eth_err_type() : eth_ok()));
