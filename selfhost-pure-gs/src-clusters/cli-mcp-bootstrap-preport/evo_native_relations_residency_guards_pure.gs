fn return_step_guard(is_last: int, has_model_hash: int, hash_match: int, comp_code: int) -> int =
  (is_last == 1 && (has_model_hash == 0 || hash_match == 1) && (comp_code == 1 || comp_code == 2)) ? 1 : 0;

fn residency_options_guard(is_obj: int, inc_bool: int, adapt_bool: int, delta_budget: int, max_entries: int, idle_ops: int) -> int =
  (is_obj == 1 && inc_bool == 1 && adapt_bool == 1 && delta_budget >= 1 && max_entries >= 0 && idle_ops >= 1) ? 1 : 0;

fn membership_bytes_guard(bucket_len: int, key_len: int) -> int =
  128 + 2 * (bucket_len + key_len);

fn trim_index_guard(clock: int, last_access: int, idle_ops: int, demand_entries: int, max_entries: int) -> int =
  ((clock - last_access) <= idle_ops && demand_entries <= max_entries)
    ? 0
    : ((clock - last_access) > idle_ops ? 2 : 1);

fn initial_revision_guard(is_safe: int, rev: int, is_init_obj: int) -> int =
  (is_safe == 1 && rev >= 0 && is_init_obj == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27601
  : op == 1 ? return_step_guard(a, b, c, d)
  : op == 2 ? residency_options_guard(a, b, c, d, e, f)
  : op == 3 ? membership_bytes_guard(a, b)
  : op == 4 ? trim_index_guard(a, b, c, d, e)
  : op == 5 ? initial_revision_guard(a, b, c)
  : -1;
