import std/socks5_handshake
import std/url_query

// Arena v2 milestone (988_socks5_urlq_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  socks5_validate_greeting(a, 1, b) + urlq_max_len() + a + b;
