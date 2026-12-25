import std/hdr_status
import std/sqlite_ro_header
import std/sqlite_ro_btree
// std/sqlite_ro_schema.gs — SQLite3 Read-Only sqlite_schema (5-column) Row Contract (Pure-GS)
// Validates schema record column count==5, type code (table/index/view/trigger), and rootpage bounds.

fn sqls_col_count() -> int = 5;
fn sqls_type_table() -> int = 1;
fn sqls_type_index() -> int = 2;
fn sqls_type_view() -> int = 3;
fn sqls_type_trigger() -> int = 4;

fn sqls_validate_entry(ncols: int, type_code: int, name_len: int, rootpage: int, max_pages: int) -> int =
  ncols != sqls_col_count() ? gs_hdr_err1() :
  (type_code < sqls_type_table() || type_code > sqls_type_trigger() ? gs_hdr_err2() :
  (name_len <= 0 || name_len > 1024 ? gs_hdr_err4() :
  ((type_code == sqls_type_table() || type_code == sqls_type_index()) && (rootpage < 1 || rootpage > max_pages) ? gs_hdr_err3() :
  ((type_code == sqls_type_view() || type_code == sqls_type_trigger()) && rootpage != 0 ? gs_hdr_err3() : gs_hdr_ok()))));
