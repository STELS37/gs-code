fn cli_tag() -> int = 30102;

fn pack_header_valid(is_paged: int, is_magic: int, count: int, start: int, reserved: int, revision: int) -> int =
  ((is_paged != 0 || is_magic != 0) && count == 32 && start >= 1 && ((start - 1) % 32) == 0 && reserved == 0 && revision >= start && (revision - start) < 32) ? 1 : 0;

fn pack_row_offset(revision: int, start: int) -> int =
  24 + ((revision - start) * 24);

fn pack_index_valid(offset: int, length: int, raw_length: int, is_paged: int, file_size: int) -> int =
  (offset >= 792 && length > 0 && (raw_length > 0 || is_paged != 0) && file_size >= length && offset <= (file_size - length)) ? 1 : 0;

fn pack_frame_mode(raw_length: int) -> int =
  raw_length == 0 ? 1 : 2;

fn pack_inflated_ok(actual_len: int, raw_length: int) -> int =
  actual_len == raw_length ? 1 : 0;

fn journal_record_dispatch(prefix_len: int, magic_code: int, has_auth: int) -> int =
  prefix_len < 8 ? 5 :
  magic_code == 1 ? 1 :
  magic_code == 2 ? 2 :
  magic_code == 3 ? (has_auth != 0 ? 0 : 3) :
  5;

fn journal_obj_page_mode(prefix_len: int, is_obj_magic: int, is_paged_magic: int, raw_length: int) -> int =
  prefix_len < 8 ? 0 :
  is_obj_magic != 0 ? 1 :
  (is_paged_magic != 0 && raw_length == 0) ? 2 :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? pack_header_valid(a, b, c, d, e, f) :
  op == 2 ? pack_row_offset(a, b) :
  op == 3 ? pack_index_valid(a, b, c, d, e) :
  op == 4 ? pack_frame_mode(a) :
  op == 5 ? pack_inflated_ok(a, b) :
  op == 6 ? journal_record_dispatch(a, b, c) :
  op == 7 ? journal_obj_page_mode(a, b, c, d) :
  999;
