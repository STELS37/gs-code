import std/storage-ownership
import std/storage-tree

// Cross-module: Storage ownership refcount release + AVL arena word geometry.
fn solve(refc:int, nodes:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && std_avl_node_words() == 6 in
  let neg = std_owner_can_release(0) == 0 in
  (pos && neg) ? (refc + std_avl_arena_words(nodes)) : -1;
