import std/ipv4_hdr

// RFC 791 IPv4 header positive + fail-closed wrong-version guard.
fn solve(ver_ihl:int, total_len:int) -> int =
  let pos = ip4_validate_hdr(ver_ihl, total_len, total_len) in
  let neg = ip4_validate_hdr(96, total_len, total_len) in
  (pos == 0 && neg == -1) ? (ip4_hdr_bytes(ver_ihl) + total_len) : -1;
