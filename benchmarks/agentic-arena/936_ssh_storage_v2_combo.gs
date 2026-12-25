import std/ssh_pkt_framing
import std/storage

// Arena v2 expansion (936_ssh_storage_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ssh_max_pkt() + std_storage_remaining(a, b) + std_storage_fits(16, 32, a) + a + b;
