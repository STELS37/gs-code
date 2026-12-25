import std/storage-tree
import std/frame_envelope_schema

// Storage: AVL arena word geometry + GSE4 wire envelope budget.
fn solve(nodes:int, payload:int) -> int =
  let pos = std_avl_node_words() == 6 && fschema_cap_mask_ok(7) == 1 in
  let neg = fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (std_avl_arena_words(nodes) + fschema_wire_bytes(payload, 8)) : -1;
