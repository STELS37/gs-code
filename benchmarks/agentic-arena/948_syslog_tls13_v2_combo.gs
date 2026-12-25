import std/syslog_pri
import std/tls13

// Arena v2 expansion (948_syslog_tls13_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  slg_encode_pri(a, b) + std_tls13_legacy_version() + a + b;
