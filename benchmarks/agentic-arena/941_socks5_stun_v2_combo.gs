import std/socks5_handshake
import std/stun_hdr

// Arena v2 expansion (941_socks5_stun_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  socks5_validate_greeting(a, 1, b) + stun_hdr_len() + a + b;
