import std/sqlite_ro_header
// std/sqlite_ro_btree.gs — SQLite3 Read-Only B-Tree Page Header Validator (Pure-GS)
// Validates page type (0x02, 0x05, 0x0A, 0x0D), header size (8 vs 12), and cell-pointer bounds.

fn sqbt_ok() -> int = 0;
fn sqbt_err_type() -> int = -1;
fn sqbt_err_bounds() -> int = -2;
fn sqbt_err_content() -> int = -3;

fn sqbt_page_type_ok(pt: int) -> int =
  pt == 2 || pt == 5 || pt == 10 || pt == 13 ? 1 : 0;

fn sqbt_hdr_bytes(pt: int) -> int =
  pt == 2 || pt == 5 ? 12 : (pt == 10 || pt == 13 ? 8 : -1);

fn sqbt_layout_ok(pt: int, cell_count: int, cell_area_off: int, page_size: int) -> int =
  let hdr = sqbt_hdr_bytes(pt) in
  hdr < 0 ? sqbt_err_type() :
  (sqhdr_page_size_ok(page_size) == 0 ? sqbt_err_bounds() :
  (cell_count < 0 || cell_area_off > page_size ||
   hdr + cell_count * 2 > cell_area_off ? sqbt_err_content() : sqbt_ok()));
