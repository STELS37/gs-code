fn memo_write_skip(has_old: int, body_eq: int, tag_eq: int) -> int =
  (has_old != 0 && body_eq != 0 && tag_eq != 0) ? 1 : 0;

fn memo_write_evict_more(rows_size: int, entry_limit: int, bytes: int, byte_limit: int) -> int =
  (rows_size > entry_limit || bytes > byte_limit) ? 1 : 0;

fn memo_write_save_needed(was_invalid: int, any_changed: int) -> int =
  (was_invalid != 0 || any_changed != 0) ? 1 : 0;

fn machine_comm_reverse(is_comm: int, inputs_len: int, dies_1: int, dies_0: int, reg_1: int, reg_0: int) -> int =
  (is_comm != 0 && inputs_len == 2 && dies_1 != 0 && (dies_0 == 0 || (reg_1 == 0 && reg_0 != 0))) ? 1 : 0;

fn machine_sched_op_kind(is_var: int, is_literal: int, has_chosen: int) -> int =
  has_chosen == 0 ? 0 :
  (is_var != 0 ? 1 :
  (is_literal != 0 ? 2 : 3));

fn machine_arena_opts_ok(is_undef: int, is_obj: int, is_arr: int) -> int =
  is_undef != 0 ? 2 :
  ((is_obj != 0 && is_arr == 0) ? 1 : 0);

fn machine_word_width_ok(code: int) -> int =
  (code == 0 || code == 32 || code == 64) ? 1 : 0;

fn machine_scheduling_ok(code: int) -> int =
  (code == 0 || code == 1) ? 1 : 0;

fn machine_storage_ok(code: int) -> int =
  (code == 0 || code == 1) ? 1 : 0;

fn machine_objective_ok(code: int) -> int =
  (code == 0 || code == 1) ? 1 : 0;

fn machine_selfhost_bool_ok(is_bool: int) -> int =
  is_bool != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28402 :
  (op == 2 ? memo_write_skip(a, b, c) :
  (op == 3 ? memo_write_evict_more(a, b, c, d) :
  (op == 4 ? memo_write_save_needed(a, b) :
  (op == 5 ? machine_comm_reverse(a, b, c, d, e, f) :
  (op == 6 ? machine_sched_op_kind(a, b, c) :
  (op == 7 ? machine_arena_opts_ok(a, b, c) :
  (op == 8 ? machine_word_width_ok(a) :
  (op == 9 ? machine_scheduling_ok(a) :
  (op == 10 ? machine_storage_ok(a) :
  (op == 11 ? machine_objective_ok(a) :
  (op == 12 ? machine_selfhost_bool_ok(a) : 0)))))))))));
