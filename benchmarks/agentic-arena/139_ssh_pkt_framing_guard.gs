import std/ssh_pkt_framing

// RFC 4253 SSH binary packet positive + fail-closed block-alignment guard.
fn solve(pkt_len:int, pad_len:int) -> int =
  let pos = ssh_validate_packet(pkt_len, pad_len, 8) in
  let neg = ssh_validate_packet(pkt_len, pad_len, 16) in
  (pos == 0 && neg == -3) ? (pkt_len + pad_len) : -1;
