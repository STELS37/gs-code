fn lexical_posting_budget(entries: int, max_demand_entries: int) -> int =
  entries >= max_demand_entries ? 0 : 1;

fn stored_keys_mode(is_primary: int, table_has_key: int) -> int =
  is_primary != 0 ? (table_has_key != 0 ? 1 : 0) : 2;

fn joined_guard(has_left: int, has_right: int, where_ok: int) -> int =
  (has_left != 0 && has_right != 0 && where_ok != 0) ? 1 : 0;

fn materialize_node_kind(has_cached: int, kind_code: int) -> int =
  has_cached != 0 ? 0 :
  (kind_code == 1 ? 1 :
  (kind_code == 2 ? 2 : 3));

fn group_zero_seed_needed(key_len: int, extrema_len: int) -> int =
  (key_len == 0 && extrema_len == 0) ? 1 : 0;

fn substitute_kind(is_var: int, has_args: int, any_undef: int) -> int =
  is_var != 0 ? 1 :
  (has_args == 0 ? 2 :
  (any_undef != 0 ? 0 : 3));

fn restriction_plan_kind(cached: int, kind_code: int, key_len: int, expr_len: int, all_subst: int) -> int =
  cached != 0 ? 4 :
  (kind_code == 1 ? (all_subst != 0 ? 1 : 0) :
  (kind_code == 2 ? ((key_len != 0 && expr_len != 0 && all_subst != 0) ? 2 : 0) :
  (kind_code == 3 ? ((expr_len != 0 && all_subst != 0) ? 3 : 0) : 0)));

fn join_side_ref_allowed(other_ref_count: int) -> int =
  other_ref_count == 0 ? 1 : 0;

fn posting_partial_drop(is_resident: int) -> int =
  is_resident != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28001 :
  (op == 2 ? lexical_posting_budget(a, b) :
  (op == 3 ? stored_keys_mode(a, b) :
  (op == 4 ? joined_guard(a, b, c) :
  (op == 5 ? materialize_node_kind(a, b) :
  (op == 6 ? group_zero_seed_needed(a, b) :
  (op == 7 ? substitute_kind(a, b, c) :
  (op == 8 ? restriction_plan_kind(a, b, c, d, e) :
  (op == 9 ? join_side_ref_allowed(a) :
  (op == 10 ? 64 :
  (op == 11 ? posting_partial_drop(a) : 0))))))))));
