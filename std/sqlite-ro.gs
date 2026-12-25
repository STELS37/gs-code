// Canonical GS Standard Library: std/sqlite-ro (ABI v1)
// Zero-libc read-only SQLite3 v3 header (100 bytes) & B-tree page validator.
// No libsqlite3, no Python, no shell sqlite3 binary required for format/health checks.
import std/bits
import std/math

// "SQLite format 3\0" as 4 big-endian u32 words
fn std_sqlite_magic0() -> int = 1397836905; // 0x53514c69 "SQLi"
fn std_sqlite_magic1() -> int = 1952784486; // 0x74652066 "te f"
fn std_sqlite_magic2() -> int = 1869770081; // 0x6f726d61 "orma"
fn std_sqlite_magic3() -> int = 1948267264; // 0x74203300 "t 3\0"

fn std_sqlite_hdr_bytes() -> int = 100;

fn std_sqlite_magic_ok(m0:int, m1:int, m2:int, m3:int) -> int =
  (m0 == std_sqlite_magic0() &&
   m1 == std_sqlite_magic1() &&
   m2 == std_sqlite_magic2() &&
   m3 == std_sqlite_magic3()) ? 1 : 0;

// SQLite page size: 1 means 65536; otherwise power of two in [512, 32768]
fn std_sqlite_page_size_decode(raw_be16:int) -> int =
  raw_be16 == 1 ? 65536 :
  ((raw_be16 >= 512 && raw_be16 <= 32768 && (raw_be16 & (raw_be16 - 1)) == 0) ? raw_be16 : 0);

fn std_sqlite_format_ver_ok(write_ver:int, read_ver:int) -> int =
  ((write_ver == 1 || write_ver == 2) && (read_ver == 1 || read_ver == 2)) ? 1 : 0;

fn std_sqlite_payload_frac_ok(max_emb:int, min_emb:int, leaf_emb:int) -> int =
  (max_emb == 64 && min_emb == 32 && leaf_emb == 32) ? 1 : 0;

fn std_sqlite_text_encoding_ok(enc:int) -> int =
  (enc == 1 || enc == 2 || enc == 3) ? 1 : 0;

fn std_sqlite_header_valid(
  m0:int, m1:int, m2:int, m3:int,
  raw_ps:int, write_ver:int, read_ver:int,
  max_emb:int, min_emb:int, leaf_emb:int
) -> int =
  std_sqlite_magic_ok(m0, m1, m2, m3) == 0 ? -1 :
  std_sqlite_page_size_decode(raw_ps) == 0 ? -2 :
  std_sqlite_format_ver_ok(write_ver, read_ver) == 0 ? -3 :
  std_sqlite_payload_frac_ok(max_emb, min_emb, leaf_emb) == 0 ? -4 : 1;

fn std_sqlite_db_pages_ok(db_size_pages:int, file_bytes:int, page_size:int) -> int =
  (db_size_pages > 0 && page_size >= 512 && file_bytes >= page_size &&
   db_size_pages * page_size <= file_bytes) ? 1 : 0;

// SQLite B-tree page types: 2=int_idx, 5=int_tbl, 10=leaf_idx, 13=leaf_tbl
fn std_sqlite_btree_page_type_valid(ptype:int) -> int =
  (ptype == 2 || ptype == 5 || ptype == 10 || ptype == 13) ? 1 : 0;

fn std_sqlite_btree_hdr_bytes(ptype:int) -> int =
  (ptype == 2 || ptype == 5) ? 12 : ((ptype == 10 || ptype == 13) ? 8 : 0);

fn std_sqlite_change_counter_match(change_counter:int, version_valid_for:int) -> int =
  change_counter == version_valid_for ? 1 : 0;

// om-mail-queue-status exit-2 policy predicate
fn std_sqlite_queue_alert_code(expired_submitting:int) -> int =
  std_max(0, expired_submitting) > 0 ? 2 : 0;
