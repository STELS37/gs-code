fn min2(a: int, b: int) -> int = a < b ? a : b;

fn restore_offset_exact_ok(offset: int, total: int) -> int =
  offset == total ? 1 : 0;

fn same_file_check(same_dev: int, same_ino: int, same_size: int, same_mtime: int, same_ctime: int) -> int =
  same_dev == 1 ? (same_ino == 1 ? (same_size == 1 ? (same_mtime == 1 ? (same_ctime == 1 ? 1 : 0) : 0) : 0) : 0) : 0;

fn encode_shared_bytes(meta_len: int, count: int) -> int =
  24 + meta_len + count * 36;

fn encode_shared_ordinal_ok(ordinal: int, count: int) -> int =
  ordinal == count ? 1 : 0;

fn shared_tuple_fast_path(cell_bytes: int, width: int) -> int =
  cell_bytes == 4 ? (width == 2 ? 2 : (width == 3 ? 3 : 0)) : 0;

fn auth_dir_buffer_bytes(count: int) -> int =
  ((count + 127) / 128) * 96;

fn auth_dir_entries_ok(bytes_len: int, entry_bytes: int, rows: int, count: int) -> int =
  entry_bytes > 0 ? ((bytes_len % entry_bytes) == 0 ? (rows < count ? 1 : 0) : 0) : 0;

fn auth_dir_take_count(within: int, rem_entries: int, rem_rows: int) -> int =
  within >= 128 ? 0 : min2(128 - within, min2(rem_entries, rem_rows));

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? restore_offset_exact_ok(a1, a2) :
  (op == 2 ? same_file_check(a1, a2, a3, a4, a5) :
  (op == 3 ? encode_shared_bytes(a1, a2) :
  (op == 4 ? encode_shared_ordinal_ok(a1, a2) :
  (op == 5 ? shared_tuple_fast_path(a1, a2) :
  (op == 6 ? auth_dir_buffer_bytes(a1) :
  (op == 7 ? auth_dir_entries_ok(a1, a2, a3, a4) :
  (op == 8 ? auth_dir_take_count(a1, a2, a3) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
