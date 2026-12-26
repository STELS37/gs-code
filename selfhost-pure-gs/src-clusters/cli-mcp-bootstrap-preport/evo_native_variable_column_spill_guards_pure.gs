fn evo_tag() -> int = 30801;

fn pack_variable_words(count: int, total_units: int) -> int =
  6 + count + ((total_units + 1) / 2);

fn variable_unit_len(start: int, end_pos: int) -> int =
  end_pos <= start ? 0 : (end_pos - start);

fn variable_build_ok(rc: int, sentinel: int, total: int) -> int =
  (rc == 1 && sentinel == total) ? 1 : 0;

fn text_equals_len_ok(has_units: int, has_val: int, units_len: int, val_len: int) -> int =
  (has_units == 0 || has_val == 0) ? (has_units == has_val ? 1 : 0) :
  (units_len == val_len ? 1 : 0);

fn spill_required(is_oob_s64: int) -> int =
  is_oob_s64 != 0 ? 1 : 0;

fn widen_i32_to_i64(is_i32: int, is_oob_s32: int) -> int =
  (is_i32 == 1 && is_oob_s32 == 1) ? 1 : 0;

fn valid_table_mode(mode_id: int) -> int =
  (mode_id >= 1 && mode_id <= 3) ? 1 : 0;

fn valid_field_type(type_id: int) -> int =
  (type_id >= 1 && type_id <= 3) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? pack_variable_words(a, b) :
  op == 2 ? variable_unit_len(a, b) :
  op == 3 ? variable_build_ok(a, b, c) :
  op == 4 ? text_equals_len_ok(a, b, c, d) :
  op == 5 ? spill_required(a) :
  op == 6 ? widen_i32_to_i64(a, b) :
  op == 7 ? valid_table_mode(a) :
  op == 8 ? valid_field_type(a) :
  0;
