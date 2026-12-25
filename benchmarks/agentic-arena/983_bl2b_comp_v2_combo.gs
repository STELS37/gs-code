import std/blake2b
import std/compression

// Arena v2 milestone (983_bl2b_comp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  blake2b_block_bytes() + std_compression_workspace_words() + a + b;
