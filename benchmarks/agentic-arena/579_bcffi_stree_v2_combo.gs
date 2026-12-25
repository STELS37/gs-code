import std/bindgen_c_ffi
import std/storage-tree

// Pillar 5 ABI v2: C FFI pointer alignment + AVL arena word geometry.
fn solve(addr:int, nodes:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_avl_node_words() == 6 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + 16 + std_avl_arena_words(nodes)) : -1;
