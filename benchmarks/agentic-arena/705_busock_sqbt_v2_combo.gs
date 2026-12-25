import std/bindgen_unix_sock
import std/sqlite_ro_btree

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + SQLite3 B-tree header.
fn solve(path_len:int, pt:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = busock_flags_safe(0) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + sqbt_hdr_bytes(pt) + 4096) : -1;
