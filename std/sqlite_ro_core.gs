// Consolidated pure-GS domain module: std/sqlite_ro_core.gs
// Members: std/sqlite-ro.gs, std/sqlite_ro_btree.gs, std/sqlite_ro_header.gs, std/sqlite_ro_schema.gs

// === begin std/sqlite-ro.gs ===
// Canonical GS Standard Library: std/sqlite-ro (ABI v1)
// Zero-libc read-only SQLite3 v3 header (100 bytes) & B-tree page validator.
// No libsqlite3, no Python, no shell sqlite3 binary required for format/health checks.
import "std/math.gs"
import "std/codec_varint.gs"

// "SQLite format 3\0" as 4 big-endian u32 words
/// [sqlite ro core] std sqlite magic0. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_magic0() -> int = 1397836905; // 0x53514c69 "SQLi"
/// [sqlite ro core] std sqlite magic1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_magic1() -> int = 1952784486; // 0x74652066 "te f"
/// [sqlite ro core] std sqlite magic2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_magic2() -> int = 1869770081; // 0x6f726d61 "orma"
/// [sqlite ro core] std sqlite magic3. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_magic3() -> int = 1948267264; // 0x74203300 "t 3\0"

/// [sqlite ro core] std sqlite magic ok. Params: (m0, m1, m2, m3). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_magic_ok(m0:int, m1:int, m2:int, m3:int) -> int =
  (m0 == std_sqlite_magic0() &&
   m1 == std_sqlite_magic1() &&
   m2 == std_sqlite_magic2() &&
   m3 == std_sqlite_magic3()) ? 1 : 0;

// SQLite page size: 1 means 65536; otherwise power of two in [512, 32768]
/// [sqlite ro core] std sqlite page size decode. Params: (raw_be16). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_page_size_decode(raw_be16:int) -> int =
  raw_be16 == 1 ? 65536 :
  ((raw_be16 >= 512 && raw_be16 <= 32768 && (raw_be16 & (raw_be16 - 1)) == 0) ? raw_be16 : 0);

/// [sqlite ro core] std sqlite format ver ok. Params: (write_ver, read_ver). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_format_ver_ok(write_ver:int, read_ver:int) -> int =
  ((write_ver == 1 || write_ver == 2) && (read_ver == 1 || read_ver == 2)) ? 1 : 0;

/// [sqlite ro core] std sqlite payload frac ok. Params: (max_emb, min_emb, leaf_emb). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_payload_frac_ok(max_emb:int, min_emb:int, leaf_emb:int) -> int =
  (max_emb == 64 && min_emb == 32 && leaf_emb == 32) ? 1 : 0;

/// [sqlite ro core] std sqlite text encoding ok. Params: (enc). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_text_encoding_ok(enc:int) -> int =
  (enc == 1 || enc == 2 || enc == 3) ? 1 : 0;

/// [sqlite ro core] std sqlite header valid. Params: (m0, m1, m2, m3, raw_ps, write_ver, read_ver, max_emb, min_emb, leaf_emb). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_header_valid(m0:int, m1:int, m2_m3:int, raw_ps_wv:int, rv_max_emb:int, min_leaf_emb:int) -> int =
  let m2 = ((m2_m3 & 4294967295) << 32) >> 32 in
  let m3 = m2_m3 >> 32 in
  let raw_ps = ((raw_ps_wv & 4294967295) << 32) >> 32 in
  let write_ver = raw_ps_wv >> 32 in
  let read_ver = ((rv_max_emb & 4294967295) << 32) >> 32 in
  let max_emb = rv_max_emb >> 32 in
  let min_emb = ((min_leaf_emb & 4294967295) << 32) >> 32 in
  let leaf_emb = min_leaf_emb >> 32 in
  std_sqlite_magic_ok(m0, m1, m2, m3) == 0 ? -1 :
  std_sqlite_page_size_decode(raw_ps) == 0 ? -2 :
  std_sqlite_format_ver_ok(write_ver, read_ver) == 0 ? -3 :
  std_sqlite_payload_frac_ok(max_emb, min_emb, leaf_emb) == 0 ? -4 : 1;

/// [sqlite ro core] std sqlite db pages ok. Params: (db_size_pages, file_bytes, page_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_db_pages_ok(db_size_pages:int, file_bytes:int, page_size:int) -> int =
  (db_size_pages > 0 && page_size >= 512 && file_bytes >= page_size &&
   db_size_pages * page_size <= file_bytes) ? 1 : 0;

// SQLite B-tree page types: 2=int_idx, 5=int_tbl, 10=leaf_idx, 13=leaf_tbl
/// [sqlite ro core] std sqlite btree page type valid. Params: (ptype). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_btree_page_type_valid(ptype:int) -> int =
  (ptype == 2 || ptype == 5 || ptype == 10 || ptype == 13) ? 1 : 0;

/// [sqlite ro core] std sqlite btree hdr bytes. Params: (ptype). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_btree_hdr_bytes(ptype:int) -> int =
  (ptype == 2 || ptype == 5) ? 12 : ((ptype == 10 || ptype == 13) ? 8 : 0);

/// [sqlite ro core] std sqlite change counter match. Params: (change_counter, version_valid_for). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_change_counter_match(change_counter:int, version_valid_for:int) -> int =
  change_counter == version_valid_for ? 1 : 0;

// om-mail-queue-status exit-2 policy predicate
/// [sqlite ro core] std sqlite queue alert code. Params: (expired_submitting). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_queue_alert_code(expired_submitting:int) -> int =
  std_max(0, expired_submitting) > 0 ? 2 : 0;

// --- B-tree table walk primitives (varint, serial types, cell pointers) ---

/// [sqlite ro core] std sqlite varint is cont. Params: (byte). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_varint_is_cont(byte:int) -> int =
  std_varint_is_cont(byte);

/// [sqlite ro core] std sqlite varint step. Params: (acc, byte). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_varint_step(acc:int, byte:int) -> int =
  (acc << 7) | (byte & 127);

/// [sqlite ro core] std sqlite varint step9. Params: (acc, byte). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_varint_step9(acc:int, byte:int) -> int =
  (acc << 8) | (byte & 255);

// SQLite3 record serial type byte length (spec §2.1 Record Format)
/// [sqlite ro core] std sqlite serial type bytes. Params: (st). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_serial_type_bytes(st:int) -> int =
  st == 0 ? 0 :
  st == 1 ? 1 :
  st == 2 ? 2 :
  st == 3 ? 3 :
  st == 4 ? 4 :
  st == 5 ? 6 :
  st == 6 ? 8 :
  st == 7 ? 8 :
  st == 8 ? 0 :
  st == 9 ? 0 :
  (st >= 12 && (st & 1) == 0) ? ((st - 12) / 2) :
  (st >= 13 && (st & 1) == 1) ? ((st - 13) / 2) : -1;

// Serial type kind: 0=NULL, 1=INT, 2=FLOAT, 3=CONST_ZERO, 4=CONST_ONE, 5=BLOB, 6=TEXT, -1=RESERVED
/// [sqlite ro core] std sqlite serial type kind. Params: (st). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_serial_type_kind(st:int) -> int =
  st == 0 ? 0 :
  (st >= 1 && st <= 6) ? 1 :
  st == 7 ? 2 :
  st == 8 ? 3 :
  st == 9 ? 4 :
  (st >= 12 && (st & 1) == 0) ? 5 :
  (st >= 13 && (st & 1) == 1) ? 6 : -1;

// Byte offset of the 2-byte big-endian cell pointer on a B-tree page (page_num is 1-based)
/// [sqlite ro core] std sqlite cell ptr offset. Params: (page_num, hdr_bytes, cell_idx). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_cell_ptr_offset(page_num:int, hdr_bytes:int, cell_idx:int) -> int =
  (page_num == 1 ? 100 : 0) + hdr_bytes + cell_idx * 2;

/// [sqlite ro core] std sqlite leaf table cell ok. Params: (cell_off, page_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_leaf_table_cell_ok(cell_off:int, page_size:int) -> int =
  (cell_off >= 8 && cell_off < page_size) ? 1 : 0;

/// [sqlite ro core] std sqlite interior child ok. Params: (child_page, db_size_pages). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_interior_child_ok(child_page:int, db_size_pages:int) -> int =
  (child_page >= 1 && child_page <= db_size_pages) ? 1 : 0;

// --- Interior B-tree, overflow payload & multi-table/index primitives ---

/// [sqlite ro core] std sqlite usable page size. Params: (page_size, reserved). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_usable_page_size(page_size:int, reserved:int) -> int =
  (page_size >= 512 && reserved >= 0 && reserved < page_size - 480) ? (page_size - reserved) : 0;

// SQLite3 §1.6: max local payload on a leaf table B-tree page (ptype=13)
/// [sqlite ro core] std sqlite leaf table max local. Params: (usable_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_leaf_table_max_local(usable_size:int) -> int =
  usable_size >= 480 ? (usable_size - 35) : 0;

// SQLite3 §1.6: min local payload on a leaf table B-tree page (ptype=13)
/// [sqlite ro core] std sqlite leaf table min local. Params: (usable_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_leaf_table_min_local(usable_size:int) -> int =
  usable_size >= 480 ? (((usable_size - 12) * 32) / 255 - 23) : 0;

/// [sqlite ro core] std sqlite has overflow. Params: (payload_len, usable_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_has_overflow(payload_len:int, usable_size:int) -> int =
  payload_len > std_sqlite_leaf_table_max_local(usable_size) ? 1 : 0;

// Exact local payload bytes stored inside the leaf table cell before the 4-byte overflow pointer
/// [sqlite ro core] std sqlite local payload len. Params: (payload_len, usable_size). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_local_payload_len(payload_len:int, usable_size:int) -> int =
  let x = std_sqlite_leaf_table_max_local(usable_size) in
  let m = std_sqlite_leaf_table_min_local(usable_size) in
  payload_len <= x ? payload_len :
  (let k = m + ((payload_len - m) % (usable_size - 4)) in
   k <= x ? k : m);

/// [sqlite ro core] std sqlite overflow next page ok. Params: (next_page, db_size_pages). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_overflow_next_page_ok(next_page:int, db_size_pages:int) -> int =
  (next_page == 0 || (next_page >= 1 && next_page <= db_size_pages)) ? 1 : 0;

/// [sqlite ro core] std sqlite interior right child offset. Params: (page_num). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_interior_right_child_offset(page_num:int) -> int =
  (page_num == 1 ? 100 : 0) + 8;

/// [sqlite ro core] std sqlite is table page. Params: (ptype). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_is_table_page(ptype:int) -> int =
  (ptype == 5 || ptype == 13) ? 1 : 0;

/// [sqlite ro core] std sqlite is index page. Params: (ptype). Returns: int (negative/non-zero signals contract error).
fn std_sqlite_is_index_page(ptype:int) -> int =
  (ptype == 2 || ptype == 10) ? 1 : 0;
// === end std/sqlite-ro.gs ===

// === begin std/sqlite_ro_btree.gs ===
import "std/hdr_status.gs"
// std/sqlite_ro_btree.gs — SQLite3 Read-Only B-Tree Page Header Validator (Pure-GS)
// Validates page type (0x02, 0x05, 0x0A, 0x0D), header size (8 vs 12), and cell-pointer bounds.

/// [sqlite ro core] sqbt page type ok. Params: (pt). Returns: int (negative/non-zero signals contract error).
fn sqbt_page_type_ok(pt: int) -> int =
  pt == 2 || pt == 5 || pt == 10 || pt == 13 ? 1 : 0;

/// [sqlite ro core] sqbt hdr bytes. Params: (pt). Returns: int (negative/non-zero signals contract error).
fn sqbt_hdr_bytes(pt: int) -> int =
  pt == 2 || pt == 5 ? 12 : (pt == 10 || pt == 13 ? 8 : -1);

/// [sqlite ro core] sqbt layout ok. Params: (pt, cell_count, cell_area_off, page_size). Returns: int (negative/non-zero signals contract error).
fn sqbt_layout_ok(pt: int, cell_count: int, cell_area_off: int, page_size: int) -> int =
  let hdr = sqbt_hdr_bytes(pt) in
  hdr < 0 ? gs_hdr_err1() :
  (sqhdr_page_size_ok(page_size) == 0 ? -2 :
  (cell_count < 0 || cell_area_off > page_size ||
   hdr + cell_count * 2 > cell_area_off ? gs_hdr_err3() : 0));
// === end std/sqlite_ro_btree.gs ===

// === begin std/sqlite_ro_header.gs ===
// std/sqlite_ro_header.gs — SQLite3 100-byte Read-Only Header Validator Contract (Pure-GS)
// Validates magic "SQLite format 3\0", page size (512..65536 pow2), format 1|2, encoding 1|2|3.

/// [sqlite ro core] sqhdr page size ok. Params: (ps). Returns: int (negative/non-zero signals contract error).
fn sqhdr_page_size_ok(ps: int) -> int =
  ps == 512 || ps == 1024 || ps == 2048 || ps == 4096 ||
  ps == 8192 || ps == 16384 || ps == 32768 || ps == 65536 ? 1 : 0;

/// [sqlite ro core] sqhdr format ok. Params: (wf, rf). Returns: int (negative/non-zero signals contract error).
fn sqhdr_format_ok(wf: int, rf: int) -> int =
  (wf == 1 || wf == 2) && (rf == 1 || rf == 2) ? 1 : 0;

/// [sqlite ro core] sqhdr encoding ok. Params: (enc). Returns: int (negative/non-zero signals contract error).
fn sqhdr_encoding_ok(enc: int) -> int =
  enc == 1 || enc == 2 || enc == 3 ? 1 : 0;
// === end std/sqlite_ro_header.gs ===

// === begin std/sqlite_ro_schema.gs ===
// std/sqlite_ro_schema.gs — SQLite3 Read-Only sqlite_schema (5-column) Row Contract (Pure-GS)
// Validates schema record column count==5, type code (table/index/view/trigger), and rootpage bounds.


/// [sqlite ro core] sqls validate entry. Params: (ncols, type_code, name_len, rootpage, max_pages). Returns: int (negative/non-zero signals contract error).
fn sqls_validate_entry(ncols: int, type_code: int, name_len: int, rootpage: int, max_pages: int) -> int =
  ncols != 5 ? gs_hdr_err1() :
  (type_code < 1 || type_code > 4 ? gs_hdr_err2() :
  (name_len <= 0 || name_len > 1024 ? gs_hdr_err4() :
  ((type_code == 1 || type_code == 2) && (rootpage < 1 || rootpage > max_pages) ? gs_hdr_err3() :
  ((type_code == 3 || type_code == 4) && rootpage != 0 ? gs_hdr_err3() : gs_hdr_ok()))));
// === end std/sqlite_ro_schema.gs ===

/// Restore public zero-arg constant getter removed during Phase 0.4g dedup (for tasks-v2-corpus.gsbundle).
fn sqhdr_size_bytes() -> int = 100;

/// Restored Wave 8 PQC-safe std helper `std_sqlite_hdr_bytes`.
fn std_sqlite_hdr_bytes() -> int = 100;

/// Restored Wave 10 helper `sqls_col_count` verbatim from 6b270d137:std/sqlite_ro_schema.gs.
fn sqls_col_count() -> int = 5;

/// Restored Wave 10 helper `sqls_type_trigger` verbatim from 6b270d137:std/sqlite_ro_schema.gs.
fn sqls_type_trigger() -> int = 4;

/// Restored Wave 10 helper `sqls_type_index` verbatim from 6b270d137:std/sqlite_ro_schema.gs.
fn sqls_type_index() -> int = 2;

/// Restored Wave 10 helper `sqls_type_table` verbatim from 6b270d137:std/sqlite_ro_schema.gs.
fn sqls_type_table() -> int = 1;

/// Restored Wave 10 helper `sqls_type_view` verbatim from 6b270d137:std/sqlite_ro_schema.gs.
fn sqls_type_view() -> int = 3;

/// Restored Wave 10 helper `sqbt_err_bounds` verbatim from 6b270d137:std/sqlite_ro_btree.gs.
fn sqbt_err_bounds() -> int = -2;

/// Restored Wave 10 helper `sqbt_ok` verbatim from 6b270d137:std/sqlite_ro_btree.gs.
fn sqbt_ok() -> int = 0;

/// Restored Wave 10 helper `sqhdr_err_format` verbatim from 6b270d137:std/sqlite_ro_header.gs.
fn sqhdr_err_format() -> int = -3;

/// Restored Wave 10 helper `sqhdr_err_magic` verbatim from 6b270d137:std/sqlite_ro_header.gs.
fn sqhdr_err_magic() -> int = -1;

/// Restored Wave 10 helper `sqhdr_ok` verbatim from 6b270d137:std/sqlite_ro_header.gs.
fn sqhdr_ok() -> int = 0;
