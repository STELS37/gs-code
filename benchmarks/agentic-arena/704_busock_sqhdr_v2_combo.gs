import std/bindgen_unix_sock
import std/sqlite_ro_header

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + SQLite3 read-only header.
fn solve(path_len:int, page_size:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = busock_flags_safe(0) == 0 && sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + page_size + sqhdr_size_bytes()) : -1;
