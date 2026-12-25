import std/tcp_hdr

// RFC 9293 TCP header positive + fail-closed illegal SYN+FIN guard.
fn solve(data_off:int, avail:int) -> int =
  let pos = tcp_validate_hdr(5000, 443, data_off, 2, avail) in
  let neg = tcp_validate_hdr(5000, 443, data_off, 3, avail) in
  (pos == 0 && neg == -3) ? (data_off * 4 + avail) : -1;
