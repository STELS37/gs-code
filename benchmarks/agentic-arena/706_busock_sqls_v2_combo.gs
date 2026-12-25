import std/bindgen_unix_sock
import std/sqlite_ro_schema

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + SQLite3 sqlite_schema row.
fn solve(path_len:int, ncols:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = busock_flags_safe(0) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (path_len + busock_max_path_len() + ncols + 2) : -1;
