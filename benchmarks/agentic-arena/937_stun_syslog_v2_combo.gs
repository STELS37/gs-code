import std/stun_hdr
import std/syslog_pri

// Arena v2 expansion (937_stun_syslog_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  stun_hdr_len() + slg_encode_pri(a, b) + slg_facility(134) + slg_severity(134);
