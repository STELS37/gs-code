import std/hdr_status
import std/sqlite_ro_header
import std/sqlite_ro_btree
// std/sqlite_ro_schema.gs — SQLite3 Read-Only sqlite_schema (5-column) Row Contract (Pure-GS)
// Validates schema record column count==5, type code (table/index/view/trigger), and rootpage bounds.


fn sqls_validate_entry(ncols: int, type_code: int, name_len: int, rootpage: int, max_pages: int) -> int =
  ncols != 5 ? gs_hdr_err1() :
  (type_code < 1 || type_code > 4 ? gs_hdr_err2() :
  (name_len <= 0 || name_len > 1024 ? gs_hdr_err4() :
  ((type_code == 1 || type_code == 2) && (rootpage < 1 || rootpage > max_pages) ? gs_hdr_err3() :
  ((type_code == 3 || type_code == 4) && rootpage != 0 ? gs_hdr_err3() : gs_hdr_ok()))));
