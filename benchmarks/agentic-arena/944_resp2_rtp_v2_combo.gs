import std/redis_resp2
import std/rtp_hdr

// Arena v2 expansion (944_resp2_rtp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (resp2_max_bulk() >> 20) + rtp_hdr_len(a) + a + b;
