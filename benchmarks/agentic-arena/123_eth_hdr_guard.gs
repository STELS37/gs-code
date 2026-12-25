import std/eth_hdr

// IEEE 802.3 Ethernet II header positive + fail-closed gap-EtherType guard.
fn solve(ethertype:int, frame_len:int) -> int =
  let pos = eth_validate_hdr(ethertype, frame_len, false) in
  let neg = eth_validate_hdr(1505, frame_len, false) in
  (pos == 0 && neg == -2) ? (eth_hdr_len() + frame_len) : -1;
