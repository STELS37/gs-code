import std/binary
import std/base64-url

// Arena v2 expansion (866_binary_phys_b64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_binary_blocks(a) == 1 && std_binary_physical_bytes(0) == 120 && std_b64_encoded_len(b, 0) == 24 in
  ok ? (std_binary_physical_bytes(a) + std_b64_encoded_len(b, 0)) : -1;
