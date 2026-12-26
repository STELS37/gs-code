fn mcp_tag() -> int = 30802;

fn pair_replace_ok(has_old: int, old_upper: int, new_upper: int) -> int =
  (has_old == 0 || old_upper < new_upper) ? 1 : 0;

fn recipe_case_eligible(has_family: int, is_search: int, frag_hits: int, has_inc_recipe: int) -> int =
  (has_family == 1 && is_search == 1 && frag_hits == 0 && has_inc_recipe == 1) ? 1 : 0;

fn merge_conflict(a_conflict: int, b_conflict: int, base_eq: int) -> int =
  (a_conflict != 0 || b_conflict != 0 || base_eq == 0) ? 1 : 0;

fn merged_upper_ratio(a_upper: int, b_upper: int) -> int =
  a_upper > b_upper ? a_upper : b_upper;

fn guide_eligible(cases_len: int, any_conflict: int, all_base_eq: int) -> int =
  (cases_len >= 2 && any_conflict == 0 && all_base_eq == 1) ? 1 : 0;

fn corroborated_ok(support: int) -> int =
  support >= 2 ? 1 : 0;

fn exploration_candidate_ok(has_lead: int, shape_eq_lead: int) -> int =
  (has_lead == 1 && shape_eq_lead == 0) ? 1 : 0;

fn nominees_max(a_nom: int, b_nom: int) -> int =
  a_nom > b_nom ? a_nom : b_nom;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? pair_replace_ok(a, b, c) :
  op == 2 ? recipe_case_eligible(a, b, c, d) :
  op == 3 ? merge_conflict(a, b, c) :
  op == 4 ? merged_upper_ratio(a, b) :
  op == 5 ? guide_eligible(a, b, c) :
  op == 6 ? corroborated_ok(a) :
  op == 7 ? exploration_candidate_ok(a, b) :
  op == 8 ? nominees_max(a, b) :
  0;
