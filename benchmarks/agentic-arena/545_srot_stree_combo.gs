import std/storage-rotate
import std/storage-tree

// Storage: ring rotation wraparound invariant + AVL arena word geometry.
fn solve(cur:int, nodes:int) -> int =
  let pos = std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 && std_avl_node_words() == 6 in
  let neg = std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (std_srot_header_bytes() + std_avl_arena_words(nodes)) : -1;
