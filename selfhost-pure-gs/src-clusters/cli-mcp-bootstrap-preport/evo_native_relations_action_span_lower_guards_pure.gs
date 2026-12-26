fn evo_tag() -> int = 30201;

fn span_worth_fusing(span_len: int, terms_len: int) -> int =
  (span_len > 1 || terms_len > 1) ? 1 : 0;

fn span_needs_availability_slot(is_literal: int, is_arg_local_present: int) -> int =
  (is_literal == 0 && is_arg_local_present == 0) ? 1 : 0;

fn span_defined_combine(op_code: int, d0: int, v0: int, d1: int, d2: int) -> int =
  op_code == 1 ? ((d0 != 0 && (v0 != 0 ? d1 : d2) != 0) ? 1 : 0) :
  op_code == 2 ? ((d0 != 0 && (v0 != 0 ? d1 : 1) != 0) ? 1 : 0) :
  op_code == 3 ? ((d0 != 0 && (v0 != 0 ? 1 : d1) != 0) ? 1 : 0) :
  ((d0 != 0 && d1 != 0) ? 1 : 0);

fn span_checked_needs_branch(defined_is_truth: int) -> int =
  defined_is_truth != 0 ? 0 : 1;

fn span_step_mode(kind_code: int, has_when: int) -> int =
  kind_code == 1 ? 1 :
  kind_code == 2 ? 2 :
  has_when != 0 ? 3 :
  4;

fn span_memory_pages(size: int) -> int =
  size <= 0 ? 1 : (((size * 8) + 65535) / 65536);

fn span_lower_action(records_len: int) -> int =
  records_len == 0 ? 0 :
  records_len == 1 ? 1 :
  2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? span_worth_fusing(a, b) :
  op == 2 ? span_needs_availability_slot(a, b) :
  op == 3 ? span_defined_combine(a, b, c, d, e) :
  op == 4 ? span_checked_needs_branch(a) :
  op == 5 ? span_step_mode(a, b) :
  op == 6 ? span_memory_pages(a) :
  op == 7 ? span_lower_action(a) :
  999;
