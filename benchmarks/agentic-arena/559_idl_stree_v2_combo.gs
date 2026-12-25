import std/idl_emitter
import std/storage-tree

// Pillar 5 Zero-MD: IDL target mask allowlist + AVL arena word geometry.
fn solve(full_mask:int, nodes:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_avl_node_words() == 6 in
  let neg = idl_target_mask_ok(0) == 0 in
  (pos && neg) ? (full_mask + std_avl_arena_words(nodes)) : -1;
