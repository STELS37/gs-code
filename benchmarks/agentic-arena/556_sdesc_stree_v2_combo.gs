import std/service_descriptor
import std/storage-tree

// Pillar 5 Zero-MD: GSD4 service descriptor + AVL arena word geometry.
fn solve(max_bytes:int, nodes:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_avl_node_words() == 6 in
  pos ? (max_bytes + std_avl_arena_words(nodes)) : -1;
