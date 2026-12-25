import std/sqlite-ro
// std/sqlite_ro_header.gs — SQLite3 100-byte Read-Only Header Validator Contract (Pure-GS)
// Validates magic "SQLite format 3\0", page size (512..65536 pow2), format 1|2, encoding 1|2|3.

fn sqhdr_size_bytes() -> int = 100;
fn sqhdr_ok() -> int = 0;
fn sqhdr_err_magic() -> int = -1;
fn sqhdr_err_page_size() -> int = -2;
fn sqhdr_err_format() -> int = -3;
fn sqhdr_err_encoding() -> int = -4;

fn sqhdr_page_size_ok(ps: int) -> int =
  ps == 512 || ps == 1024 || ps == 2048 || ps == 4096 ||
  ps == 8192 || ps == 16384 || ps == 32768 || ps == 65536 ? 1 : 0;

fn sqhdr_format_ok(wf: int, rf: int) -> int =
  (wf == 1 || wf == 2) && (rf == 1 || rf == 2) ? 1 : 0;

fn sqhdr_encoding_ok(enc: int) -> int =
  enc == 1 || enc == 2 || enc == 3 ? 1 : 0;
