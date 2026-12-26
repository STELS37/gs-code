fn delta_write_ok(write: int, length: int) -> int =
  write == length ? 1 : 0;

fn rec_delta_type_ok(has_rec: int, has_choice: int, has_seq: int, is_ints: int) -> int =
  (has_rec != 0 || has_choice != 0 || (has_seq != 0 && is_ints == 0)) ? 1 : 0;

fn min_wire_base(kind: int) -> int =
  kind == 0 ? 2 : (kind == 1 ? 3 : (kind == 2 ? 4 : 0));

fn measure_seq_lb(n: int, elem_min: int, limit: int) -> int =
  ((2 + (n > 0 ? (n - 1) : 0)) + (n * elem_min)) >= limit
    ? (1000000 + (2 + (n > 0 ? (n - 1) : 0)) + (n * elem_min))
    : ((2 + (n > 0 ? (n - 1) : 0)) + (n * elem_min));

fn choose_patch(has_patch: int, measured: int, cost: int) -> int =
  (has_patch != 0 && measured >= cost) ? 1 : 0;

fn plan_seq_mode(same_ref: int, lo: int, left_len: int, right_len: int, elem_rec: int) -> int =
  (same_ref != 0 || (lo == left_len && lo == right_len)) ? 0 :
  ((left_len == right_len && elem_rec != 0) ? 2 : 1);

fn plan_items_nonempty(edits_len: int) -> int =
  edits_len > 0 ? 1 : 0;

fn plan_fields_nonempty(changes_len: int) -> int =
  changes_len > 0 ? 1 : 0;

fn plan_choice_ok(same_tag: int, has_change: int) -> int =
  (same_tag != 0 && has_change != 0) ? 1 : 0;

fn evo_recursive_delta_plan(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? delta_write_ok(a, b) :
  (op == 1 ? rec_delta_type_ok(a, b, c, d) :
  (op == 2 ? min_wire_base(a) :
  (op == 3 ? measure_seq_lb(a, b, c) :
  (op == 4 ? choose_patch(a, b, c) :
  (op == 5 ? plan_seq_mode(a, b, c, d, e) :
  (op == 6 ? plan_items_nonempty(a) :
  (op == 7 ? plan_fields_nonempty(a) :
  plan_choice_ok(a, b)))))))));
