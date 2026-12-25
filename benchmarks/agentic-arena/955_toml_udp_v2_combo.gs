import std/toml_key_scan
import std/udp_hdr

// Arena v2 expansion (955_toml_udp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  tomlk_validate_key(a, 2, true) + udp_validate_hdr(1234, a, b, 64) + a + b;
