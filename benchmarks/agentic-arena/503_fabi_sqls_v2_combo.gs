import std/frame-abi
import std/sqlite_ro_schema

// Pillar 5 ABI v2: Frame ABI v1 header + SQLite3 sqlite_schema 5-column row.
fn solve(hdr_words:int, ncols:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = fabi_err_bad_magic() == 1 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (hdr_words * 10 + 1 + ncols + 2) : -1;
