// std/http2_hpack_static.gs — RFC 7541 HPACK Static Table Index & Prefix Contract (Pure-GS)
// Validates 1..61 static indices, Huffman/literal bounds, and dynamic-table max size guard.

import std/hdr_status
fn hpack_static_count() -> int = 61;
fn hpack_default_table_max() -> int = 4096;
fn hpack_entry_overhead() -> int = 32;

fn hpack_validate_static_index(idx: int) -> int =
  idx < 1 || idx > hpack_static_count() ? gs_hdr_err1() : gs_hdr_ok();

fn hpack_entry_size(name_len: int, val_len: int, table_max: int) -> int =
  name_len < 0 || val_len < 0 ? gs_hdr_err2() :
  (table_max < 0 || table_max > 65536 ? gs_hdr_err3() :
   name_len + val_len + hpack_entry_overhead());

fn hpack_fits_table(name_len: int, val_len: int, table_max: int) -> bool =
  name_len >= 0 && val_len >= 0 && table_max >= 0 &&
  (name_len + val_len + hpack_entry_overhead()) <= table_max;

fn hpack_static_method_index(is_post: bool) -> int = is_post ? 3 : 2;
