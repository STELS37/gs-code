import std/gpt_hdr_check
import std/ext4_superblock

// Arena v2 expansion (824_gpt_hdr_ext4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gpt_hdr_validate(541673029, 1414676816, 65536, 92, a, a) == 0 && ext4_block_size(2) == b in
  let neg = gpt_hdr_validate(541673029, 1414676816, 65536, 91, 512, 512) == -5 && ext4_block_size(7) == -1 in
  (pos && neg) ? (a + b + 6) : -1;
