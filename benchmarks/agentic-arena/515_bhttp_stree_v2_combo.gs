import std/bindgen_http_json
import std/storage-tree

// Pillar 5 ABI v2: HTTP/JSON binding contract + AVL arena word geometry.
fn solve(req_len:int, nodes:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_avl_node_words() == 6 in
  let neg = bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + std_avl_arena_words(nodes)) : -1;
