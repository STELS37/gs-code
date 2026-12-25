import std/frame-abi
import std/storage-tree

// Pillar 5 ABI v2: Frame ABI v1 header + AVL arena word geometry.
fn solve(hdr_words:int, nodes:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_avl_node_words() == 6 in
  let neg = fabi_err_bad_magic() == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_avl_arena_words(nodes)) : -1;
