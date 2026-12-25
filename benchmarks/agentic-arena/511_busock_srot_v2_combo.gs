import std/bindgen_unix_sock
import std/storage-rotate

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + ring rotation wraparound.
fn solve(path_len:int, cur:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = busock_flags_safe(0) == 0 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + std_srot_header_bytes()) : -1;
