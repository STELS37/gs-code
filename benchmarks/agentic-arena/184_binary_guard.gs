import std/binary

// Binary block/tag/header geometry invariant + bounds check.
fn solve(blk:int, tag:int) -> int =
  let pos = std_binary_block_bytes() == blk && std_binary_tag_bytes() == tag in
  let neg = std_binary_blocks(blk) == 1 in
  (pos && neg) ? (std_binary_header_bytes() + tag) : -1;
