import std/storage-tree
import std/wal_frame

// Storage: AVL arena word geometry + WAL1 monotonic seq/CRC witness.
fn solve(nodes:int, seq:int) -> int =
  let pos = std_avl_node_words() == 6 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (std_avl_arena_words(nodes) + seq + 256) : -1;
