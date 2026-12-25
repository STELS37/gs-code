import std/row-page
import std/ordered-page
import std/storage-rotate
import std/storage-tree

// Arena v2 expansion (849_storage_row_ord_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_row_page_count(a) + std_ordered_page_index(b, 0, 8) + std_srot_next_segment(b, 10) + std_avl_arena_words(b);
