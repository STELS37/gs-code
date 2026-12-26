fn evo_tag() -> int = 30001;

fn change_selected(has_filter: int, in_selected: int) -> int =
  has_filter == 0 ? 1 : (in_selected != 0 ? 1 : 0);

fn changes_remaining(target_rev: int, cursor: int) -> int =
  target_rev > cursor ? (target_rev - cursor) : 0;

fn proj_node_visit(is_obj: int, seen: int) -> int =
  (is_obj != 0 && seen == 0) ? 1 : 0;

fn proj_collect_candidate(type_scalar: int, op_supported: int) -> int =
  (type_scalar != 0 && op_supported != 0) ? 1 : 0;

fn proj_bind_eligible(is_var: int, is_literal: int, admissible: int) -> int =
  (is_var == 0 && is_literal == 0 && admissible != 0) ? 1 : 0;

fn proj_lower_action(entries_len: int) -> int =
  entries_len == 0 ? 0 :
  entries_len == 1 ? 1 :
  2;

fn proj_bisect_half(entries_len: int) -> int =
  entries_len / 2;

fn proj_cache_hit(has_cached: int) -> int =
  has_cached != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? change_selected(a, b) :
  op == 2 ? changes_remaining(a, b) :
  op == 3 ? proj_node_visit(a, b) :
  op == 4 ? proj_collect_candidate(a, b) :
  op == 5 ? proj_bind_eligible(a, b, c) :
  op == 6 ? proj_lower_action(a) :
  op == 7 ? proj_bisect_half(a) :
  op == 8 ? proj_cache_hit(a) :
  999;
