import std/bindgen_unix_sock
import std/sha512

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + SHA-512 block geometry.
fn solve(path_len:int, blk:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_sha512_block_len() == blk in
  let neg = busock_flags_safe(0) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (path_len + busock_max_path_len() + blk + std_sha512_digest_len()) : -1;
