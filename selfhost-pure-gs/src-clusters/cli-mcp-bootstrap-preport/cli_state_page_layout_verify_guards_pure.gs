// Pure-GS W291 guard module: cli_state_page_layout_verify_guards_pure
// Source: src/cli.mjs:24026-24125 (state page encode size check, layout header/field/page checks, readPage, snapshot)

fn tag_id() -> int = 29102;

fn encode_savings_ok(header_sz: int, dir_len: int, data_off: int, raw_bytes: int, rec_bytes: int) -> int =
  header_sz + dir_len + data_off < raw_bytes + rec_bytes ? 1 : 0;

fn layout_header_error(magic_ok: int, dir_len: int, file_size: int, header_sz: int, hash_ok: int) -> int =
  magic_ok == 0 ? 1 :
  (dir_len == 0 || file_size < header_sz || dir_len > file_size - header_sz) ? 2 :
  hash_ok == 0 ? 3 : 0;

fn field_dir_valid(name_ok: int, not_dup: int, not_in_state: int, len_val: int, order_ok: int, pages_match: int) -> int =
  (name_ok > 0 && not_dup > 0 && not_in_state > 0 && len_val >= 1024 && order_ok > 0 && pages_match > 0) ? 1 : 0;

fn page_dir_error(off_match: int, stored_pos: int, raw_pos: int, hash_ok: int, fits: int, bounds_shape_ok: int) -> int =
  (off_match == 0 || stored_pos == 0 || raw_pos == 0 || hash_ok == 0 || fits == 0) ? 1 :
  bounds_shape_ok == 0 ? 2 : 0;

fn ordered_bounds_ok(asc: int, first: int, last: int, has_prev: int, prev: int) -> int =
  (asc > 0 ? (first <= last && (has_prev == 0 || prev < first)) : (first >= last && (has_prev == 0 || prev > first))) ? 1 : 0;

fn trailing_data_ok(end_off: int, file_size: int, data_off: int) -> int =
  (file_size >= data_off && end_off == file_size - data_off) ? 1 : 0;

fn read_page_valid(raw_len_ok: int, hash_ok: int, values_len_ok: int, values_dec_ok: int, bounds_eq_ok: int) -> int =
  (raw_len_ok > 0 && hash_ok > 0 && values_len_ok > 0 && values_dec_ok > 0 && bounds_eq_ok > 0) ? 1 : 0;

fn snapshot_req_ok(schema_ok: int, cache_pages_ok: int, cache_bytes_ok: int) -> int =
  (schema_ok > 0 && cache_pages_ok > 0 && cache_bytes_ok > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? encode_savings_ok(a, b, c, d, e) :
  op == 3 ? layout_header_error(a, b, c, d, e) :
  op == 4 ? field_dir_valid(a, b, c, d, e, f) :
  op == 5 ? page_dir_error(a, b, c, d, e, f) :
  op == 6 ? ordered_bounds_ok(a, b, c, d, e) :
  op == 7 ? trailing_data_ok(a, b, c) :
  op == 8 ? read_page_valid(a, b, c, d, e) :
  op == 9 ? snapshot_req_ok(a, b, c) :
  0;
