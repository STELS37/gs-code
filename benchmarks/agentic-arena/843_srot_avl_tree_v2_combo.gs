import std/storage-rotate
import std/storage-tree

// Arena v2 expansion (843_srot_avl_tree_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let wrap = std_srot_next_segment(7, 8) == 0 && std_srot_next_segment(0, 0) == 0 in
  wrap ? (std_srot_next_segment(a, b) + std_avl_arena_words(b) + std_srot_min_segments() + std_srot_header_bytes()) : -1;
