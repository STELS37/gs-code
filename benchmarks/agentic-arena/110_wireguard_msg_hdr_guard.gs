import std/wireguard_msg_hdr

// WireGuard handshake/transport header positive + fail-closed reserved-zero guard.
fn solve(msg_type:int, avail:int) -> int =
  let pos = wg_validate(msg_type, 1, avail) in
  let neg = wg_validate(msg_type, 0, avail) in
  (pos == 0 && neg == -2) ? (wg_min_len(msg_type) + msg_type) : -1;
