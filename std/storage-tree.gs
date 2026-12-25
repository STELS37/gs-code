// Canonical GS Standard Library: std/storage-tree (ABI v1)
// Scalar contract facade matching src/selfhost/storage-tree.gs (no duplicated engine).
import std/storage

fn std_avl_reserved_words() -> int = 66;
fn std_avl_node_words() -> int = 6;

fn std_avl_arena_words(node_count:int) -> int =
  std_avl_reserved_words() + std_max(0, node_count) * std_avl_node_words();
