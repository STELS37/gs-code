fn is_scalar_type(type_code:int) -> int =
  (type_code == 1 || type_code == 2) ? 1 : 0;

fn is_span_type(type_code:int) -> int =
  (type_code == 3 || type_code == 4) ? 1 : 0;

fn is_span_key(key_code:int) -> int =
  (key_code == 3 || key_code == 4) ? 1 : 0;

fn is_choice_key(key_code:int) -> int =
  (key_code == 1 || key_code == 2) ? 1 : 0;

fn coordinate_count_for_type(type_code:int, payload_sum:int) -> int =
  is_scalar_type(type_code) != 0 ? 1 :
  is_span_type(type_code) != 0 ? 2 :
  type_code == 5 ? (1 + payload_sum) :
  type_code == 6 ? payload_sum : 0;

fn max_tag_for_cases(case_count:int) -> int =
  case_count > 0 ? (case_count - 1) : (0 - 1);

fn path_step_action(key_code:int, value_tag:int, expected_tag:int, has_field:int) -> int =
  key_code == 1 ? 1 :
  key_code == 2 ? (value_tag == expected_tag ? 2 : 3) :
  is_span_key(key_code) != 0 ? 4 :
  key_code == 5 ? (has_field != 0 ? 5 : 0) : 0;

fn path_step_advance(key_code:int) -> int =
  key_code == 2 ? 2 : 1;

fn is_valid_tag(tag_idx:int, case_count:int) -> int =
  (tag_idx >= 0 && tag_idx < case_count) ? 1 : 0;

fn is_case_match(value_tag:int, expected_tag:int) -> int =
  value_tag == expected_tag ? 1 : 0;

fn span_role_code(key_code:int) -> int =
  key_code == 3 ? 1 :
  key_code == 4 ? 2 : 0;

fn is_record_field_valid(has_field:int) -> int =
  has_field != 0 ? 1 : 0;

fn choice_rows_valid(all_rows_ok:int, case_count:int) -> int =
  (all_rows_ok != 0 && case_count > 0) ? 1 : 0;

fn record_rows_valid(all_rows_ok:int, has_fields:int) -> int =
  (all_rows_ok != 0 && has_fields != 0) ? 1 : 0;

fn classify_type_kind(type_code:int) -> int =
  is_scalar_type(type_code) != 0 ? 1 :
  is_span_type(type_code) != 0 ? 2 :
  type_code == 5 ? 3 :
  type_code == 6 ? 4 : 0;

fn compute_choice_coord_count(case_count:int, sum_case_coords:int) -> int =
  case_count > 0 ? (1 + sum_case_coords) : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_scalar_type(s1) :
  s0 == 1 ? is_span_type(s1) :
  s0 == 2 ? is_span_key(s1) :
  s0 == 3 ? is_choice_key(s1) :
  s0 == 4 ? coordinate_count_for_type(s1, s2) :
  s0 == 5 ? max_tag_for_cases(s1) :
  s0 == 6 ? path_step_action(s1, s2, s3, s4) :
  s0 == 7 ? path_step_advance(s1) :
  s0 == 8 ? is_valid_tag(s1, s2) :
  s0 == 9 ? is_case_match(s1, s2) :
  s0 == 10 ? span_role_code(s1) :
  s0 == 11 ? is_record_field_valid(s1) :
  s0 == 12 ? choice_rows_valid(s1, s2) :
  s0 == 13 ? record_rows_valid(s1, s2) :
  s0 == 14 ? classify_type_kind(s1) :
  s0 == 15 ? compute_choice_coord_count(s1, s2) :
  0 - 1;
