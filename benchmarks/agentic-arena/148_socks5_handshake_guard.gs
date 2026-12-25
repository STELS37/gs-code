import std/socks5_handshake

// RFC 1928 SOCKS5 greeting+request positive + fail-closed non-zero RSV guard.
fn solve(cmd:int, addr_len:int) -> int =
  let pg = socks5_validate_greeting(5, 2, 4) in
  let pr = socks5_validate_request(5, cmd, 0, 1, addr_len) in
  let neg = socks5_validate_request(5, cmd, 1, 1, addr_len) in
  (pg == 0 && pr == 0 && neg == -3) ? (cmd + addr_len) : -1;
