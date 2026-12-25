import std/ordered-page
import std/storage-tree

// Storage: ordered-page strided index + AVL arena sizing invariant.
fn solve(i:int, nodes:int) -> int =
  let pos = std_ordered_page_default_stride() == 1 && std_avl_node_words() == 6 in
  pos ? (std_ordered_page_index(i, 10, 2) + std_avl_arena_words(nodes)) : -1;
