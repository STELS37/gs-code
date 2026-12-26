import std/grpc_length_prefix
import std/binary

// Arena v2 expansion (862_grpc_hdr_binary_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = grpc_hdr_len() == 5 && std_binary_blocks(b) == 2 && std_binary_blocks(0) == 0 && std_binary_header_bytes() == 120 in
  ok ? (grpc_hdr_len() + a + std_binary_blocks(b) + std_binary_tag_bytes()) : -1;
