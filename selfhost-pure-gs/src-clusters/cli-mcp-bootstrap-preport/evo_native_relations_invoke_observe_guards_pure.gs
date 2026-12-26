fn read_point_direct_count(is_phys: int, is_direct: int, in_tables: int, table_packed: int, is_primary: int) -> int =
  (is_phys != 0 && is_direct != 0 && in_tables == 0 && table_packed != 0 && is_primary == 0) ? 1 : 0;

fn invoke_entry_guard(committing: int, has_exp_rev: int, rev_eq: int, has_action: int) -> int =
  committing != 0 ? 0 :
  ((has_exp_rev != 0 && rev_eq == 0) ? 2 :
  (has_action == 0 ? 3 : 1));

fn invoke_row_input_ok(is_arr: int, has_key: int, has_dup_key: int) -> int =
  is_arr == 0 ? 0 :
  ((has_key != 0 && has_dup_key != 0) ? 2 : 1);

fn invoke_work_metric_prefix(obs_depth: int, is_choice_or_coll: int) -> int =
  (obs_depth != 0 && is_choice_or_coll != 0) ? 1 : 0;

fn invoke_read_route(has_cand: int, has_endpoint: int) -> int =
  has_cand != 0 ? (has_endpoint != 0 ? 1 : 2) : 3;

fn observe_step_when(has_when: int, when_val: int) -> int =
  (has_when != 0 && when_val == 0) ? 0 : 1;

fn observe_memo_hit(has_output: int) -> int =
  has_output != 0 ? 1 : 0;

fn point_memo_hit(has_ticket: int, hit: int) -> int =
  (has_ticket != 0 && hit != 0) ? 1 : 0;

fn bind_row_fields(has_row: int) -> int =
  has_row != 0 ? 1 : 0;

fn read_point_memo_eligible(in_tables: int, incremental: int, is_group: int) -> int =
  in_tables != 0 ? 0 : ((incremental != 0 && is_group != 0) ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28601 :
  (op == 2 ? read_point_direct_count(a, b, c, d, e) :
  (op == 3 ? invoke_entry_guard(a, b, c, d) :
  (op == 4 ? invoke_row_input_ok(a, b, c) :
  (op == 5 ? invoke_work_metric_prefix(a, b) :
  (op == 6 ? invoke_read_route(a, b) :
  (op == 7 ? observe_step_when(a, b) :
  (op == 8 ? observe_memo_hit(a) :
  (op == 9 ? point_memo_hit(a, b) :
  (op == 10 ? bind_row_fields(a) :
  (op == 11 ? read_point_memo_eligible(a, b, c) : 0))))))))));
