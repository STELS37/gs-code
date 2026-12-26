fn valid_result_guard(post_cnt: int, status_code: int, call_safe_proven: int, has_ce_obj: int, has_ce_arr: int, ce_undef: int) -> int =
  post_cnt < 0 ? 0
  : status_code == 1 ? (ce_undef == 1 ? 1 : 0)
  : status_code == 2 ? ((has_ce_obj == 1 && has_ce_arr == 1) ? 1 : 0)
  : status_code == 3 ? ((post_cnt == 0 && call_safe_proven == 1 && ce_undef == 1) ? 1 : 0)
  : 0;

fn valid_props_guard(schema_ok: int, facts_len: int, all_hash: int, all_unique: int) -> int =
  (schema_ok == 1 && facts_len > 0 && facts_len <= 512 && all_hash == 1 && all_unique == 1) ? 1 : 0;

fn valid_relation_guard(kind_code: int, status_code: int, has_args_obj: int) -> int =
  (kind_code != 1 && kind_code != 2) ? 0
  : status_code == 2 ? (has_args_obj == 1 ? 1 : 0)
  : ((status_code == 1 || status_code == 3) ? (has_args_obj == 0 ? 1 : 0) : 0);

fn valid_theorem_refs_guard(has_ref: int, has_refs: int, refs_len: int, first_eq_ref: int) -> int =
  (has_ref == 1 && (has_refs == 0 || (refs_len >= 1 && refs_len <= 6 && first_eq_ref == 1))) ? 1 : 0;

fn valid_machine_stack_guard(width: int, instrs: int, bytes_len: int, stack_bytes: int, max_stack: int, align: int) -> int =
  ((width == 32 || width == 64) && instrs > 0 && bytes_len > 0 && align > 0 && stack_bytes >= 0 && stack_bytes <= max_stack && ((stack_bytes / align) * align == stack_bytes)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27602
  : op == 1 ? valid_result_guard(a, b, c, d, e, f)
  : op == 2 ? valid_props_guard(a, b, c, d)
  : op == 3 ? valid_relation_guard(a, b, c)
  : op == 4 ? valid_theorem_refs_guard(a, b, c, d)
  : op == 5 ? valid_machine_stack_guard(a, b, c, d, e, f)
  : -1;
