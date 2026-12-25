import std/bindgen_unix_sock
import std/storage-tree

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + AVL arena word geometry.
fn solve(path_len:int, nodes:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_avl_node_words() == 6 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + std_avl_arena_words(nodes)) : -1;
