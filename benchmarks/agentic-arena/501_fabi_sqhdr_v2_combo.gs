import std/frame-abi
import std/sqlite_ro_header

// Pillar 5 ABI v2: Frame ABI v1 header + SQLite3 read-only header guard.
fn solve(hdr_words:int, page_size:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = fabi_err_bad_magic() == 1 && sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + page_size + sqhdr_size_bytes()) : -1;
