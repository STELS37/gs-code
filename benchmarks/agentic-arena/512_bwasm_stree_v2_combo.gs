import std/bindgen_wasm
import std/storage-tree

// Pillar 5 ABI v2: WASM linear memory alignment + AVL arena word geometry.
fn solve(mem_bytes:int, nodes:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_avl_node_words() == 6 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + std_avl_arena_words(nodes)) : -1;
