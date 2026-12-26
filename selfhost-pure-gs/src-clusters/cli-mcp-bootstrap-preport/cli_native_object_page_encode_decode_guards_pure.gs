// Pure-GS W295 guard module: cli_native_object_page_encode_decode_guards_pure
// Source: src/cli.mjs:24226-24325 (object page encode min, header layout, indexRow bounds, decodePage, streamedHash)

fn tag_id() -> int = 29502;

fn object_field_kind(kind_id: int) -> int =
  kind_id == 1 ? 1 :
  (kind_id == 2 || kind_id == 3) ? 2 : 0;

fn encode_min_objects(kind_id: int) -> int =
  kind_id == 3 ? 1 : 128;

fn encode_eligible(is_array: int, obj_len: int, kind_id: int, rev_ok: int) -> int =
  (is_array > 0 && obj_len >= encode_min_objects(kind_id) && rev_ok > 0) ? 1 : 0;

fn encode_compression_wins(packed_offset: int, raw_total: int) -> int =
  packed_offset < raw_total ? 1 : 0;

fn layout_bounds_ok(base_ok: int, len_ok: int, length: int, base: int, file_size: int) -> int =
  (base_ok > 0 && len_ok > 0 && length >= 32 && length <= file_size && base <= file_size - length) ? 1 : 0;

fn layout_header_ok(magic_ok: int, rev_match: int, count: int, page_size: int, size_eq: int, exp_match: int) -> int =
  (magic_ok > 0 && rev_match > 0 && count >= 1 && page_size >= 1 && page_size <= 64 && size_eq > 0 && exp_match > 0) ? 1 : 0;

fn metadata_bounds_ok(meta_len: int, meta_off: int, total_len: int) -> int =
  (meta_len > 0 && meta_len <= total_len && meta_off <= total_len - meta_len) ? 1 : 0;

fn index_row_bounds_ok(length: int, raw_len: int, offset: int, data_off: int, rec_len: int) -> int =
  (length > 0 && raw_len > 0 && offset >= data_off && length <= rec_len && offset <= rec_len - length) ? 1 : 0;

fn decode_page_ok(raw_len_eq: int, is_array: int, obj_count: int, expected_count: int) -> int =
  (raw_len_eq > 0 && is_array > 0 && obj_count == expected_count) ? 1 : 0;

fn streamed_hash_meta_ok(has_field: int, has_payload: int, field_in_payload: int) -> int =
  (has_field > 0 && has_payload > 0 && field_in_payload == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? object_field_kind(a) :
  op == 3 ? encode_eligible(a, b, c, d) :
  op == 4 ? encode_compression_wins(a, b) :
  op == 5 ? layout_bounds_ok(a, b, c, d, e) :
  op == 6 ? layout_header_ok(a, b, c, d, e, f) :
  op == 7 ? metadata_bounds_ok(a, b, c) :
  op == 8 ? index_row_bounds_ok(a, b, c, d, e) :
  op == 9 ? decode_page_ok(a, b, c, d) :
  op == 10 ? streamed_hash_meta_ok(a, b, c) :
  0;
