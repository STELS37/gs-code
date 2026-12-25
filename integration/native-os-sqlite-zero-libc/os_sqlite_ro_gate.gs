// Zero-libc pure-GS integration gate exercising std/os-fs and std/sqlite-ro
// ABI: 8 scalar int inputs (mode, a1..a7) -> 1 scalar int output.
import std/os-fs
import std/sqlite-ro

fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  // mode 0: release entry check (st_mode, fs_flags, require_imm) -> 1/-30/-31
  mode == 0 ? std_osfs_release_entry_ok(a1, a2, a3) :
  // mode 1: flock op valid (op) -> 1/0
  mode == 1 ? std_osfs_flock_op_valid(a1) :
  // mode 2: getdents64 entry valid (reclen, buf_rem) -> 1/0
  mode == 2 ? std_osfs_dirent_valid(a1, a2) :
  // mode 3: SQLite3 magic ok (m0, m1, m2, m3) -> 1/0
  mode == 3 ? std_sqlite_magic_ok(a1, a2, a3, a4) :
  // mode 4: SQLite3 page size decode (raw_be16) -> decoded or 0
  mode == 4 ? std_sqlite_page_size_decode(a1) :
  // mode 5: SQLite3 header checks (raw_ps, wv, rv, max_e, min_e, leaf_e, enc) -> 1/negative
  mode == 5 ? (
    std_sqlite_page_size_decode(a1) == 0 ? -2 :
    std_sqlite_format_ver_ok(a2, a3) == 0 ? -3 :
    std_sqlite_payload_frac_ok(a4, a5, a6) == 0 ? -4 :
    std_sqlite_text_encoding_ok(a7) == 0 ? -5 : 1
  ) :
  // mode 6: SQLite3 db pages ok (db_size_pages, file_bytes, page_size) -> 1/0
  mode == 6 ? std_sqlite_db_pages_ok(a1, a2, a3) :
  // mode 7: SQLite3 B-tree hdr bytes (ptype) -> 12/8/0
  mode == 7 ? std_sqlite_btree_hdr_bytes(a1) :
  // mode 8: SQLite3 change_counter == version_valid_for -> 1/0
  mode == 8 ? std_sqlite_change_counter_match(a1, a2) :
  // mode 9: om-mail-queue-status alert code (expired_submitting) -> 2/0
  mode == 9 ? std_sqlite_queue_alert_code(a1) :
  // mode 10: st_mode classification (mode) -> 1=reg, 2=dir, 3=lnk, 0=other
  mode == 10 ? (
    std_osfs_mode_is_reg(a1) == 1 ? 1 :
    std_osfs_mode_is_dir(a1) == 1 ? 2 :
    std_osfs_mode_is_symlink(a1) == 1 ? 3 : 0
  ) :
  // mode 11: varint continuation bit
  mode == 11 ? std_sqlite_varint_is_cont(a1) :
  // mode 12: varint step (acc, byte)
  mode == 12 ? std_sqlite_varint_step(a1, a2) :
  // mode 13: serial type byte length
  mode == 13 ? std_sqlite_serial_type_bytes(a1) :
  // mode 14: serial type kind
  mode == 14 ? std_sqlite_serial_type_kind(a1) :
  // mode 15: cell pointer byte offset (page_num, hdr_bytes, cell_idx)
  mode == 15 ? std_sqlite_cell_ptr_offset(a1, a2, a3) : -99;
