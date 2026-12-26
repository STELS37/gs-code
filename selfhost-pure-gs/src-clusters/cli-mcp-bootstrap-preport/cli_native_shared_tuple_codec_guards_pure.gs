fn codec_threshold_ok(is_nat: int, min_objects: int) -> int =
  is_nat == 1 ? (min_objects >= 1 ? 1 : 0) : 0;

fn codec_stage_objects_ok(objects: int, min_objects: int) -> int =
  objects >= min_objects ? (objects <= 4294967295 ? 1 : 0) : 0;

fn codec_open_route(schema_code: int, hash_ok: int, rev_nat: int) -> int =
  hash_ok == 1 ? (rev_nat == 1 ? (schema_code == 1 ? 1 : (schema_code == 2 ? 2 : 0)) : 0) : 0;

fn tuple_row_valid(is_arr: int, row_len: int, width: int, hash_ok: int) -> int =
  is_arr == 1 ? (row_len == width + 1 ? (hash_ok == 1 ? 1 : 0) : 0) : 0;

fn tuple_cell_bytes(coord_val: int, cur_bytes: int) -> int =
  coord_val > 2147483647 ? 8 : (cur_bytes == 8 ? 8 : 4);

fn tuple_entry_bytes(width: int, cell_bytes: int) -> int =
  36 + width * cell_bytes;

fn tuple_section_bytes(header: int, meta_len: int, count: int, width: int, cell_bytes: int) -> int =
  header + meta_len + count * (36 + width * cell_bytes);

fn tuple_field_offset(at: int, field_idx: int, cell_bytes: int) -> int =
  at + 36 + field_idx * cell_bytes;

fn stage_link_ok(link_rc: int, is_eexist: int, verify_ok: int) -> int =
  link_rc == 0 ? 1 : (is_eexist == 1 ? (verify_ok == 1 ? 1 : 0) : 0);

fn dispatch(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? codec_threshold_ok(a, b) :
  op == 1 ? codec_stage_objects_ok(a, b) :
  op == 2 ? codec_open_route(a, b, c) :
  op == 3 ? tuple_row_valid(a, b, c, d) :
  op == 4 ? tuple_cell_bytes(a, b) :
  op == 5 ? tuple_entry_bytes(a, b) :
  op == 6 ? tuple_section_bytes(a, b, c, d, e) :
  op == 7 ? tuple_field_offset(a, b, c) :
  op == 8 ? stage_link_ok(a, b, c) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c, d, e);
