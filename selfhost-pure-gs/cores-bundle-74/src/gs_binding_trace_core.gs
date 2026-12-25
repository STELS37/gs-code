fn has_legacy_id(is_param:int, legacy_ids:int) -> int =
  is_param == 0 ? (legacy_ids != 0 ? 1 : 0) : 0;
fn has_section_field(is_param:int) -> int = is_param == 0 ? 1 : 0;
fn binding_end(has_pos:int, pos:int, name_len:int) -> int =
  has_pos != 0 ? pos + name_len : 0;
fn id_suffix_mode(is_param:int, index:int, ordinal:int) -> int =
  is_param != 0 ? index : ordinal;
fn next_counter(cur:int) -> int = cur + 1;
fn shift_coord(has_pos:int, val:int, origin:int, is_receipt:int) -> int =
  has_pos == 0 ? 0 :
  is_receipt != 0 ? (val >= origin ? val - origin : 0) : val + origin;
fn member_capture_active(has_capture:int) -> int = has_capture != 0 ? 1 : 0;
fn use_ref_end(found:int, pos:int, name_len:int) -> int =
  found != 0 ? pos + name_len : 0;
fn receipt_slice_count(total_bindings:int, start_idx:int) -> int =
  total_bindings >= start_idx ? total_bindings - start_idx : 0;
fn total_records(bindings_count:int, structural_count:int) -> int =
  bindings_count + structural_count;
fn declare_flags(is_param:int, legacy_ids:int, has_pos:int) -> int =
  (is_param == 0 ? 1 : 0) +
  (is_param == 0 ? (legacy_ids != 0 ? 2 : 0) : 0) +
  (has_pos != 0 ? 4 : 0);
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? has_legacy_id(a, b) :
  op == 1 ? has_section_field(a) :
  op == 2 ? binding_end(a, b, c) :
  op == 3 ? id_suffix_mode(a, b, c) :
  op == 4 ? next_counter(a) :
  op == 5 ? shift_coord(a, b, c, d) :
  op == 6 ? shift_coord(a, b, c, d) :
  op == 7 ? member_capture_active(a) :
  op == 8 ? use_ref_end(a, b, c) :
  op == 9 ? receipt_slice_count(a, b) :
  op == 10 ? total_records(a, b) :
  op == 11 ? declare_flags(a, b, c) : 999;
