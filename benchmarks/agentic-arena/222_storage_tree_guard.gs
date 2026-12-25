import std/storage-tree

// AVL storage arena sizing invariant (reserved + nodes * node_words).
fn solve(nodes:int, rsv:int) -> int =
  (std_avl_reserved_words() == rsv && std_avl_node_words() == 6) ? std_avl_arena_words(nodes) : -1;
