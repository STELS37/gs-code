import std/bindgen_unix_sock
import std/tar

// Pillar 5 ABI v2 (750-task milestone!): Unix socket O_NOFOLLOW + USTAR tar.
fn solve(path_len:int, tflag:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = busock_flags_safe(0) == 0 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + tflag + 512) : -1;
