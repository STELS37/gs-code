fn action_binding_guard(name_ok: int, is_dup: int, has_fields: int, target_found: int, has_many: int, many_ok: int, type_ok: int) -> int =
  (name_ok == 1 && is_dup == 0 && (has_fields == 0 || target_found == 1) && (has_many == 0 || many_ok == 1) && type_ok == 1) ? 1 : 0;

fn declare_read_guard(has_node: int, name_ok: int, is_reserved: int, is_dup_alias: int) -> int =
  (has_node == 1 && name_ok == 1 && is_reserved == 0 && is_dup_alias == 0) ? 1 : 0;

fn observe_callee_guard(has_rows_param: int, has_mut_step: int) -> int =
  (has_rows_param == 0 && has_mut_step == 0) ? 1 : 0;

fn require_step_guard(has_code: int, has_msg: int, code_nonempty: int) -> int =
  (has_code != has_msg && (has_code == 0 || code_nonempty == 1)) ? 1 : 0;

fn mutation_each_guard(is_write: int, is_base: int, fields_len: int, all_key_only: int) -> int =
  is_base == 0 ? 0
  : is_write == 0 ? 1
  : ((fields_len == 0 && all_key_only == 0) ? 0 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27401
  : op == 1 ? action_binding_guard(a, b, c, d, e, f, g)
  : op == 2 ? declare_read_guard(a, b, c, d)
  : op == 3 ? observe_callee_guard(a, b)
  : op == 4 ? require_step_guard(a, b, c)
  : op == 5 ? mutation_each_guard(a, b, c, d)
  : -1;
