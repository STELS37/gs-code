import std/sqlite_ro_header
import std/sqlite_ro_btree
// std/sqlite_ro_schema.gs — SQLite3 Read-Only sqlite_schema (5-column) Row Contract (Pure-GS)
// Validates schema record column count==5, type code (table/index/view/trigger), and rootpage bounds.

fn sqls_col_count() -> int = 5;
fn sqls_type_table() -> int = 1;
fn sqls_type_index() -> int = 2;
fn sqls_type_view() -> int = 3;
fn sqls_type_trigger() -> int = 4;

fn sqls_ok() -> int = 0;
fn sqls_err_cols() -> int = -1;
fn sqls_err_type() -> int = -2;
fn sqls_err_root() -> int = -3;
fn sqls_err_name() -> int = -4;

fn sqls_validate_entry(ncols: int, type_code: int, name_len: int, rootpage: int, max_pages: int) -> int =
  ncols != sqls_col_count() ? sqls_err_cols() :
  (type_code < sqls_type_table() || type_code > sqls_type_trigger() ? sqls_err_type() :
  (name_len <= 0 || name_len > 1024 ? sqls_err_name() :
  ((type_code == sqls_type_table() || type_code == sqls_type_index()) && (rootpage < 1 || rootpage > max_pages) ? sqls_err_root() :
  ((type_code == sqls_type_view() || type_code == sqls_type_trigger()) && rootpage != 0 ? sqls_err_root() : sqls_ok()))));
