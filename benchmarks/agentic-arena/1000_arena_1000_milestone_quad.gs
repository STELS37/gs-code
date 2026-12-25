import std/diff
import std/aes-gcm
import std/blake2b
import std/sha256-protocol

// Arena v2 milestone (1000_arena_1000_milestone_quad): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_diff_max_lines() + std_gcm_header_words() + blake2b_block_bytes() + std_sha256p_region_words() + a + b;
