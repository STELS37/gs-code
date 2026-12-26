fn ordered_relation_strategy(has_relation: int, dynamic_flag: int, repeat_count: int) -> int =
  has_relation == 0 ? 0 : (dynamic_flag == 1 ? 1000 + repeat_count : 1 + repeat_count);

fn admission_conjunction_needed(general_rec: int, has_callee: int, guard_count: int) -> int =
  general_rec == 1 ? (has_callee == 1 ? (guard_count > 1 ? guard_count : (guard_count > 0 ? 1 : 0)) : (guard_count > 0 ? 1 : 0)) : (guard_count > 0 ? 1 : 0);

fn eliminated_coords(legacy: int, total_locals: int, kept_locals: int) -> int =
  legacy == 1 ? 0 : (total_locals >= kept_locals ? total_locals - kept_locals : 0);

fn workflow_desc_ok(has_writes: int, has_locals: int, legacy: int) -> int =
  legacy == 1 ? has_writes : has_writes + has_locals * 10;

fn conjunction_pairs(n: int) -> int =
  n <= 1 ? 0 : (n + 1) / 2;

fn conjunction_depth(n: int) -> int =
  n <= 1 ? 0 : (n <= 2 ? 1 : (n <= 4 ? 2 : (n <= 8 ? 3 : (n <= 16 ? 4 : (n <= 32 ? 5 : 6)))));

fn economically_inline(depth: int, expanded_bytes: int) -> int =
  depth <= 80 ? (expanded_bytes <= 65536 ? 1 : 0) : 0;

fn composition_field_delta(logical_fields: int, physical_fields: int) -> int =
  logical_fields >= physical_fields ? logical_fields - physical_fields : 0;

fn must_read_demand(is_var: int, in_names: int, is_lazy: int, cond_hit: int) -> int =
  is_var == 1 ? (in_names == 1 ? 1 : 0) : (is_lazy == 1 ? (cond_hit == 1 ? 1 : 0) : 1);

fn dispatch(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? ordered_relation_strategy(a, b, c) :
  op == 1 ? admission_conjunction_needed(a, b, c) :
  op == 2 ? eliminated_coords(a, b, c) :
  op == 3 ? workflow_desc_ok(a, b, c) :
  op == 4 ? conjunction_pairs(a) :
  op == 5 ? conjunction_depth(a) :
  op == 6 ? economically_inline(a, b) :
  op == 7 ? composition_field_delta(a, b) :
  op == 8 ? must_read_demand(a, b, c, d) :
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
  dispatch(op, a, b, c, d);
