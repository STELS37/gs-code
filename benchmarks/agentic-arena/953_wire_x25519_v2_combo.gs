import std/wire
import std/x25519

// Arena v2 expansion (953_wire_x25519_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_wire_status_oom() + std_x25519_key_bytes() + a + b;
